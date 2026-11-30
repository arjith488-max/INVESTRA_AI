from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, BackgroundTasks
from sqlalchemy.orm import Session
from ..database import get_db
from ..models.agent import AgentRun
from ..models.investigation import Investigation
from ..models.user import User
from ..schemas.schemas import AgentRunResponse
from ..security.auth import get_current_user, require_roles
from ..security.governance import rate_limit_swarm, enforce_agent_governance, verify_investigation_access
from ..agents.swarm import MultiAgentInvestigationSwarm

router = APIRouter(prefix="/agents", tags=["AI Agents Command Center"])

@router.get("/status/{investigation_id}", response_model=List[AgentRunResponse])
def get_agents_status(
    investigation_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    verify_investigation_access(investigation_id, current_user, db, action="read")
    runs = db.query(AgentRun).filter(AgentRun.investigation_id == investigation_id).all()
    return runs

@router.post("/execute/{investigation_id}", dependencies=[Depends(rate_limit_swarm)])
def run_investigation_swarm(
    investigation_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(["admin", "investigator"]))
):
    inv = verify_investigation_access(investigation_id, current_user, db, action="execute")
    enforce_agent_governance(investigation_id, db)

    swarm = MultiAgentInvestigationSwarm(db=db, investigation_id=investigation_id, actor_email=current_user.email)
    result = swarm.execute_swarm()
    return result

@router.post("/retry/{investigation_id}/{agent_name}", dependencies=[Depends(rate_limit_swarm)])
def retry_agent_task(
    investigation_id: str,
    agent_name: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(["admin", "investigator"]))
):
    """
    Retries swarm execution after checking the named agent run.
    Architectural note: Downstream agents depend on in-memory outputs from upstream stages,
    so retrying safely re-executes the orchestrated 6-agent pipeline rather than running one stage in isolation.
    """
    verify_investigation_access(investigation_id, current_user, db, action="execute")
    run = db.query(AgentRun).filter(
        AgentRun.investigation_id == investigation_id,
        AgentRun.agent_name == agent_name
    ).first()
    if not run:
        raise HTTPException(status_code=404, detail="Agent run not found")

    swarm = MultiAgentInvestigationSwarm(db=db, investigation_id=investigation_id, actor_email=current_user.email)
    result = swarm.execute_swarm()
    return {"status": "retried", "agent": agent_name, "result": result}
