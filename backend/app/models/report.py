import datetime
import uuid
from sqlalchemy import Column, String, Text, DateTime, JSON
from ..database import Base

class IntelligenceReport(Base):
    __tablename__ = "intelligence_reports"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    report_id = Column(String(64), unique=True, index=True, nullable=False)
    investigation_id = Column(String(64), index=True, nullable=False)
    title = Column(String(255), nullable=False)
    version = Column(String(20), default="1.0", nullable=False)
    status = Column(String(30), default="draft", nullable=False)  # draft, under_review, approved
    sections_json = Column(JSON, default=dict)  # All 14 structured sections
    reviewer_email = Column(String(255), nullable=True)
    reviewer_comments = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    approved_at = Column(DateTime, nullable=True)
