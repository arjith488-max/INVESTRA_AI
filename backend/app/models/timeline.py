import datetime
import uuid
from sqlalchemy import Column, String, Float, Boolean, DateTime, JSON, Text
from ..database import Base

class TimelineEvent(Base):
    __tablename__ = "timeline_events"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    event_id = Column(String(64), index=True, nullable=False)
    investigation_id = Column(String(64), index=True, nullable=False)
    event_description = Column(Text, nullable=False)
    original_timestamp = Column(String(100), nullable=False)  # Raw unnormalized string
    normalized_timestamp = Column(DateTime, nullable=False, index=True)  # UTC normalized
    source_evidence_id = Column(String(64), nullable=True)
    source_location = Column(String(255), nullable=True)  # Line number, page, or record index
    event_category = Column(String(50), nullable=False, default="anomaly")  # authentication, network, file_system, c2_communication, audit, anomaly
    is_verified = Column(Boolean, default=True, nullable=False)  # True = directly observed in evidence; False = timeline inference
    confidence = Column(Float, default=0.95, nullable=False)
    metadata_json = Column(JSON, default=dict)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
