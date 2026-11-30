from pydantic import BaseModel, EmailStr, Field
from typing import List, Optional, Dict, Any
from datetime import datetime

# --- Auth Schemas ---
class UserLogin(BaseModel):
    email: EmailStr
    password: str

class UserRegister(BaseModel):
    email: EmailStr
    password: str
    full_name: str
    role: Optional[str] = "investigator"

class UserResponse(BaseModel):
    id: str
    email: EmailStr
    full_name: str
    role: str
    is_active: bool
    created_at: datetime

    class Config:
        from_attributes = True

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse

# --- Investigation Schemas ---
class InvestigationCreate(BaseModel):
    title: str = Field(..., min_length=3)
    category: str = "cybersecurity"  # cybersecurity or general
    description: Optional[str] = None
    objective: Optional[str] = None
    priority: str = "medium"  # low, medium, high, critical
    assigned_investigator: Optional[str] = None
    assigned_agents: Optional[List[str]] = [
        "supervisor", "data_analysis", "threat_detection",
        "evidence_correlation", "risk_analysis", "report_generation"
    ]
    indicators: Optional[List[Dict[str, Any]]] = []
    governance_config: Optional[Dict[str, Any]] = {
        "max_tool_invocations": 25,
        "human_approval_required_for_restricted": True,
        "max_runtime_seconds": 300
    }

class InvestigationUpdate(BaseModel):
    title: Optional[str] = None
    category: Optional[str] = None
    description: Optional[str] = None
    objective: Optional[str] = None
    priority: Optional[str] = None
    status: Optional[str] = None
    assigned_investigator: Optional[str] = None
    assigned_agents: Optional[List[str]] = None
    indicators: Optional[List[Dict[str, Any]]] = None
    governance_config: Optional[Dict[str, Any]] = None

class InvestigationResponse(BaseModel):
    id: str
    investigation_id: str
    title: str
    category: str
    description: Optional[str] = None
    objective: Optional[str] = None
    priority: str
    status: str
    assigned_investigator: Optional[str] = None
    assigned_agents: List[str] = []
    indicators: List[Dict[str, Any]] = []
    governance_config: Dict[str, Any] = {}
    is_synthetic_demo: str
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True

# --- Evidence Schemas ---
class EvidenceResponse(BaseModel):
    id: str
    evidence_id: str
    investigation_id: str
    original_filename: str
    stored_filename: str
    mime_type: str
    file_extension: str
    file_size_bytes: int
    sha256_hash: str
    uploaded_by: str
    processing_status: str
    verification_status: str
    error_message: Optional[str] = None
    extracted_text_preview: Optional[str] = None
    metadata_json: Dict[str, Any] = {}
    created_at: datetime

    class Config:
        from_attributes = True

class HashVerificationResponse(BaseModel):
    evidence_id: str
    original_filename: str
    stored_hash: str
    recalculated_hash: str
    status: str  # verified, mismatch, missing_file, verification_error, not_verified
    verified_at: datetime
    audit_event_id: str
    explanation: str = "Matching hash confirms byte-level integrity relative to recorded ingest digest. Does not assert ground-truth authenticity."

class RetryProcessingResponse(BaseModel):
    evidence_id: str
    previous_status: str
    new_status: str
    message: str

# --- Agent Schemas ---
class AgentFinding(BaseModel):
    finding_id: str
    agent_name: str
    investigation_id: str
    evidence_id: Optional[str] = None
    source_reference: Optional[str] = None
    observed_fact: str
    ai_interpretation: str
    confidence: float
    verification_status: str = "ai_suggested"  # verified, ai_suggested
    timestamp: datetime

class AgentRunResponse(BaseModel):
    id: str
    investigation_id: str
    agent_name: str
    status: str
    current_action: Optional[str] = None
    reasoning_log: List[Dict[str, Any]] = []
    findings: List[Dict[str, Any]] = []
    token_usage: int
    duration_ms: int
    error_message: Optional[str] = None
    created_at: datetime
    completed_at: Optional[datetime] = None

    class Config:
        from_attributes = True

# --- Graph Schemas ---
class GraphNode(BaseModel):
    id: str
    label: str
    type: str  # person, ip_address, user_account, device, document, event, transaction, organization, location
    is_verified: bool = False
    evidence_sources: List[str] = []
    properties: Dict[str, Any] = {}

