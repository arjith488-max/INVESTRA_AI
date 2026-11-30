import datetime
import uuid
from sqlalchemy import Column, String, Text, DateTime, JSON
from ..database import Base

class ApprovalRequest(Base):
    __tablename__ = "approval_requests"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    request_id = Column(String(64), unique=True, index=True, nullable=False)
    investigation_id = Column(String(64), index=True, nullable=False)
    requesting_agent = Column(String(50), nullable=False)
    requested_action = Column(String(255), nullable=False)
    reason = Column(Text, nullable=False)
    supporting_evidence_ids = Column(JSON, default=list)
    risk_level = Column(String(20), default="high", nullable=False)
    status = Column(String(30), default="pending", nullable=False)  # pending, approved, rejected, info_requested
    approver_email = Column(String(255), nullable=True)
    decision_reason = Column(Text, nullable=True)
    decided_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
