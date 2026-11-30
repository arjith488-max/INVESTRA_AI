import datetime
import uuid
from sqlalchemy import Column, String, Text, DateTime, JSON
from ..database import Base

class AuditEvent(Base):
    __tablename__ = "audit_events"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    event_id = Column(String(64), unique=True, index=True, nullable=False)
    actor_email = Column(String(255), nullable=False)
    action = Column(String(100), nullable=False)
    resource_type = Column(String(50), nullable=False)
    resource_id = Column(String(64), nullable=True)
    investigation_id = Column(String(64), nullable=True, index=True)
    outcome = Column(String(20), default="success", nullable=False)  # success, failure, warning
    metadata_json = Column(JSON, default=dict)
    prev_hash = Column(String(64), nullable=False)
    current_hash = Column(String(64), nullable=False, index=True)
    timestamp = Column(DateTime, default=datetime.datetime.utcnow, index=True)
