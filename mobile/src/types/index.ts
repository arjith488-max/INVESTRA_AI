export type UserRole = 'admin' | 'investigator' | 'reviewer' | 'viewer';

export interface User {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  is_active: boolean;
  created_at: string;
}

export interface Investigation {
  id: string;
  investigation_id: string;
  title: string;
  category: 'cybersecurity' | 'general';
  description?: string;
  objective?: string;
  priority: 'low' | 'medium' | 'high' | 'critical';
  status: 'draft' | 'active' | 'under_review' | 'pending_approval' | 'completed' | 'archived';
  assigned_investigator?: string;
  assigned_agents: string[];
  indicators: Array<{ type: string; value: string }>;
  governance_config: Record<string, any>;
  is_synthetic_demo: string;
  created_at: string;
  updated_at: string;
}

export interface EvidenceItem {
  id: string;
  evidence_id: string;
  investigation_id: string;
  original_filename: string;
  stored_filename: string;
  mime_type: string;
  file_extension: string;
  file_size_bytes: number;
  sha256_hash: string;
  uploaded_by: string;
  processing_status: 'uploaded' | 'queued' | 'processing' | 'processed' | 'failed' | 'verification_required';
  verification_status: 'verified' | 'mismatch' | 'unavailable';
  error_message?: string;
  extracted_text_preview?: string;
  metadata_json: Record<string, any>;
  created_at: string;
}

export interface AgentRun {
  id: string;
  investigation_id: string;
  agent_name: string;
  status: 'idle' | 'queued' | 'running' | 'completed' | 'failed' | 'waiting_for_approval';
  current_action?: string;
  reasoning_log: Array<{ timestamp: string; agent: string; thought: string }>;
  findings: Array<{
    finding_id: string;
    agent_name: string;
    investigation_id: string;
    evidence_id?: string;
    source_reference?: string;
    observed_fact: string;
    ai_interpretation: string;
    confidence: number;
    verification_status: string;
    timestamp: string;
  }>;
  token_usage: number;
  duration_ms: number;
  error_message?: string;
  created_at: string;
  completed_at?: string;
}

export interface RiskAssessment {
  id: string;
  investigation_id: string;
  overall_risk_level: 'critical' | 'high' | 'medium' | 'low';
  risk_score: number;
  confidence_score: number;
  anomalies: Array<{ id?: string; name: string; severity?: string; weight?: number }>;
  threat_indicators: Array<{ ioc: string; type: string; confidence: string }>;
  missing_information: string[];
  recommendations: string[];
  investigator_annotations?: string;
  generating_agent: string;
  created_at: string;
  updated_at: string;
}

export interface ApprovalRequest {
  id: string;
  request_id: string;
  investigation_id: string;
  requesting_agent: string;
  requested_action: string;
  reason: string;
  supporting_evidence_ids: string[];
  risk_level: string;
  status: 'pending' | 'approved' | 'rejected' | 'info_requested';
  approver_email?: string;
  decision_reason?: string;
  decided_at?: string;
  created_at: string;
}

export interface IntelligenceReport {
  id: string;
  report_id: string;
  investigation_id: string;
  title: string;
  version: string;
  status: 'draft' | 'under_review' | 'approved';
  sections_json: Record<string, any>;
  reviewer_email?: string;
  reviewer_comments?: string;
  created_at: string;
  approved_at?: string;
}

export interface AuditEvent {
  id: string;
  event_id: string;
  actor_email: string;
  action: string;
  resource_type: string;
  resource_id?: string;
  investigation_id?: string;
  outcome: 'success' | 'failure' | 'warning';
  metadata_json: Record<string, any>;
  prev_hash: string;
  current_hash: string;
  timestamp: string;
}

export interface SystemOverview {
  total_investigations: number;
  active_investigations: number;
  high_risk_investigations: number;
  completed_investigations: number;
  total_evidence_files: number;
  pending_approvals: number;
  active_agent_runs: number;
  tamper_status: string;
  recent_alerts: Array<{ id: string; severity: string; message: string; time: string }>;
}

export interface GraphNode {
  id: string;
  label: string;
  type: string;
  is_verified: boolean;
  evidence_sources: string[];
  properties: Record<string, any>;
  x?: number;
  y?: number;
}

export interface GraphEdge {
  id: string;
  source: string;
  target: string;
  label: string;
  is_verified: boolean;
  confidence: string;
  provenance_evidence_id?: string;
  description?: string;
}

export interface GraphResponse {
  investigation_id: string;
  nodes: GraphNode[];
  edges: GraphEdge[];
  total_nodes: number;
  total_edges: number;
  verified_links_count: number;
  ai_suggested_links_count: number;
}

export interface ExtractedEntity {
  entity_id: string;
  investigation_id: string;
  name: string;
  entity_type: string;
  is_verified: boolean;
  source_evidence_ids: string[];
  metadata_json: Record<string, any>;
}

export interface TimelineEvent {
  event_id: string;
  description: string;
  original_timestamp: string;
  normalized_timestamp: string;
  source_evidence_id?: string;
  source_location?: string;
  category: 'authentication' | 'network' | 'file_system' | 'c2_communication' | 'audit' | 'anomaly' | string;
  is_verified: boolean;
  confidence: number;
}

export interface TimelineResponse {
  investigation_id: string;
  total_events: number;
  verified_events_count: number;
  inferred_events_count: number;
  events: TimelineEvent[];
}

export interface ThreatIntelResult {
  indicator_type: string;
  indicator_value: string;
  status: 'clean' | 'suspicious' | 'malicious' | 'unavailable' | 'unknown';
  threat_score: number;
  provider: string;
  attribution_source?: string;
  details: Record<string, any>;
  last_checked_at: string;
  from_cache: boolean;
  is_unavailable: boolean;
}

export interface CopilotQueryResponse {
  investigation_id: string;
  query: string;
  answer: string;
  citations: string[];
  is_llm_generated: boolean;
  provider: string;
  model: string;
  token_usage?: number;
  suggested_followups: string[];
  safety_notice: string;
}


