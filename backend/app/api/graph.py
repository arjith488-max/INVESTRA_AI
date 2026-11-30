import os
import uuid
import datetime
from typing import List, Optional, Dict, Any
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session
from ..database import get_db
from ..models.entity import Entity, EntityRelationship
from ..models.evidence import Evidence
from ..models.investigation import Investigation
from ..models.extracted_content import ExtractedContent
from ..models.user import User
from ..schemas.schemas import GraphResponse, GraphNode, GraphEdge
from ..security.auth import get_current_user, require_roles
from ..evidence.ocr_engine import extract_content_from_file
from ..evidence.entity_extractor import extract_entities_from_text
from ..evidence.storage_provider import get_storage_provider
from ..graph.correlation_engine import ForensicCorrelationEngine
from ..audit.ledger import log_audit_event

router = APIRouter(prefix="/graph", tags=["Evidence Relationship Graph & Intelligence"])

@router.get("/{investigation_id}", response_model=GraphResponse)
def get_investigation_graph(
    investigation_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    inv = db.query(Investigation).filter(
        (Investigation.investigation_id == investigation_id) | (Investigation.id == investigation_id)
    ).first()
    if not inv:
        raise HTTPException(status_code=404, detail="Investigation not found")

    nodes = db.query(Entity).filter(Entity.investigation_id == inv.investigation_id).all()
    edges = db.query(EntityRelationship).filter(EntityRelationship.investigation_id == inv.investigation_id).all()

    # If no entities exist yet, extract them from any uploaded evidence for this case
    if len(nodes) == 0:
        evidence_items = db.query(Evidence).filter(Evidence.investigation_id == inv.investigation_id).all()
        provider = get_storage_provider()
        for ev in evidence_items:
            if provider.exists(ev.stored_filename):
                abs_path = provider.get_absolute_path(ev.stored_filename)
                extracted_data = extract_content_from_file(abs_path, ev.file_extension)
                entities = extract_entities_from_text(
                    extracted_data["extracted_text"],
                    source_evidence_id=ev.evidence_id,
                    page_or_line_info=f"{ev.original_filename}"
                )
                for ent_data in entities:
                    ent = Entity(
                        entity_id=ent_data["entity_id"],
                        investigation_id=inv.investigation_id,
                        name=ent_data["normalized_value"],
                        entity_type=ent_data["entity_type"],
                        is_verified=True,  # Direct extraction from verified evidence
                        source_evidence_ids=[ev.evidence_id],
                        metadata_json={
                            "original_value": ent_data["original_value"],
                            "confidence": ent_data["confidence"],
                            "extraction_method": ent_data["extraction_method"]
                        }
                    )
                    db.add(ent)
        db.commit()

        # Run initial correlation
        correlator = ForensicCorrelationEngine(db, inv.investigation_id, current_user.email)
        correlator.run_correlation()

        nodes = db.query(Entity).filter(Entity.investigation_id == inv.investigation_id).all()
        edges = db.query(EntityRelationship).filter(EntityRelationship.investigation_id == inv.investigation_id).all()

    node_models = [
        GraphNode(
            id=n.entity_id,
            label=n.name,
            type=n.entity_type,
            is_verified=n.is_verified,
            evidence_sources=n.source_evidence_ids or [],
            properties=n.metadata_json or {}
        )
        for n in nodes
    ]

    edge_models = [
        GraphEdge(
            id=e.id,
            source=e.source_entity_id,
            target=e.target_entity_id,
            label=e.relationship_type,
            is_verified=e.is_verified,
            confidence=e.confidence_score or "0.85",
            provenance_evidence_id=e.evidence_provenance_id
        )
        for e in edges
    ]

    verified_count = sum(1 for e in edge_models if e.is_verified)
    ai_count = len(edge_models) - verified_count

    return GraphResponse(
        investigation_id=inv.investigation_id,
        nodes=node_models,
        edges=edge_models,
        total_nodes=len(node_models),
        total_edges=len(edge_models),
        verified_links_count=verified_count,
        ai_suggested_links_count=ai_count
    )

@router.post("/{investigation_id}/extract-entities/{evidence_id}")
def extract_evidence_entities(
    investigation_id: str,
    evidence_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(["admin", "investigator"]))
):
    ev = db.query(Evidence).filter(
        (Evidence.evidence_id == evidence_id) | (Evidence.id == evidence_id)
    ).first()
    if not ev:
        raise HTTPException(status_code=404, detail="Evidence artifact not found")

    provider = get_storage_provider()
    if not provider.exists(ev.stored_filename):
        raise HTTPException(status_code=404, detail="Physical evidence file missing from storage medium")

    abs_path = provider.get_absolute_path(ev.stored_filename)

    # 1. OCR & Content Extraction
    content_res = extract_content_from_file(abs_path, ev.file_extension)

    # Save or update ExtractedContent
    ex_content = db.query(ExtractedContent).filter(ExtractedContent.evidence_id == ev.evidence_id).first()
    if not ex_content:
        ex_content = ExtractedContent(
            evidence_id=ev.evidence_id,
            investigation_id=ev.investigation_id,
            extraction_method=content_res["method"],
            total_pages=content_res["total_pages"],
            total_characters=content_res["total_characters"],
            full_text=content_res["extracted_text"],
            page_data_json=content_res["page_contents"],
            metadata_json=content_res["metadata"]
        )
        db.add(ex_content)
    else:
        ex_content.full_text = content_res["extracted_text"]
        ex_content.page_data_json = content_res["page_contents"]
        ex_content.total_characters = content_res["total_characters"]

    # 2. Entity Extraction
    extracted_entities = extract_entities_from_text(
        content_res["extracted_text"],
        source_evidence_id=ev.evidence_id,
        page_or_line_info=f"{ev.original_filename}"
    )

    created_count = 0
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
            created_count += 1
        else:
            # Append source evidence if not already bound
            srcs = list(existing.source_evidence_ids or [])
            if ev.evidence_id not in srcs:
                srcs.append(ev.evidence_id)
                existing.source_evidence_ids = srcs

    db.commit()

    log_audit_event(
        db,
        actor_email=current_user.email,
        action="ENTITIES_EXTRACTED",
        resource_type="evidence",
        resource_id=ev.evidence_id,
        investigation_id=ev.investigation_id,
        outcome="success",
        metadata_json={
            "entities_found": len(extracted_entities),
            "new_entities_created": created_count,
            "extraction_method": content_res["method"]
        }
    )

    return {
        "status": "success",
        "evidence_id": ev.evidence_id,
        "extraction_method": content_res["method"],
        "total_characters": content_res["total_characters"],
        "entities_extracted": len(extracted_entities),
        "new_entities_registered": created_count,
        "entities": extracted_entities
    }

