import uuid
import datetime
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from ..database import get_db
from ..models.investigation import Investigation
from ..models.user import User
from ..schemas.schemas import InvestigationCreate, InvestigationUpdate, InvestigationResponse
from ..security.auth import get_current_user, require_roles
from ..audit.ledger import log_audit_event

router = APIRouter(prefix="/investigations", tags=["Investigations"])

@router.get("", response_model=List[InvestigationResponse])
def list_investigations(
    status: Optional[str] = None,
    priority: Optional[str] = None,
    category: Optional[str] = None,
    search: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    query = db.query(Investigation)

    if status and status != "all":
        query = query.filter(Investigation.status == status)
    if priority and priority != "all":
        query = query.filter(Investigation.priority == priority)
    if category and category != "all":
        query = query.filter(Investigation.category == category)
    if search:
        pattern = f"%{search}%"
        query = query.filter(
            (Investigation.title.ilike(pattern)) |
            (Investigation.investigation_id.ilike(pattern)) |
            (Investigation.description.ilike(pattern))
        )

    return query.order_by(Investigation.created_at.desc()).all()

@router.get("/{investigation_id}", response_model=InvestigationResponse)
def get_investigation(
    investigation_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    inv = db.query(Investigation).filter(
        (Investigation.investigation_id == investigation_id) | (Investigation.id == investigation_id)
    ).first()
    if not inv:
        raise HTTPException(status_code=404, detail=f"Investigation '{investigation_id}' not found")
    return inv

@router.post("", response_model=InvestigationResponse)
def create_investigation(
    data: InvestigationCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(["admin", "investigator"]))
):
    # Generate human readable case ID
    count = db.query(Investigation).count() + 1
    case_id = f"INV-2026-{count:03d}"

    inv = Investigation(
        investigation_id=case_id,
        title=data.title,
        category=data.category,
        description=data.description,
        objective=data.objective,
        priority=data.priority,
        status="active",
        assigned_investigator=data.assigned_investigator or current_user.full_name,
        assigned_agents=data.assigned_agents,
        indicators=data.indicators,
        governance_config=data.governance_config,
        is_synthetic_demo="Synthetic Demonstration Case"
    )
    db.add(inv)
    db.commit()
    db.refresh(inv)

    log_audit_event(
        db,
        actor_email=current_user.email,
        action="INVESTIGATION_CREATED",
        resource_type="investigation",
        resource_id=inv.investigation_id,
        investigation_id=inv.investigation_id,
        metadata_json={"title": inv.title, "priority": inv.priority, "category": inv.category}
    )

    return inv

@router.patch("/{investigation_id}", response_model=InvestigationResponse)
def update_investigation(
    investigation_id: str,
    data: InvestigationUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(["admin", "investigator", "reviewer"]))
):
    inv = db.query(Investigation).filter(
        (Investigation.investigation_id == investigation_id) | (Investigation.id == investigation_id)
    ).first()
    if not inv:
        raise HTTPException(status_code=404, detail="Investigation not found")

    update_dict = data.dict(exclude_unset=True)
    for k, v in update_dict.items():
        setattr(inv, k, v)

    inv.updated_at = datetime.datetime.utcnow()
    db.commit()
    db.refresh(inv)

    log_audit_event(
        db,
        actor_email=current_user.email,
        action="INVESTIGATION_UPDATED",
        resource_type="investigation",
        resource_id=inv.investigation_id,
        investigation_id=inv.investigation_id,
        metadata_json=update_dict
    )

    return inv
