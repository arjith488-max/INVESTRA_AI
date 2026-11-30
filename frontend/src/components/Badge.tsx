import React from 'react';
import { CheckCircle2, AlertTriangle, ShieldCheck, Sparkles, XCircle } from 'lucide-react';

export const StatusBadge: React.FC<{ status: string }> = ({ status }) => {
  const styles: Record<string, string> = {
    active: 'bg-blue-50 text-blue-700 border-blue-200',
    under_review: 'bg-purple-50 text-purple-700 border-purple-200',
    pending_approval: 'bg-amber-50 text-amber-700 border-amber-200',
    completed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    archived: 'bg-gray-100 text-gray-700 border-gray-200',
    draft: 'bg-slate-100 text-slate-700 border-slate-200',
    verified: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    mismatch: 'bg-rose-50 text-rose-700 border-rose-200',
    unavailable: 'bg-gray-100 text-gray-700 border-gray-200',
  };

  const clean = status.toLowerCase();
  const style = styles[clean] || 'bg-gray-100 text-gray-700 border-gray-200';

  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold border ${style}`}>
      <span className="w-1.5 h-1.5 rounded-full bg-current mr-1.5"></span>
      {status.replace(/_/g, ' ').toUpperCase()}
    </span>
  );
};

export const PriorityBadge: React.FC<{ priority: string }> = ({ priority }) => {
  const styles: Record<string, string> = {
    critical: 'bg-rose-50 text-rose-700 border-rose-200',
    high: 'bg-amber-50 text-amber-700 border-amber-200',
    medium: 'bg-blue-50 text-blue-700 border-blue-200',
    low: 'bg-slate-50 text-slate-700 border-slate-200',
  };

  const clean = priority.toLowerCase();
  const style = styles[clean] || 'bg-slate-50 text-slate-700 border-slate-200';

  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold border ${style}`}>
      {priority.toUpperCase()}
    </span>
  );
};

export const ProvenanceBadge: React.FC<{ isVerified: boolean }> = ({ isVerified }) => {
  if (isVerified) {
    return (
      <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
        <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
        <span>Verified Forensic Fact</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-purple-50 text-purple-800 border border-purple-200">
      <Sparkles className="w-3.5 h-3.5 text-purple-600" />
      <span>AI-Suggested Link</span>
    </span>
  );
};
