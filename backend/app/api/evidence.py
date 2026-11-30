import os
import uuid
import datetime
import html
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form, BackgroundTasks, status
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session
from ..database import get_db, SessionLocal
from ..models.evidence import Evidence
from ..models.investigation import Investigation
from ..models.user import User
from ..models.audit import AuditEvent
from ..schemas.schemas import EvidenceResponse, HashVerificationResponse, RetryProcessingResponse, AuditEventResponse
from ..security.auth import get_current_user, require_roles
from ..evidence.storage import (
    save_uploaded_evidence, compute_sha256_file, generate_safe_preview,
    ALLOWED_EXTENSIONS, DANGEROUS_EXTENSIONS
)
from ..evidence.storage_provider import get_storage_provider
from ..audit.ledger import log_audit_event

from ..models.extracted_content import ExtractedContent
from ..models.entity import Entity
from ..evidence.ocr_engine import extract_content_from_file
from ..evidence.entity_extractor import extract_entities_from_text
from ..graph.correlation_engine import ForensicCorrelationEngine

router = APIRouter(prefix="/evidence", tags=["Evidence Vault"])

def run_evidence_processing_pipeline(evidence_id: str):
    """Background asynchronous processing pipeline for ingested evidence: OCR, entity extraction, and correlation."""
    db = SessionLocal()
    try:
        ev = db.query(Evidence).filter(Evidence.evidence_id == evidence_id).first()
        if not ev:
            return

        ev.processing_status = "processing"
        db.commit()

        provider = get_storage_provider()
        if not provider.exists(ev.stored_filename):
            ev.processing_status = "failed"
            ev.error_message = "Stored file could not be located by storage provider."
            db.commit()
            return

        abs_path = provider.get_absolute_path(ev.stored_filename)

        # 1. OCR & Document Intelligence
        content_res = extract_content_from_file(abs_path, ev.file_extension)

        ex_content = db.query(ExtractedContent).filter(ExtractedContent.evidence_id == ev.evidence_id).first()
        if not ex_content:
            ex_content = ExtractedContent(
                evidence_id=ev.evidence_id,
                investigation_id=ev.investigation_id,
                extraction_method=content_res.get("method", "digital_text"),
                total_pages=content_res.get("total_pages", 1),
                total_characters=content_res.get("total_characters", 0),
                full_text=content_res.get("extracted_text", ""),
                page_data_json=content_res.get("page_contents", []),
                metadata_json=content_res.get("metadata", {})
            )
            db.add(ex_content)
        else:
            ex_content.full_text = content_res.get("extracted_text", "")
            ex_content.page_data_json = content_res.get("page_contents", [])
            ex_content.total_characters = content_res.get("total_characters", 0)

        # 2. Entity Extraction
        extracted_entities = extract_entities_from_text(
            content_res.get("extracted_text", ""),
            source_evidence_id=ev.evidence_id,
            page_or_line_info=f"{ev.original_filename}"
        )

        for ent_data in extracted_entities:
            existing = db.query(Entity).filter(
                Entity.investigation_id == ev.investigation_id,
                Entity.name == ent_data["normalized_value"]
            ).first()

            if not existing:
                new_ent = Entity(
                    entity_id=ent_data["entity_id"],
                    investigation_id=ev.investigation_id,
                    name=ent_data["normalized_value"],
                    entity_type=ent_data["entity_type"],
                    is_verified=True,
                    source_evidence_ids=[ev.evidence_id],
                    metadata_json={
                        "original_value": ent_data["original_value"],
                        "confidence": ent_data["confidence"],
                        "extraction_method": ent_data["extraction_method"]
                    }
                )
                db.add(new_ent)
            else:
                srcs = list(existing.source_evidence_ids or [])
                if ev.evidence_id not in srcs:
                    srcs.append(ev.evidence_id)
                    existing.source_evidence_ids = srcs

        # 3. Correlation Engine
        correlator = ForensicCorrelationEngine(db, ev.investigation_id, "system@investra.local")
        correlator.run_correlation()

        safe_preview = generate_safe_preview(abs_path, ev.file_extension)
        ev.extracted_text_preview = safe_preview
        ev.processing_status = "processed"
        ev.updated_at = datetime.datetime.utcnow()
        db.commit()

        log_audit_event(
            db,
            actor_email="system@investra.local",
            action="EVIDENCE_PROCESSING_COMPLETED",
            resource_type="evidence",
            resource_id=ev.evidence_id,
            investigation_id=ev.investigation_id,
            outcome="success",
            metadata_json={
                "processing_status": "processed",
                "filename": ev.original_filename,
                "entities_extracted_count": len(extracted_entities)
            }
        )
    except Exception as e:
        if ev:
            ev.processing_status = "failed"
            ev.error_message = f"Processing error: {str(e)}"
            db.commit()
            log_audit_event(
                db,
                actor_email="system@investra.local",
                action="EVIDENCE_PROCESSING_FAILED",
                resource_type="evidence",
                resource_id=ev.evidence_id,
                investigation_id=ev.investigation_id,
                outcome="failure",
                metadata_json={"error": str(e)}
            )
    finally:
        db.close()

