from fastapi import APIRouter
from .auth import router as auth_router
from .investigations import router as investigations_router
from .evidence import router as evidence_router
from .agents import router as agents_router
from .graph import router as graph_router
from .risk import router as risk_router
from .approvals import router as approvals_router
from .reports import router as reports_router
from .audit import router as audit_router
from .overview import router as overview_router
from .threat_intel import router as threat_intel_router
from .timeline import router as timeline_router
from .copilot import router as copilot_router
from .backup import router as backup_router

api_router = APIRouter(prefix="/api/v1")
api_router.include_router(auth_router)
api_router.include_router(investigations_router)
api_router.include_router(evidence_router)
api_router.include_router(agents_router)
api_router.include_router(graph_router)
api_router.include_router(risk_router)
api_router.include_router(approvals_router)
api_router.include_router(reports_router)
api_router.include_router(audit_router)
api_router.include_router(overview_router)
api_router.include_router(threat_intel_router)
api_router.include_router(timeline_router)
api_router.include_router(copilot_router)
api_router.include_router(backup_router)
