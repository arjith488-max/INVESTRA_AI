import datetime
import uuid
from sqlalchemy import Column, String, Text, Integer, DateTime, JSON
from ..database import Base

class Evidence(Base):
    __tablename__ = "evidence"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    evidence_id = Column(String(64), unique=True, index=True, nullable=False)  # EVD-2026-001
    investigation_id = Column(String(64), index=True, nullable=False)
    original_filename = Column(String(255), nullable=False)
    stored_filename = Column(String(255), nullable=False)
    mime_type = Column(String(100), nullable=False)
    file_extension = Column(String(20), nullable=False)
    file_size_bytes = Column(Integer, nullable=False)
    sha256_hash = Column(String(64), nullable=False, index=True)
    storage_path = Column(String(500), nullable=False)
    uploaded_by = Column(String(255), nullable=False)
    processing_status = Column(String(30), default="uploaded", nullable=False)  # uploaded, queued, processing, processed, failed, verification_required
    verification_status = Column(String(30), default="verified", nullable=False)  # verified, mismatch, unavailable
    error_message = Column(Text, nullable=True)
    extracted_text_preview = Column(Text, nullable=True)
    metadata_json = Column(JSON, default=dict)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow)
