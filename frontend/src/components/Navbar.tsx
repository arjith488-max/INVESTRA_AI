import React from 'react';
import { Search, ShieldCheck, Bell, ChevronDown, Sparkles } from 'lucide-react';
import { Investigation, User } from '../types';

interface NavbarProps {
  investigations: Investigation[];
  activeInvestigationId: string | null;
  onSelectInvestigation: (id: string) => void;
  currentUser: User | null;
  tamperStatus?: string;
  onOpenNewCaseModal: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  investigations,
  activeInvestigationId,
  onSelectInvestigation,
  currentUser,
  tamperStatus = 'Verified Untampered (SHA-256 Chained)',
  onOpenNewCaseModal,
}) => {
  return (
    <header className="h-16 bg-white border-b border-[#E4E7EC] px-6 flex items-center justify-between sticky top-0 z-20">
      {/* Active Case Selector */}
      <div className="flex items-center space-x-4">
        <label className="text-xs font-semibold text-[#667085] uppercase tracking-wider hidden sm:block">
          Active Case:
        </label>
        <div className="relative">
          <select
            value={activeInvestigationId || ''}
            onChange={(e) => onSelectInvestigation(e.target.value)}
            className="appearance-none bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg px-3 py-1.5 pr-8 text-xs font-semibold text-[#172033] hover:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 cursor-pointer min-w-[220px]"
          >
            {investigations.map((inv) => (
              <option key={inv.investigation_id} value={inv.investigation_id}>
                {inv.investigation_id} — {inv.title}
              </option>
            ))}
          </select>
          <ChevronDown className="w-4 h-4 text-[#667085] absolute right-2.5 top-2 pointer-events-none" />
        </div>

        <button
          onClick={onOpenNewCaseModal}
          className="hidden md:inline-flex items-center space-x-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 shadow-sm transition-all"
        >
          <span>+ New Case Wizard</span>
        </button>
      </div>

      {/* Right Telemetry & Badges */}
      <div className="flex items-center space-x-4">
        {/* Ledger Integrity Indicator */}
        <div className="hidden lg:flex items-center space-x-2 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
          <span className="text-xs font-semibold text-emerald-800">
            {tamperStatus}
          </span>
        </div>

        {/* AI Engine Status */}
        <div className="flex items-center space-x-1.5 px-2.5 py-1 rounded-full bg-purple-50 border border-purple-200 text-purple-700 text-xs font-medium">
          <Sparkles className="w-3.5 h-3.5 text-purple-600" />
          <span>Swarm Active</span>
        </div>

        {/* Notifications Icon */}
        <div className="relative p-2 text-[#667085] hover:text-[#172033] hover:bg-[#F1F5F9] rounded-lg cursor-pointer transition-colors">
          <Bell className="w-4 h-4" />
          <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-amber-500"></span>
        </div>
      </div>
    </header>
  );
};