class GraphEdge(BaseModel):
    id: str
    source: str
    target: str
    label: str  # connected_to, accessed, transferred, associated_with, mentioned_in, occurred_before, shared_identifier
    is_verified: bool = False  # False = AI-suggested; True = Verified Fact
    confidence: str = "0.85"
    provenance_evidence_id: Optional[str] = None

class GraphResponse(BaseModel):
    investigation_id: str
    nodes: List[GraphNode]
    edges: List[GraphEdge]
    total_nodes: int
    total_edges: int
    verified_links_count: int
    ai_suggested_links_count: int

# --- Risk Schemas ---
class RiskResponse(BaseModel):
    id: str
    investigation_id: str
    overall_risk_level: str  # critical, high, medium, low
    risk_score: int  # 0 to 100
    confidence_score: int  # 0 to 100
    anomalies: List[Dict[str, Any]] = []
    threat_indicators: List[Dict[str, Any]] = []
    missing_information: List[str] = []
    recommendations: List[str] = []
    investigator_annotations: Optional[str] = None
    generating_agent: str
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True

class RiskAnnotateRequest(BaseModel):
    annotations: str

# --- Approval Schemas ---
class ApprovalResponse(BaseModel):
    id: str
    request_id: str
    investigation_id: str
    requesting_agent: str
    requested_action: str
    reason: str
    supporting_evidence_ids: List[str] = []
    risk_level: str
    status: str  # pending, approved, rejected, info_requested
    approver_email: Optional[str] = None
    decision_reason: Optional[str] = None
    decided_at: Optional[datetime] = None
    created_at: datetime

    class Config:
        from_attributes = True

class ApprovalDecisionRequest(BaseModel):
    decision: str  # approve, reject, request_info
    reason: str

# --- Report Schemas ---
class IntelligenceReportResponse(BaseModel):
    id: str
    report_id: str
    investigation_id: str
    title: str
    version: str
    status: str
    sections_json: Dict[str, Any]
    reviewer_email: Optional[str] = None
    reviewer_comments: Optional[str] = None
    created_at: datetime
    approved_at: Optional[datetime] = None

    class Config:
        from_attributes = True

# --- Audit Schemas ---
class AuditEventResponse(BaseModel):
    id: str
    event_id: str
    actor_email: str
    action: str
    resource_type: str
    resource_id: Optional[str] = None
    investigation_id: Optional[str] = None
    outcome: str
    metadata_json: Dict[str, Any] = {}
    prev_hash: str
    current_hash: str
    timestamp: datetime

    class Config:
        from_attributes = True

class AuditVerificationResponse(BaseModel):
    is_valid: bool
    total_records: int
    first_tampered_index: Optional[int] = None
    verified_at: datetime

# --- System Overview Schemas ---
class SystemStats(BaseModel):
    total_investigations: int
    active_investigations: int
    high_risk_investigations: int
    completed_investigations: int
    total_evidence_files: int
    pending_approvals: int
    active_agent_runs: int
    tamper_status: str  # Verified Untampered
    recent_alerts: List[Dict[str, Any]] = []

# --- Phase 4 Advanced Intelligence Schemas ---
class AgentTaskOutput(BaseModel):
    agent_id: str
    task: str
    execution_status: str
    findings: List[Dict[str, Any]] = []
    evidence_references: List[str] = []
    reasoning_summary: str
    confidence: float
    timestamp: str
    errors: Optional[List[str]] = None

class TimelineEventModel(BaseModel):
    event_id: str
    description: str
    original_timestamp: str
    normalized_timestamp: str
    source_evidence_id: Optional[str] = None
    source_location: Optional[str] = None
    category: str
    is_verified: bool
    confidence: float

class TimelineResponse(BaseModel):
    investigation_id: str
    total_events: int
    verified_events_count: int
    inferred_events_count: int
    events: List[TimelineEventModel] = []

class ThreatIntelResultModel(BaseModel):
    indicator_type: str
    indicator_value: str
    status: str
    threat_score: int
    provider: str
    attribution_source: Optional[str] = None
    details: Dict[str, Any] = {}
    last_checked_at: str
    from_cache: bool = False
    is_unavailable: bool = False

class CopilotQueryRequest(BaseModel):
    query: str

class CopilotQueryResponse(BaseModel):
    investigation_id: str
    query: str
    answer: str
    citations: List[str] = []
    is_llm_generated: bool
    provider: str
    model: str
    token_usage: int = 0
    suggested_followups: List[str] = []
    safety_notice: str

