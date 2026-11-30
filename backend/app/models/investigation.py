import datetime
import uuid
from sqlalchemy import Column, String, Text, DateTime, JSON
from ..database import Base

class Investigation(Base):
    __tablename__ = "investigations"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    investigation_id = Column(String(64), unique=True, index=True, nullable=False)  # Human-readable e.g. INV-2026-001
    title = Column(String(255), nullable=False, index=True)
    category = Column(String(50), default="cybersecurity", nullable=False)  # cybersecurity, general
    description = Column(Text, nullable=True)
    objective = Column(Text, nullable=True)
    priority = Column(String(20), default="medium", nullable=False)  # low, medium, high, critical
    status = Column(String(30), default="draft", nullable=False)  # draft, active, under_review, pending_approval, completed, archived
    assigned_investigator = Column(String(255), nullable=True)
    assigned_agents = Column(JSON, default=list)  # list of agent names enabled
    indicators = Column(JSON, default=list)  # target IPs, domains, hashes, identifiers
    governance_config = Column(JSON, default=dict)  # budgets, thresholds
    is_synthetic_demo = Column(String(50), default="Synthetic Demonstration Case", nullable=False)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow)
