from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from ..database import get_db
from ..models.user import User
from ..models.investigation import Investigation
from ..security.auth import get_current_user, require_roles
from ..timeline.reconstruction import EventReconstructionService

router = APIRouter(prefix="/timeline", tags=["Investigation Timeline & Reconstruction"])

@router.get("/{investigation_id}")
def get_investigation_timeline(
    investigation_id: str,
    category: Optional[str] = None,
    verified_only: bool = False,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    inv = db.query(Investigation).filter(Investigation.investigation_id == investigation_id).first()
    if not inv:
        raise HTTPException(status_code=404, detail="Investigation not found")

    svc = EventReconstructionService(db, investigation_id)
    events = svc.get_timeline(category=category, verified_only=verified_only)
    if not events:
        events = svc.reconstruct_timeline()
        if category and category.lower() != "all":
            events = [e for e in events if e.event_category == category.lower()]
        if verified_only:
            events = [e for e in events if e.is_verified]

    return {
        "investigation_id": investigation_id,
        "total_events": len(events),
        "verified_events_count": sum(1 for e in events if e.is_verified),
        "inferred_events_count": sum(1 for e in events if not e.is_verified),
        "events": [
            {
                "event_id": e.event_id,
                "description": e.event_description,
                "original_timestamp": e.original_timestamp,
                "normalized_timestamp": e.normalized_timestamp.isoformat(),
                "source_evidence_id": e.source_evidence_id,
                "source_location": e.source_location,
                "category": e.event_category,
                "is_verified": e.is_verified,
                "confidence": e.confidence
            }
            for e in events
        ]
    }

@router.post("/{investigation_id}/reconstruct")
def trigger_timeline_reconstruction(
    investigation_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(["admin", "investigator"]))
):
    inv = db.query(Investigation).filter(Investigation.investigation_id == investigation_id).first()
    if not inv:
        raise HTTPException(status_code=404, detail="Investigation not found")

    svc = EventReconstructionService(db, investigation_id)
    events = svc.reconstruct_timeline()
    return {
        "status": "reconstructed",
        "investigation_id": investigation_id,
        "events_count": len(events),
        "verified_events_count": sum(1 for e in events if e.is_verified),
        "inferred_events_count": sum(1 for e in events if not e.is_verified)
    }
