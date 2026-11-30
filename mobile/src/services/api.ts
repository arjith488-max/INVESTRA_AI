import { Platform } from 'react-native';
import { appStorage } from '../utils/storage';
import {
  User, Investigation, EvidenceItem, AgentRun,
  RiskAssessment, ApprovalRequest, IntelligenceReport,
  AuditEvent, SystemOverview
} from '../types';

const API_URL_STORAGE_KEY = 'investra_api_base_url';

// Priority: 1. EXPO_PUBLIC_API_URL env var, 2. Android emulator host (10.0.2.2), 3. Windows/Web localhost (127.0.0.1)
const DEFAULT_HOST =
  process.env.EXPO_PUBLIC_API_URL ||
  (Platform.OS === 'android' ? 'http://10.0.2.2:8000' : 'http://127.0.0.1:8000');

const savedHost = appStorage.getItem(API_URL_STORAGE_KEY);
let API_BASE = (savedHost || DEFAULT_HOST).replace(/\/+$/, '') + '/api/v1';

let authToken: string | null = null;

export function setApiBaseUrl(url: string) {
  const normalized = url.trim().replace(/\/+$/, '').replace(/\/api\/v1$/, '');
  API_BASE = normalized + '/api/v1';
  appStorage.setItem(API_URL_STORAGE_KEY, normalized);
}

export function getApiBaseUrl(): string {
  return API_BASE;
}

export function getApiHostUrl(): string {
  return API_BASE.replace(/\/api\/v1$/, '');
}

export function setAuthToken(token: string | null) {
  authToken = token;
}

export function getAuthToken(): string | null {
  return authToken;
}

async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {};

  if (!(options.body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
  }

  if (authToken) {
    headers['Authorization'] = `Bearer ${authToken}`;
  }

  if (options.headers) {
    Object.assign(headers, options.headers as Record<string, string>);
  }

  const response = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    let errorDetail = response.statusText;
    try {
      const data = await response.json();
      errorDetail = data.detail || JSON.stringify(data);
    } catch {
      // ignore
    }
    throw new Error(errorDetail || `Request failed with status ${response.status}`);
  }

  return response.json();
}