@router.post("/{investigation_id}/correlate")
def run_correlation_engine(
    investigation_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(["admin", "investigator"]))
):
    inv = db.query(Investigation).filter(
        (Investigation.investigation_id == investigation_id) | (Investigation.id == investigation_id)
    ).first()
    if not inv:
        raise HTTPException(status_code=404, detail="Investigation not found")

    correlator = ForensicCorrelationEngine(db, inv.investigation_id, current_user.email)
    res = correlator.run_correlation()
    return res

@router.get("/{investigation_id}/entities")
def list_investigation_entities(
    investigation_id: str,
    entity_type: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    query = db.query(Entity).filter(Entity.investigation_id == investigation_id)
    if entity_type and entity_type != "all":
        query = query.filter(Entity.entity_type == entity_type)
    entities = query.all()
    return entities

@router.post("/{investigation_id}/verify-edge/{edge_id}")
def verify_relationship_edge(
    investigation_id: str,
    edge_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(["admin", "investigator", "reviewer"]))
):
    edge = db.query(EntityRelationship).filter(
        EntityRelationship.id == edge_id,
        EntityRelationship.investigation_id == investigation_id
    ).first()
    if not edge:
        raise HTTPException(status_code=404, detail="Relationship not found")

    edge.is_verified = not edge.is_verified
    db.commit()

    log_audit_event(
        db,
        actor_email=current_user.email,
        action="RELATIONSHIP_VERIFIED" if edge.is_verified else "RELATIONSHIP_UNVERIFIED",
        resource_type="entity_relationship",
        resource_id=edge_id,
        investigation_id=investigation_id,
        outcome="success",
        metadata_json={
            "source": edge.source_entity_id,
            "target": edge.target_entity_id,
            "type": edge.relationship_type,
            "new_status": "verified" if edge.is_verified else "ai_suggested"
        }
    )

    return {
        "status": "success",
        "edge_id": edge.id,
        "is_verified": edge.is_verified,
        "relationship_type": edge.relationship_type,
        "explanation": edge.description
    }
