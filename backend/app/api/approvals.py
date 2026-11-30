import datetime
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from ..database import get_db
from ..models.approval import ApprovalRequest
from ..models.user import User
from ..schemas.schemas import ApprovalResponse, ApprovalDecisionRequest
from ..security.auth import get_current_user, require_roles
from ..audit.ledger import log_audit_event

router = APIRouter(prefix="/approvals", tags=["Human Approval Center"])

@router.get("", response_model=List[ApprovalResponse])
def list_approvals(
    status: Optional[str] = None,
    investigation_id: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    query = db.query(ApprovalRequest)
    if status and status != "all":
        query = query.filter(ApprovalRequest.status == status)
    if investigation_id:
        query = query.filter(ApprovalRequest.investigation_id == investigation_id)
    return query.order_by(ApprovalRequest.created_at.desc()).all()

@router.post("/{request_id}/decision", response_model=ApprovalResponse)
def decide_approval(
    request_id: str,
    data: ApprovalDecisionRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(["admin", "reviewer"]))
):
    req = db.query(ApprovalRequest).filter(
        (ApprovalRequest.request_id == request_id) | (ApprovalRequest.id == request_id)
    ).first()
    if not req:
        raise HTTPException(status_code=404, detail="Approval request not found")

    decision_clean = data.decision.lower()
    if decision_clean not in ["approved", "rejected", "info_requested"]:
        raise HTTPException(status_code=400, detail="Decision must be 'approved', 'rejected', or 'info_requested'")

    req.status = decision_clean
    req.approver_email = current_user.email
    req.decision_reason = data.reason
    req.decided_at = datetime.datetime.utcnow()
    db.commit()
    db.refresh(req)

    log_audit_event(
        db,
        actor_email=current_user.email,
        action=f"APPROVAL_{decision_clean.upper()}",
        resource_type="approval_request",
        resource_id=req.request_id,
        investigation_id=req.investigation_id,
        metadata_json={
            "requested_action": req.requested_action,
            "decision": decision_clean,
            "reason": data.reason
        }
    )

    return req