@router.get("", response_model=List[EvidenceResponse])
def list_evidence(
    investigation_id: Optional[str] = None,
    file_type: Optional[str] = None,
    processing_status: Optional[str] = None,
    verification_status: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    query = db.query(Evidence)
    if investigation_id:
        query = query.filter(Evidence.investigation_id == investigation_id)
    if file_type and file_type != "all":
        query = query.filter(Evidence.file_extension.ilike(f"%{file_type}%"))
    if processing_status and processing_status != "all":
        query = query.filter(Evidence.processing_status == processing_status)
    if verification_status and verification_status != "all":
        query = query.filter(Evidence.verification_status == verification_status)

    return query.order_by(Evidence.created_at.desc()).all()

@router.get("/{evidence_id}", response_model=EvidenceResponse)
def get_evidence_details(
    evidence_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    ev = db.query(Evidence).filter(
        (Evidence.evidence_id == evidence_id) | (Evidence.id == evidence_id)
    ).first()
    if not ev:
        raise HTTPException(status_code=404, detail=f"Evidence artifact '{evidence_id}' not found.")
    return ev

@router.post("/upload", response_model=EvidenceResponse)
async def upload_evidence(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    investigation_id: str = Form(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(["admin", "investigator"]))
):
    # Verify investigation exists
    inv = db.query(Investigation).filter(
        (Investigation.investigation_id == investigation_id) | (Investigation.id == investigation_id)
    ).first()
    if not inv:
        log_audit_event(
            db,
            actor_email=current_user.email,
            action="EVIDENCE_UPLOAD_REJECTED",
            resource_type="investigation",
            resource_id=investigation_id,
            outcome="failure",
            metadata_json={"reason": "Non-existent investigation target"}
        )
        raise HTTPException(status_code=404, detail=f"Target investigation '{investigation_id}' does not exist.")

    try:
        original_name, stored_name, file_size, sha_hash, target_path, mime_type = await save_uploaded_evidence(file)
    except HTTPException as he:
        log_audit_event(
            db,
            actor_email=current_user.email,
            action="EVIDENCE_UPLOAD_REJECTED",
            resource_type="evidence",
            investigation_id=investigation_id,
            outcome="failure",
            metadata_json={"filename": file.filename, "error": he.detail}
        )
        raise he

    # Check for duplicate file hash in this case
    duplicate = db.query(Evidence).filter(
        Evidence.investigation_id == investigation_id,
        Evidence.sha256_hash == sha_hash
    ).first()

    ext = os.path.splitext(original_name)[1].lower()
    count = db.query(Evidence).count() + 1
    ev_id = f"EVD-2026-{count:03d}"

    ev = Evidence(
        evidence_id=ev_id,
        investigation_id=investigation_id,
        original_filename=original_name,
        stored_filename=stored_name,
        mime_type=mime_type,
        file_extension=ext,
        file_size_bytes=file_size,
        sha256_hash=sha_hash,
        storage_path=target_path,
        uploaded_by=current_user.email,
        processing_status="stored",
        verification_status="verified",
        extracted_text_preview="Ingestion complete. Processing in progress...",
        metadata_json={
            "is_duplicate": bool(duplicate),
            "original_upload_name": original_name,
            "hash_algorithm": "SHA-256",
            "storage_provider": "LocalStorageProvider",
            "ingest_timestamp": datetime.datetime.utcnow().isoformat()
        }
    )
    db.add(ev)
    db.commit()
    db.refresh(ev)

    log_audit_event(
        db,
        actor_email=current_user.email,
        action="EVIDENCE_UPLOADED",
        resource_type="evidence",
        resource_id=ev.evidence_id,
        investigation_id=investigation_id,
        outcome="success",
        metadata_json={
            "filename": original_name,
            "sha256_hash": sha_hash,
            "size_bytes": file_size,
            "mime_type": mime_type
        }
    )

    # Queue background processing
    background_tasks.add_task(run_evidence_processing_pipeline, ev.evidence_id)

    return ev

@router.post("/{evidence_id}/verify-hash", response_model=HashVerificationResponse)
def verify_evidence_hash(
    evidence_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(["admin", "investigator", "reviewer"]))
):
    ev = db.query(Evidence).filter(
        (Evidence.evidence_id == evidence_id) | (Evidence.id == evidence_id)
    ).first()
    if not ev:
        raise HTTPException(status_code=404, detail="Evidence artifact not found.")

    provider = get_storage_provider()
    now = datetime.datetime.utcnow()

    if not provider.exists(ev.stored_filename):
        ev.verification_status = "missing_file"
        ev.updated_at = now
        db.commit()

        audit_ev = log_audit_event(
            db,
            actor_email=current_user.email,
            action="EVIDENCE_INTEGRITY_MISMATCH",
            resource_type="evidence",
            resource_id=ev.evidence_id,
            investigation_id=ev.investigation_id,
            outcome="failure",
            metadata_json={
                "reason": "Stored evidence file missing from storage medium",
                "stored_hash": ev.sha256_hash
            }
        )

        return HashVerificationResponse(
            evidence_id=ev.evidence_id,
            original_filename=ev.original_filename,
            stored_hash=ev.sha256_hash,
            recalculated_hash="0" * 64,
            status="missing_file",
            verified_at=now,
            audit_event_id=audit_ev.event_id,
            explanation="Physical evidence file missing from disk storage. Preserved original record and logged security incident."
        )

    try:
        abs_path = provider.get_absolute_path(ev.stored_filename)
        recalculated = compute_sha256_file(abs_path)

        if recalculated.lower() == ev.sha256_hash.lower():
            ev.verification_status = "verified"
            outcome = "success"
            status_result = "verified"
            action_name = "EVIDENCE_HASH_VERIFIED"
            explanation = "Cryptographic SHA-256 match confirmed. Exact byte-level integrity preserved since ingest."
        else:
            ev.verification_status = "mismatch"
            ev.metadata_json = {**(ev.metadata_json or {}), "compromised": True, "mismatch_detected_at": now.isoformat()}
            outcome = "failure"
            status_result = "mismatch"
            action_name = "EVIDENCE_INTEGRITY_MISMATCH"
            explanation = "SECURITY ALERT: Recalculated hash does not match original ingest digest. Potential unauthorized tampering detected."

        ev.updated_at = now
        db.commit()

        audit_ev = log_audit_event(
            db,
            actor_email=current_user.email,
            action=action_name,
            resource_type="evidence",
            resource_id=ev.evidence_id,
            investigation_id=ev.investigation_id,
            outcome=outcome,
            metadata_json={
                "stored_hash": ev.sha256_hash,
                "recalculated_hash": recalculated,
                "status": status_result
            }
        )

        return HashVerificationResponse(
            evidence_id=ev.evidence_id,
            original_filename=ev.original_filename,
            stored_hash=ev.sha256_hash,
            recalculated_hash=recalculated,
            status=status_result,
            verified_at=now,
            audit_event_id=audit_ev.event_id,
            explanation=explanation
        )
    except Exception as e:
        ev.verification_status = "verification_error"
        db.commit()
        audit_ev = log_audit_event(
            db,
            actor_email=current_user.email,
            action="EVIDENCE_VERIFICATION_ERROR",
            resource_type="evidence",
            resource_id=ev.evidence_id,
            investigation_id=ev.investigation_id,
            outcome="failure",
            metadata_json={"error": str(e)}
        )
        return HashVerificationResponse(
            evidence_id=ev.evidence_id,
            original_filename=ev.original_filename,
            stored_hash=ev.sha256_hash,
            recalculated_hash="0" * 64,
            status="verification_error",
            verified_at=now,
            audit_event_id=audit_ev.event_id,
            explanation=f"Error executing cryptographic verification: {str(e)}"
        )

@router.get("/{evidence_id}/preview")
def get_evidence_preview(
    evidence_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    ev = db.query(Evidence).filter(
        (Evidence.evidence_id == evidence_id) | (Evidence.id == evidence_id)
    ).first()
    if not ev:
        raise HTTPException(status_code=404, detail="Evidence not found")

    provider = get_storage_provider()
    abs_path = provider.get_absolute_path(ev.stored_filename)

    preview_content = generate_safe_preview(abs_path, ev.file_extension)

    return {
        "evidence_id": ev.evidence_id,
        "original_filename": ev.original_filename,
        "mime_type": ev.mime_type,
        "sha256_hash": ev.sha256_hash,
        "verification_status": ev.verification_status,
        "processing_status": ev.processing_status,
        "preview_content": preview_content
    }

@router.get("/{evidence_id}/download")
def download_evidence(
    evidence_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    ev = db.query(Evidence).filter(
        (Evidence.evidence_id == evidence_id) | (Evidence.id == evidence_id)
    ).first()
    if not ev:
        raise HTTPException(status_code=404, detail="Evidence not found")

    provider = get_storage_provider()
    if not provider.exists(ev.stored_filename):
        raise HTTPException(status_code=404, detail="Physical evidence file missing from storage.")

    abs_path = provider.get_absolute_path(ev.stored_filename)

    log_audit_event(
        db,
        actor_email=current_user.email,
        action="EVIDENCE_DOWNLOADED",
        resource_type="evidence",
        resource_id=ev.evidence_id,
        investigation_id=ev.investigation_id,
        outcome="success",
        metadata_json={"filename": ev.original_filename}
    )

    return FileResponse(
        path=abs_path,
        filename=ev.original_filename,
        media_type=ev.mime_type
    )

@router.get("/{evidence_id}/audit", response_model=List[AuditEventResponse])
def get_evidence_audit_history(
    evidence_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(["admin", "investigator", "reviewer"]))
):
    ev = db.query(Evidence).filter(
        (Evidence.evidence_id == evidence_id) | (Evidence.id == evidence_id)
    ).first()
    if not ev:
        raise HTTPException(status_code=404, detail="Evidence not found")

    events = db.query(AuditEvent).filter(
        (AuditEvent.resource_id == ev.evidence_id) | (AuditEvent.resource_id == ev.id)
    ).order_by(AuditEvent.timestamp.desc()).all()

    return events

@router.post("/{evidence_id}/retry-processing", response_model=RetryProcessingResponse)
def retry_processing(
    evidence_id: str,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(["admin", "investigator"]))
):
    ev = db.query(Evidence).filter(
        (Evidence.evidence_id == evidence_id) | (Evidence.id == evidence_id)
    ).first()
    if not ev:
        raise HTTPException(status_code=404, detail="Evidence not found")

    old_status = ev.processing_status
    ev.processing_status = "queued"
    ev.error_message = None
    db.commit()

    background_tasks.add_task(run_evidence_processing_pipeline, ev.evidence_id)

    return RetryProcessingResponse(
        evidence_id=ev.evidence_id,
        previous_status=old_status,
        new_status="queued",
        message="Evidence background processing pipeline re-queued."
    )

@router.delete("/{evidence_id}")
def delete_evidence(
    evidence_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(["admin"]))
):
    ev = db.query(Evidence).filter(
        (Evidence.evidence_id == evidence_id) | (Evidence.id == evidence_id)
    ).first()
    if not ev:
        raise HTTPException(status_code=404, detail="Evidence not found")

    provider = get_storage_provider()
    provider.delete(ev.stored_filename)

    log_audit_event(
        db,
        actor_email=current_user.email,
        action="EVIDENCE_DELETED",
        resource_type="evidence",
        resource_id=ev.evidence_id,
        investigation_id=ev.investigation_id,
        outcome="success",
        metadata_json={"deleted_filename": ev.original_filename, "sha256_hash": ev.sha256_hash}
    )

    db.delete(ev)
    db.commit()
    return {"status": "success", "message": f"Evidence {evidence_id} securely purged from vault."}
