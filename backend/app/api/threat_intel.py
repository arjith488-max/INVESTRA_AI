from typing import List, Optional, Dict, Any
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from ..database import get_db
from ..models.user import User
from ..models.investigation import Investigation
from ..security.auth import get_current_user, require_roles
from ..threat_intel.service import ThreatIntelligenceService

router = APIRouter(prefix="/threat-intel", tags=["Threat Intelligence"])

@router.get("/lookup")
def lookup_single_indicator(
    type: str,
    value: str,
    investigation_id: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    service = ThreatIntelligenceService(db)
    result = service.lookup_indicator(type, value, investigation_id=investigation_id)
    return result

@router.post("/bulk-lookup/{investigation_id}")
def bulk_lookup_case_indicators(
    investigation_id: str,
    indicators: List[Dict[str, str]],
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(["admin", "investigator", "reviewer"]))
):
    inv = db.query(Investigation).filter(Investigation.investigation_id == investigation_id).first()
    if not inv:
        raise HTTPException(status_code=404, detail="Investigation not found")

    service = ThreatIntelligenceService(db)
    results = service.bulk_lookup(indicators, investigation_id=investigation_id)
    return {
        "investigation_id": investigation_id,
        "total_analyzed": len(results),
        "malicious_count": sum(1 for r in results if r["status"] == "malicious"),
        "suspicious_count": sum(1 for r in results if r["status"] == "suspicious"),
        "clean_count": sum(1 for r in results if r["status"] == "clean"),
        "unavailable_count": sum(1 for r in results if r["status"] == "unavailable"),
        "results": results
    }
