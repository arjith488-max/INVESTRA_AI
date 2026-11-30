from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from ..database import get_db
from ..models.risk import RiskAssessment
from ..models.investigation import Investigation
from ..models.user import User
from ..schemas.schemas import RiskResponse, RiskAnnotateRequest
from ..security.auth import get_current_user, require_roles
from ..audit.ledger import log_audit_event
from ..risk.engine import ExplainableRiskEngine

router = APIRouter(prefix="/risk", tags=["Risk Analysis"])

@router.get("/{investigation_id}", response_model=RiskResponse)
def get_risk_assessment(
    investigation_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    risk = db.query(RiskAssessment).filter(RiskAssessment.investigation_id == investigation_id).first()
    if not risk:
        inv = db.query(Investigation).filter(Investigation.investigation_id == investigation_id).first()
        if not inv:
            raise HTTPException(status_code=404, detail="Investigation not found")
        engine = ExplainableRiskEngine(db, investigation_id)
        engine.calculate_risk()
        risk = db.query(RiskAssessment).filter(RiskAssessment.investigation_id == investigation_id).first()

    return risk

@router.post("/{investigation_id}/calculate")
def recalculate_risk_assessment(
    investigation_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(["admin", "investigator", "reviewer"]))
):
    inv = db.query(Investigation).filter(Investigation.investigation_id == investigation_id).first()
    if not inv:
        raise HTTPException(status_code=404, detail="Investigation not found")

    engine = ExplainableRiskEngine(db, investigation_id)
    result = engine.calculate_risk()

    log_audit_event(
        db,
        actor_email=current_user.email,
        action="RISK_RECALCULATED",
        resource_type="risk_assessment",
        resource_id=investigation_id,
        investigation_id=investigation_id,
        metadata_json={"score": result["risk_score"], "level": result["overall_risk_level"]}
    )

    return result

@router.post("/{investigation_id}/annotate", response_model=RiskResponse)
def annotate_risk_assessment(
    investigation_id: str,
    data: RiskAnnotateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(["admin", "investigator", "reviewer"]))
):
    risk = db.query(RiskAssessment).filter(RiskAssessment.investigation_id == investigation_id).first()
    if not risk:
        raise HTTPException(status_code=404, detail="Risk assessment not found")

    risk.investigator_annotations = data.annotations
    db.commit()
    db.refresh(risk)

    log_audit_event(
        db,
        actor_email=current_user.email,
        action="RISK_ASSESSMENT_ANNOTATED",
        resource_type="risk_assessment",
        resource_id=risk.id,
        investigation_id=investigation_id,
        metadata_json={"annotation_length": len(data.annotations)}
    )

    return risk
