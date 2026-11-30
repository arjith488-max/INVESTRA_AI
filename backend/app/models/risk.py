import datetime
import uuid
from sqlalchemy import Column, String, Integer, DateTime, JSON, Text
from ..database import Base

class RiskAssessment(Base):
    __tablename__ = "risk_assessments"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    investigation_id = Column(String(64), unique=True, index=True, nullable=False)
    overall_risk_level = Column(String(20), default="medium", nullable=False)  # critical, high, medium, low
    risk_score = Column(Integer, default=50, nullable=False)  # 0 to 100
    confidence_score = Column(Integer, default=80, nullable=False)  # 0 to 100
    anomalies = Column(JSON, default=list)
    threat_indicators = Column(JSON, default=list)
    missing_information = Column(JSON, default=list)
    recommendations = Column(JSON, default=list)
    investigator_annotations = Column(Text, nullable=True)
    generating_agent = Column(String(50), default="risk_analysis", nullable=False)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow)
