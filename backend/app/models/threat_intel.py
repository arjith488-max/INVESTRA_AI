import datetime
import uuid
from sqlalchemy import Column, String, Integer, DateTime, JSON, Text
from ..database import Base

class ThreatIntelResult(Base):
    __tablename__ = "threat_intel_results"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    indicator_type = Column(String(50), index=True, nullable=False)  # ip_address, domain, file_hash, url, cve, email
    indicator_value = Column(String(255), index=True, nullable=False)
    provider_name = Column(String(100), nullable=False)  # virustotal, abuseipdb, urlhaus, nvd, internal_sandbox
    reputation_status = Column(String(50), nullable=False, default="unknown")  # clean, suspicious, malicious, unavailable, unknown
    threat_score = Column(Integer, default=0, nullable=False)  # 0 to 100
    threat_details = Column(JSON, default=dict)
    attribution_source = Column(String(255), nullable=True)
    last_checked_at = Column(DateTime, default=datetime.datetime.utcnow)
    cached_until = Column(DateTime, nullable=False)
