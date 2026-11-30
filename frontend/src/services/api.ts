import {
  User, Investigation, EvidenceItem, AgentRun, GraphData,
  RiskAssessment, ApprovalRequest, IntelligenceReport,
  AuditEvent, SystemOverview
} from '../types';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000') + '/api/v1';

function getAuthToken(): string | null {
  return localStorage.getItem('investra_token');
}

export function setAuthToken(token: string | null) {
  if (token) {
    localStorage.setItem('investra_token', token);
  } else {
    localStorage.removeItem('investra_token');
  }
}

async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const token = getAuthToken();
  const headers: HeadersInit = {
    ...options.headers,
  };

  if (!(options.body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
  }

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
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
    throw new Error(errorDetail || `Request failed with HTTP status ${response.status}`);
  }

  return response.json();
}

export const api = {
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
  getUsers: () => request<User[]>('/auth/users'),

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
  updateInvestigation: (id: string, data: any) => request<Investigation>(`/investigations/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(data),
  }),

  // Evidence
  listEvidence: (investigationId?: string) => {
    const q = investigationId ? `?investigation_id=${investigationId}` : '';
    return request<EvidenceItem[]>(`/evidence${q}`);
  },
  uploadEvidence: (formData: FormData) => request<EvidenceItem>('/evidence/upload', {
    method: 'POST',
    body: formData,
  }),
  verifyEvidenceHash: (evidenceId: string) => request<any>(`/evidence/${evidenceId}/verify-hash`, {
    method: 'POST',
  }),
  getEvidencePreview: (evidenceId: string) => request<{ preview_content: string }>(`/evidence/${evidenceId}/preview`),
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

  // Graph
  getGraph: (investigationId: string) => request<GraphData>(`/graph/${investigationId}`),
  toggleEdgeVerification: (investigationId: string, edgeId: string) => request<any>(`/graph/${investigationId}/verify-edge/${edgeId}`, {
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
};
