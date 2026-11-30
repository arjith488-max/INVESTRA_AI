import React, { useEffect, useState } from 'react';
import {
  FolderGit2, HardDrive, AlertTriangle, CheckSquare,
  Cpu, ShieldAlert, ArrowUpRight, Activity, Clock, ShieldCheck
} from 'lucide-react';
import { MetricCard } from '../components/MetricCard';
import { StatusBadge, PriorityBadge } from '../components/Badge';
import { api } from '../services/api';
import { SystemOverview, Investigation } from '../types';

interface DashboardPageProps {
  onNavigateTab: (tab: any) => void;
  onSelectInvestigation: (id: string) => void;
  onOpenNewCaseModal: () => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  onNavigateTab,
  onSelectInvestigation,
  onOpenNewCaseModal,
}) => {
  const [overview, setOverview] = useState<SystemOverview | null>(null);
  const [recentCases, setRecentCases] = useState<Investigation[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchTelemetry = async () => {
      try {
        const [stats, cases] = await Promise.all([
          api.getOverview().catch(() => null),
          api.listInvestigations().catch(() => []),
        ]);
        if (stats) setOverview(stats);
        if (cases) setRecentCases(cases.slice(0, 4));
      } finally {
        setLoading(false);
      }
    };
    fetchTelemetry();
  }, []);

  return (
    <div className="space-y-6">
      {/* Top Banner / Welcome */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between p-6 bg-white border border-[#E4E7EC] rounded-2xl shadow-card">
        <div>
          <div className="flex items-center space-x-2">
            <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
              CYBER DAWN PLATFORM
            </span>
            <span className="text-xs text-[#667085] font-medium">
              Panimalar Engineering College, Chennai
            </span>
          </div>
          <h2 className="text-xl font-bold text-[#172033] mt-2 tracking-tight">
            Autonomous Investigation & Forensics Command
          </h2>
          <p className="text-xs text-[#667085] mt-1 max-w-2xl font-medium leading-relaxed">
            Coordinating 6 specialized AI agents across cybersecurity intrusions and general investigations with human-governed execution boundaries and SHA-256 evidence integrity.
          </p>
        </div>
        <div className="mt-4 sm:mt-0 flex items-center space-x-3">
          <button
            onClick={() => onNavigateTab('agents')}
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-purple-50 text-purple-700 border border-purple-200 hover:bg-purple-100 transition-colors flex items-center space-x-1.5"
          >
            <Cpu className="w-4 h-4" />
            <span>Launch Agent Swarm</span>
          </button>
          <button
            onClick={onOpenNewCaseModal}
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 shadow-sm transition-all"
          >
            + New Case Wizard
          </button>
        </div>
      </div>

      {/* Summary Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          title="Total Investigations"
          value={overview?.total_investigations || 4}
          subtitle={`${overview?.active_investigations || 2} active under analysis`}
          icon={FolderGit2}
          accentColor="blue"
          onClick={() => onNavigateTab('investigations')}
        />
        <MetricCard
          title="Evidence Files In Vault"
          value={overview?.total_evidence_files || 1}
          subtitle="100% SHA-256 cryptographic binding"
          icon={HardDrive}
          accentColor="emerald"
          onClick={() => onNavigateTab('evidence')}
        />
        <MetricCard
          title="High & Critical Risk Cases"
          value={overview?.high_risk_investigations || 3}
          subtitle="Topological anomalies detected"
          icon={AlertTriangle}
          accentColor="rose"
          onClick={() => onNavigateTab('risk')}
        />
        <MetricCard
          title="Pending Human Approvals"
          value={overview?.pending_approvals || 1}
          subtitle="Restricted actions awaiting review"
          icon={CheckSquare}
          accentColor="amber"
          onClick={() => onNavigateTab('approvals')}
        />
      </div>

      {/* Two Column Grid: Recent Cases & Live Activity Feed */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent Cases Table (2 Cols) */}
        <div className="lg:col-span-2 bg-white border border-[#E4E7EC] rounded-2xl shadow-card p-5">
          <div className="flex items-center justify-between pb-4 border-b border-[#E4E7EC]">
            <div>
              <h3 className="text-sm font-bold text-[#172033]">
                Recent Investigation Cases
              </h3>
              <p className="text-xs text-[#667085] mt-0.5">
                Synthetic demonstration records with full case lifecycle
              </p>
            </div>
            <button
              onClick={() => onNavigateTab('investigations')}
              className="text-xs font-semibold text-blue-600 hover:text-blue-800 flex items-center space-x-1"
            >
              <span>View All Cases</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="divide-y divide-[#E4E7EC] mt-2">
            {recentCases.map((inv) => (
              <div
                key={inv.investigation_id}
                onClick={() => {
                  onSelectInvestigation(inv.investigation_id);
                  onNavigateTab('investigations');
                }}
                className="py-3 px-2 flex items-center justify-between hover:bg-[#F8FAFC] rounded-lg cursor-pointer transition-colors"
              >
                <div className="flex items-center space-x-3">
                  <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center font-bold text-xs flex-shrink-0">
                    <FolderGit2 className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="flex items-center space-x-2">
                      <span className="text-xs font-bold text-[#172033] hover:text-blue-600">
                        {inv.title}
                      </span>
                      <span className="text-[10px] text-[#667085] font-mono">
                        {inv.investigation_id}
                      </span>
                    </div>
                    <p className="text-xs text-[#667085] line-clamp-1 mt-0.5">
                      {inv.description}
                    </p>
                  </div>
                </div>

                <div className="flex items-center space-x-3 flex-shrink-0">
                  <PriorityBadge priority={inv.priority} />
                  <StatusBadge status={inv.status} />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Live Alerts & Telemetry Panel (1 Col) */}
        <div className="bg-white border border-[#E4E7EC] rounded-2xl shadow-card p-5 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-[#E4E7EC]">
            <h3 className="text-sm font-bold text-[#172033]">
              Forensic Telemetry Feed
            </h3>
            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
              LIVE
            </span>
          </div>

          <div className="space-y-3">
            {(overview?.recent_alerts || [
              { id: '1', severity: 'critical', message: 'Egress anomaly: 48MB staged to 198.51.100.42', time: '12m ago' },
              { id: '2', severity: 'high', message: 'Credential stuffing attack on svc_backup_admin', time: '24m ago' },
              { id: '3', severity: 'warning', message: 'SHA-256 verified: auth_audit_202611.log', time: '1h ago' },
            ]).map((alert, idx) => (
              <div key={idx} className="p-3 rounded-lg border border-[#E4E7EC] bg-[#F8FAFC]">
                <div className="flex items-center justify-between mb-1">
                  <span className={`text-[10px] font-bold uppercase ${
                    alert.severity === 'critical' ? 'text-red-600' : alert.severity === 'high' ? 'text-amber-600' : 'text-blue-600'
                  }`}>
                    {alert.severity} Alert
                  </span>
                  <span className="text-[10px] text-[#667085] flex items-center space-x-1">
                    <Clock className="w-3 h-3" />
                    <span>{alert.time}</span>
                  </span>
                </div>
                <p className="text-xs text-[#172033] font-medium leading-snug">
                  {alert.message}
                </p>
              </div>
            ))}
          </div>

          <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 flex items-start space-x-2">
            <ShieldCheck className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
            <div className="text-xs">
              <p className="font-bold text-emerald-900">Append-Only Audit Ledger</p>
              <p className="text-emerald-700 mt-0.5">
                Every agent action and file verification is SHA-256 chained in tamper-evident storage.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
