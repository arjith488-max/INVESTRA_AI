import hashlib
import json
import uuid
import datetime
from typing import Optional, Dict, Any, Tuple
from sqlalchemy.orm import Session
from ..models.audit import AuditEvent

GENESIS_HASH = "0" * 64

def calculate_event_hash(
    prev_hash: str,
    event_id: str,
    actor_email: str,
    action: str,
    resource_type: str,
    resource_id: Optional[str],
    outcome: str,
    metadata_json: Dict[str, Any],
    timestamp_str: str
) -> str:
    metadata_canonical = json.dumps(metadata_json, sort_keys=True)
    payload = f"{prev_hash}|{event_id}|{actor_email}|{action}|{resource_type}|{resource_id or ''}|{outcome}|{metadata_canonical}|{timestamp_str}"
    return hashlib.sha256(payload.encode("utf-8")).hexdigest()

def log_audit_event(
    db: Session,
    actor_email: str,
    action: str,
    resource_type: str,
    resource_id: Optional[str] = None,
    investigation_id: Optional[str] = None,
    outcome: str = "success",
    metadata_json: Optional[Dict[str, Any]] = None
) -> AuditEvent:
    if metadata_json is None:
        metadata_json = {}

    last_event = db.query(AuditEvent).order_by(AuditEvent.timestamp.desc(), AuditEvent.id.desc()).first()
    prev_hash = last_event.current_hash if last_event else GENESIS_HASH

    event_id = f"EVT-{datetime.datetime.utcnow().strftime('%Y%m%d%H%M%S')}-{uuid.uuid4().hex[:6].upper()}"
    now = datetime.datetime.utcnow()
    timestamp_str = now.isoformat()

    current_hash = calculate_event_hash(
        prev_hash=prev_hash,
        event_id=event_id,
        actor_email=actor_email,
        action=action,
        resource_type=resource_type,
        resource_id=resource_id,
        outcome=outcome,
        metadata_json=metadata_json,
        timestamp_str=timestamp_str
    )

    event = AuditEvent(
        event_id=event_id,
        actor_email=actor_email,
        action=action,
        resource_type=resource_type,
        resource_id=resource_id,
        investigation_id=investigation_id,
        outcome=outcome,
        metadata_json=metadata_json,
        prev_hash=prev_hash,
        current_hash=current_hash,
        timestamp=now
    )
    db.add(event)
    db.commit()
    db.refresh(event)
    return event

def verify_audit_chain(db: Session) -> Tuple[bool, int, Optional[int]]:
    events = db.query(AuditEvent).order_by(AuditEvent.timestamp.asc(), AuditEvent.id.asc()).all()
    if not events:
        return True, 0, None

    expected_prev_hash = GENESIS_HASH
    for idx, event in enumerate(events):
        if event.prev_hash != expected_prev_hash:
            return False, len(events), idx

        calc_hash = calculate_event_hash(
            prev_hash=event.prev_hash,
            event_id=event.event_id,
            actor_email=event.actor_email,
            action=event.action,
            resource_type=event.resource_type,
            resource_id=event.resource_id,
            outcome=event.outcome,
            metadata_json=event.metadata_json,
            timestamp_str=event.timestamp.isoformat()
        )

        if event.current_hash != calc_hash:
            return False, len(events), idx

        expected_prev_hash = event.current_hash

    return True, len(events), None
