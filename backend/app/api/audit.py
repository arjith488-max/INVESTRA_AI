import datetime
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from ..database import get_db
from ..models.audit import AuditEvent
from ..models.user import User
from ..schemas.schemas import AuditEventResponse, AuditVerificationResponse
from ..security.auth import get_current_user, require_roles
from ..audit.ledger import verify_audit_chain

router = APIRouter(prefix="/audit", tags=["Audit Logs"])

@router.get("", response_model=List[AuditEventResponse])
def list_audit_events(
    investigation_id: Optional[str] = None,
    action: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(["admin", "reviewer", "investigator"]))
):
    query = db.query(AuditEvent)
    if investigation_id:
        query = query.filter(AuditEvent.investigation_id == investigation_id)
    if action:
        query = query.filter(AuditEvent.action.ilike(f"%{action}%"))
    return query.order_by(AuditEvent.timestamp.desc(), AuditEvent.id.desc()).limit(200).all()

@router.get("/verify", response_model=AuditVerificationResponse)
def verify_audit_trail(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(["admin", "reviewer", "investigator"]))
):
    is_valid, total, first_err = verify_audit_chain(db)
    return AuditVerificationResponse(
        is_valid=is_valid,
        total_records=total,
        first_tampered_index=first_err,
        verified_at=datetime.datetime.utcnow()
    )
