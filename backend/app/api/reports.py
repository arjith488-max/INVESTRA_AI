import datetime
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy.orm import Session
from ..database import get_db
from ..models.report import IntelligenceReport
from ..models.investigation import Investigation
from ..models.user import User
from ..schemas.schemas import IntelligenceReportResponse
from ..security.auth import get_current_user, require_roles
from ..audit.ledger import log_audit_event
from ..reports.generator import ComprehensiveReportGenerator

router = APIRouter(prefix="/reports", tags=["Intelligence Reports"])

@router.get("/{investigation_id}", response_model=IntelligenceReportResponse)
def get_report(
    investigation_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    report = db.query(IntelligenceReport).filter(IntelligenceReport.investigation_id == investigation_id).first()
    if not report:
        # Generate full 17-section report automatically if not already compiled
        inv = db.query(Investigation).filter(Investigation.investigation_id == investigation_id).first()
        if not inv:
            raise HTTPException(status_code=404, detail="Investigation not found")
        gen = ComprehensiveReportGenerator(db, investigation_id, current_user.email)
        report = gen.generate_full_report()
    return report

@router.post("/{investigation_id}/regenerate", response_model=IntelligenceReportResponse)
def regenerate_report(
    investigation_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(["admin", "investigator", "reviewer"]))
):
    inv = db.query(Investigation).filter(Investigation.investigation_id == investigation_id).first()
    if not inv:
        raise HTTPException(status_code=404, detail="Investigation not found")

    gen = ComprehensiveReportGenerator(db, investigation_id, current_user.email)
    report = gen.generate_full_report()

    log_audit_event(
        db,
        actor_email=current_user.email,
        action="REPORT_REGENERATED",
        resource_type="intelligence_report",
        resource_id=report.report_id,
        investigation_id=investigation_id,
        metadata_json={"sections_count": len(report.sections_json)}
    )

    return report

@router.get("/{investigation_id}/export/pdf")
def export_report_pdf(
    investigation_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    inv = db.query(Investigation).filter(Investigation.investigation_id == investigation_id).first()
    if not inv:
        raise HTTPException(status_code=404, detail="Investigation not found")

    gen = ComprehensiveReportGenerator(db, investigation_id, current_user.email)
    pdf_bytes = gen.render_pdf_bytes()

    log_audit_event(
        db,
        actor_email=current_user.email,
        action="REPORT_EXPORTED_PDF",
        resource_type="intelligence_report",
        resource_id=investigation_id,
        investigation_id=investigation_id,
        outcome="success",
        metadata_json={"pdf_size_bytes": len(pdf_bytes)}
    )

    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={
            "Content-Disposition": f"attachment; filename=investra_intelligence_report_{investigation_id}.pdf"
        }
    )

@router.post("/{investigation_id}/approve", response_model=IntelligenceReportResponse)
def approve_report(
    investigation_id: str,
    notes: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(["admin", "reviewer"]))
):
    report = db.query(IntelligenceReport).filter(IntelligenceReport.investigation_id == investigation_id).first()
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")

    report.status = "approved"
    report.approved_at = datetime.datetime.utcnow()
    report.reviewer_email = current_user.email
    report.reviewer_comments = notes or "Formal approval granted by designated intelligence reviewer."
    db.commit()
    db.refresh(report)

    log_audit_event(
        db,
        actor_email=current_user.email,
        action="REPORT_APPROVED",
        resource_type="intelligence_report",
        resource_id=report.report_id,
        investigation_id=investigation_id,
        metadata_json={"reviewer": current_user.email}
    )

    return report
