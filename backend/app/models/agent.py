import datetime
import uuid
from sqlalchemy import Column, String, Text, Integer, DateTime, JSON
from ..database import Base

class AgentRun(Base):
    __tablename__ = "agent_runs"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    investigation_id = Column(String(64), index=True, nullable=False)
    agent_name = Column(String(50), nullable=False)  # supervisor, data_analysis, threat_detection, evidence_correlation, risk_analysis, report_generation
    status = Column(String(30), default="idle", nullable=False)  # idle, queued, running, completed, failed, waiting_for_approval
    current_action = Column(String(255), nullable=True)
    reasoning_log = Column(JSON, default=list)  # list of timestamped thought steps
    findings = Column(JSON, default=list)  # structured findings with provenance
    token_usage = Column(Integer, default=0)
    duration_ms = Column(Integer, default=0)
    error_message = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    completed_at = Column(DateTime, nullable=True)
