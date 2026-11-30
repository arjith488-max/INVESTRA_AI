from typing import Dict, Any
from fastapi import APIRouter, Depends, HTTPException, Body
from sqlalchemy.orm import Session
from ..database import get_db
from ..models.user import User
from ..models.investigation import Investigation
from ..security.auth import get_current_user
from ..copilot.service import InvestigationCopilot

router = APIRouter(prefix="/copilot", tags=["Investigation Copilot"])

@router.post("/{investigation_id}/query")
def query_investigation_copilot(
    investigation_id: str,
    payload: Dict[str, str] = Body(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    query = payload.get("query", "").strip()
    if not query:
        raise HTTPException(status_code=400, detail="Query string is required")

    inv = db.query(Investigation).filter(Investigation.investigation_id == investigation_id).first()
    if not inv:
        raise HTTPException(status_code=404, detail="Investigation not found")

    copilot = InvestigationCopilot(db, investigation_id, current_user.email)
    answer_payload = copilot.answer_query(query)
    return answer_payload

@router.get("/{investigation_id}/suggestions")
def get_copilot_prompt_suggestions(
    investigation_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    return {
        "investigation_id": investigation_id,
        "suggestions": [
            "What are the most suspicious threat indicators in this investigation?",
            "What happened first in the incident timeline?",
            "Which relationships are verified facts vs AI hypotheses?",
            "Why is this investigation rated high/critical risk?",
            "What additional evidence should be collected next?"
        ]
    }
