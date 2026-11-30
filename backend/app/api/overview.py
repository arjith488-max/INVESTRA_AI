from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from ..database import get_db
from ..models.investigation import Investigation
from ..models.evidence import Evidence
from ..models.approval import ApprovalRequest
from ..models.agent import AgentRun
from ..models.user import User
from ..schemas.schemas import SystemStats
from ..security.auth import get_current_user
from ..audit.ledger import verify_audit_chain

router = APIRouter(prefix="/overview", tags=["System Telemetry"])

@router.get("", response_model=SystemStats)
def get_system_overview(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    total_invs = db.query(Investigation).count()
    active_invs = db.query(Investigation).filter(Investigation.status == "active").count()
    high_risk_invs = db.query(Investigation).filter(Investigation.priority.in_(["high", "critical"])).count()
    completed_invs = db.query(Investigation).filter(Investigation.status == "completed").count()

    total_evidence = db.query(Evidence).count()
    pending_approvals = db.query(ApprovalRequest).filter(ApprovalRequest.status == "pending").count()
    active_agents = db.query(AgentRun).filter(AgentRun.status == "running").count()

    is_valid, _, _ = verify_audit_chain(db)
    tamper_status = "Verified Untampered (SHA-256 Chained)" if is_valid else "Cryptographic Chain Discrepancy Detected"

    recent_alerts = [
        {"id": "ALT-1", "severity": "critical", "message": "High-volume egress traffic to unclassified IP: 198.51.100.42", "time": "12m ago"},
        {"id": "ALT-2", "severity": "high", "message": "14 Failed authentication events targeting svc_backup_admin", "time": "24m ago"},
        {"id": "ALT-3", "severity": "warning", "message": "Evidence hash verified: auth_audit_202611.log", "time": "1h ago"}
    ]

    return SystemStats(
        total_investigations=total_invs,
        active_investigations=active_invs,
        high_risk_investigations=high_risk_invs,
        completed_investigations=completed_invs,
        total_evidence_files=total_evidence,
        pending_approvals=pending_approvals,
        active_agent_runs=active_agents,
        tamper_status=tamper_status,
        recent_alerts=recent_alerts
    )
