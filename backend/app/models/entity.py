import datetime
import uuid
from sqlalchemy import Column, String, Boolean, DateTime, JSON
from ..database import Base

class Entity(Base):
    __tablename__ = "entities"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    entity_id = Column(String(64), index=True, nullable=False)
    investigation_id = Column(String(64), index=True, nullable=False)
    name = Column(String(255), nullable=False)
    entity_type = Column(String(50), nullable=False)  # person, user_account, ip_address, device, document, event, transaction, organization, location
    metadata_json = Column(JSON, default=dict)
    is_verified = Column(Boolean, default=False)
    source_evidence_ids = Column(JSON, default=list)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

class EntityRelationship(Base):
    __tablename__ = "entity_relationships"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    investigation_id = Column(String(64), index=True, nullable=False)
    source_entity_id = Column(String(64), nullable=False)
    target_entity_id = Column(String(64), nullable=False)
    relationship_type = Column(String(50), nullable=False)  # connected_to, accessed, transferred, associated_with, mentioned_in, occurred_before, shared_identifier
    is_verified = Column(Boolean, default=False)  # False = AI-suggested; True = Verified Forensic Fact
    confidence_score = Column(String(10), default="0.85")
    evidence_provenance_id = Column(String(64), nullable=True)
    description = Column(String(255), nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