export const mobileApi = {
  // Health Check (First-Launch & Connection Status)
  checkHealth: async (): Promise<{ status: string; service?: string; environment?: string }> => {
    const hostUrl = getApiHostUrl();
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), 3000) : null;
    try {
      const resp = await fetch(`${hostUrl}/health`, {
        method: 'GET',
        signal: controller ? controller.signal : undefined,
      });
      if (!resp.ok) {
        throw new Error(`Health check returned status ${resp.status}`);
      }
      return resp.json();
    } finally {
      if (timer) clearTimeout(timer);
    }
  },

  // Auth
  login: (data: any) => request<{ access_token: string; user: User }>('/auth/login', {
    method: 'POST',
    body: JSON.stringify(data),
  }),
  register: (data: any) => request<{ access_token: string; user: User }>('/auth/register', {
    method: 'POST',
    body: JSON.stringify(data),
  }),
  getMe: () => request<User>('/auth/me'),

  // Overview
  getOverview: () => request<SystemOverview>('/overview'),

  // Investigations
  listInvestigations: (params?: { status?: string; priority?: string; category?: string; search?: string }) => {
    const q = new URLSearchParams();
    if (params?.status) q.append('status', params.status);
    if (params?.priority) q.append('priority', params.priority);
    if (params?.category) q.append('category', params.category);
    if (params?.search) q.append('search', params.search);
    return request<Investigation[]>(`/investigations?${q.toString()}`);
  },
  getInvestigation: (id: string) => request<Investigation>(`/investigations/${id}`),
  createInvestigation: (data: any) => request<Investigation>('/investigations', {
    method: 'POST',
    body: JSON.stringify(data),
  }),

  // Evidence Vault
  listEvidence: (params?: { investigation_id?: string; file_type?: string; processing_status?: string; verification_status?: string }) => {
    const q = new URLSearchParams();
    if (params?.investigation_id) q.append('investigation_id', params.investigation_id);
    if (params?.file_type && params.file_type !== 'all') q.append('file_type', params.file_type);
    if (params?.processing_status && params.processing_status !== 'all') q.append('processing_status', params.processing_status);
    if (params?.verification_status && params.verification_status !== 'all') q.append('verification_status', params.verification_status);
    const queryString = q.toString() ? `?${q.toString()}` : '';
    return request<EvidenceItem[]>(`/evidence${queryString}`);
  },
  getEvidenceDetails: (evidenceId: string) => request<EvidenceItem>(`/evidence/${evidenceId}`),
  uploadEvidence: (formData: FormData) => request<EvidenceItem>('/evidence/upload', {
    method: 'POST',
    body: formData,
  }),
  verifyEvidenceHash: (evidenceId: string) => request<{
    evidence_id: string;
    original_filename: string;
    stored_hash: string;
    recalculated_hash: string;
    status: string;
    verified_at: string;
    audit_event_id: string;
    explanation: string;
  }>(`/evidence/${evidenceId}/verify-hash`, {
    method: 'POST',
  }),
  getEvidencePreview: (evidenceId: string) => request<{
    evidence_id: string;
    original_filename: string;
    mime_type: string;
    sha256_hash: string;
    verification_status: string;
    processing_status: string;
    preview_content: string;
  }>(`/evidence/${evidenceId}/preview`),
  getEvidenceAudit: (evidenceId: string) => request<AuditEvent[]>(`/evidence/${evidenceId}/audit`),
  retryEvidenceProcessing: (evidenceId: string) => request<any>(`/evidence/${evidenceId}/retry-processing`, {
    method: 'POST',
  }),
  deleteEvidence: (evidenceId: string) => request<any>(`/evidence/${evidenceId}`, {
    method: 'DELETE',
  }),

  // Agents
  getAgentStatus: (investigationId: string) => request<AgentRun[]>(`/agents/status/${investigationId}`),
  executeSwarm: (investigationId: string) => request<any>(`/agents/execute/${investigationId}`, {
    method: 'POST',
  }),
  retryAgent: (investigationId: string, agentName: string) => request<any>(`/agents/retry/${investigationId}/${agentName}`, {
    method: 'POST',
  }),

  // Risk
  getRisk: (investigationId: string) => request<RiskAssessment>(`/risk/${investigationId}`),
  annotateRisk: (investigationId: string, annotations: string) => request<RiskAssessment>(`/risk/${investigationId}/annotate`, {
    method: 'POST',
    body: JSON.stringify({ annotations }),
  }),

  // Approvals
  listApprovals: (status?: string, investigationId?: string) => {
    const q = new URLSearchParams();
    if (status) q.append('status', status);
    if (investigationId) q.append('investigation_id', investigationId);
    return request<ApprovalRequest[]>(`/approvals?${q.toString()}`);
  },
  decideApproval: (requestId: string, decision: 'approved' | 'rejected' | 'info_requested', reason: string) =>
    request<ApprovalRequest>(`/approvals/${requestId}/decision`, {
      method: 'POST',
      body: JSON.stringify({ decision, reason }),
    }),

  // Reports
  getReport: (investigationId: string) => request<IntelligenceReport>(`/reports/${investigationId}`),
  approveReport: (investigationId: string, notes?: string) => request<IntelligenceReport>(`/reports/${investigationId}/approve`, {
    method: 'POST',
    body: JSON.stringify({ notes }),
  }),

  // Audit
  listAudit: (investigationId?: string, action?: string) => {
    const q = new URLSearchParams();
    if (investigationId) q.append('investigation_id', investigationId);
    if (action) q.append('action', action);
    return request<AuditEvent[]>(`/audit?${q.toString()}`);
  },
  verifyAudit: () => request<{ is_valid: boolean; total_records: number; first_tampered_index: number | null }>('/audit/verify'),

  // Graph & Intelligence
  getGraph: (investigationId: string) => request<import('../types').GraphResponse>(`/graph/${investigationId}`),
  extractEvidenceEntities: (investigationId: string, evidenceId: string) =>
    request<any>(`/graph/${investigationId}/extract-entities/${evidenceId}`, { method: 'POST' }),
  runCorrelation: (investigationId: string) =>
    request<{
      status: string;
      investigation_id: string;
      entities_evaluated: number;
      relationships_found: number;
      verified_relationships: number;
      hypothetical_relationships: number;
      density: number;
    }>(`/graph/${investigationId}/correlate`, { method: 'POST' }),
  listEntities: (investigationId: string, entityType?: string) => {
    const q = new URLSearchParams();
    if (entityType && entityType !== 'all') q.append('entity_type', entityType);
    return request<import('../types').ExtractedEntity[]>(`/graph/${investigationId}/entities?${q.toString()}`);
  },
  verifyEdge: (investigationId: string, edgeId: string) =>
    request<{
      status: string;
      edge_id: string;
      is_verified: boolean;
      relationship_type: string;
      explanation?: string;
    }>(`/graph/${investigationId}/verify-edge/${edgeId}`, { method: 'POST' }),

  // Phase 4: Threat Intelligence
  lookupThreatIntel: (type: string, value: string, investigationId?: string) => {
    const q = new URLSearchParams({ type, value });
    if (investigationId) q.append('investigation_id', investigationId);
    return request<import('../types').ThreatIntelResult>(`/threat-intel/lookup?${q.toString()}`);
  },
  bulkThreatIntel: (investigationId: string, indicators: Array<{ type: string; value: string }>) =>
    request<{
      investigation_id: string;
      total_analyzed: number;
      malicious_count: number;
      suspicious_count: number;
      clean_count: number;
      unavailable_count: number;
      results: import('../types').ThreatIntelResult[];
    }>(`/threat-intel/bulk-lookup/${investigationId}`, {
      method: 'POST',
      body: JSON.stringify(indicators),
    }),

  // Phase 4: Investigation Timeline
  getTimeline: (investigationId: string, category?: string, verifiedOnly?: boolean) => {
    const q = new URLSearchParams();
    if (category && category !== 'ALL') q.append('category', category);
    if (verifiedOnly) q.append('verified_only', 'true');
    const queryString = q.toString() ? `?${q.toString()}` : '';
    return request<import('../types').TimelineResponse>(`/timeline/${investigationId}${queryString}`);
  },
  reconstructTimeline: (investigationId: string) =>
    request<{
      status: string;
      investigation_id: string;
      events_count: number;
      verified_events_count: number;
      inferred_events_count: number;
    }>(`/timeline/${investigationId}/reconstruct`, { method: 'POST' }),

  // Phase 4: Investigation Copilot
  queryCopilot: (investigationId: string, query: string) =>
    request<import('../types').CopilotQueryResponse>(`/copilot/${investigationId}/query`, {
      method: 'POST',
      body: JSON.stringify({ query }),
    }),
  getCopilotSuggestions: (investigationId: string) =>
    request<{ investigation_id: string; suggestions: string[] }>(`/copilot/${investigationId}/suggestions`),

  // Phase 4: Explainable Risk Recalculation
  recalculateRisk: (investigationId: string) =>
    request<{
      investigation_id: string;
      risk_score: number;
      overall_risk_level: string;
      confidence_score: number;
      factor_breakdown: Record<string, any>;
      supporting_evidence_ids: string[];
      recommendations: string[];
    }>(`/risk/${investigationId}/calculate`, { method: 'POST' }),

  // Phase 4: Advanced Report Regeneration & Export
  regenerateReport: (investigationId: string) =>
    request<IntelligenceReport>(`/reports/${investigationId}/regenerate`, { method: 'POST' }),
  getReportPdfUrl: (investigationId: string) =>
    `${API_BASE}/reports/${investigationId}/export/pdf`,
  downloadReportPdf: async (investigationId: string): Promise<Blob> => {
    const headers: Record<string, string> = {};
    if (authToken) {
      headers['Authorization'] = `Bearer ${authToken}`;
    }
    const response = await fetch(`${API_BASE}/reports/${investigationId}/export/pdf`, {
      method: 'GET',
      headers,
    });
    if (!response.ok) {
      if (response.status === 401 || response.status === 403) {
        throw new Error('Unauthorized: Please sign in again to export this intelligence report.');
      }
      throw new Error(`PDF export failed with status ${response.status}`);
    }
    return response.blob();
  },

  // Phase 5D: Database Backup & Recovery
  listBackups: () => request<{
    backups_dir: string;
    retention_count: number;
    backups: Array<{
      filename: string;
      size_bytes: number;
      created_at_utc: string;
      valid: boolean;
      upload_count: number;
      db_size_bytes: number;
      error?: string | null;
    }>;
  }>('/backup/list'),
  createBackup: () => request<{
    filename: string;
    size_bytes: number;
    created_at_utc: string;
    upload_count: number;
  }>('/backup/create', { method: 'POST' }),
  validateBackup: (filename: string) =>
    request<{ filename: string; valid: boolean; upload_count: number }>(`/backup/${encodeURIComponent(filename)}/validate`, {
      method: 'POST',
    }),
  restoreBackup: (filename: string) =>
    request<{ restored: boolean; filename: string; safety_backup?: string | null }>(
      `/backup/${encodeURIComponent(filename)}/restore?confirm=true`,
      { method: 'POST' }
    ),
  deleteBackup: (filename: string) =>
    request<{ deleted: boolean; filename: string }>(
      `/backup/${encodeURIComponent(filename)}?confirm=true`,
      { method: 'DELETE' }
    ),
};
