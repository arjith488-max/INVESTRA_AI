import datetime
import uuid
from sqlalchemy import Column, String, Text, Integer, DateTime, JSON
from ..database import Base

class ExtractedContent(Base):
    __tablename__ = "extracted_contents"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    evidence_id = Column(String(64), unique=True, index=True, nullable=False)
    investigation_id = Column(String(64), index=True, nullable=False)
    extraction_method = Column(String(50), default="digital_text", nullable=False)  # digital_text, ocr, structured_parse
    total_pages = Column(Integer, default=1, nullable=False)
    total_characters = Column(Integer, default=0, nullable=False)
    full_text = Column(Text, nullable=False)
    page_data_json = Column(JSON, default=list)  # list of {page: int, text: str, method: str}
    metadata_json = Column(JSON, default=dict)
    extracted_at = Column(DateTime, default=datetime.datetime.utcnow)
