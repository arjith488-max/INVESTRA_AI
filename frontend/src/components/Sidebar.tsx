import React from 'react';
import {
  ShieldAlert, LayoutDashboard, FolderGit2, HardDrive,
  Cpu, GitFork, AlertTriangle, CheckSquare, FileText,
  History, Settings, LogOut, ChevronLeft, ChevronRight
} from 'lucide-react';
import { User } from '../types';

export type NavTab =
  | 'dashboard'
  | 'investigations'
  | 'evidence'
  | 'agents'
  | 'graph'
  | 'risk'
  | 'approvals'
  | 'reports'
  | 'audit'
  | 'settings';

interface SidebarProps {
  currentTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  currentUser: User | null;
  onLogout: () => void;
  collapsed: boolean;
  onToggleCollapsed: () => void;
  pendingApprovalsCount?: number;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentTab,
  onSelectTab,
  currentUser,
  onLogout,
  collapsed,
  onToggleCollapsed,
  pendingApprovalsCount = 0,
}) => {
  const navItems = [
    { id: 'dashboard' as NavTab, label: 'Main Dashboard', icon: LayoutDashboard },
    { id: 'investigations' as NavTab, label: 'Investigation Cases', icon: FolderGit2 },
    { id: 'evidence' as NavTab, label: 'Evidence Vault', icon: HardDrive },
    { id: 'agents' as NavTab, label: 'Agent Command Center', icon: Cpu, badge: '6 Swarm' },
    { id: 'graph' as NavTab, label: 'Relationship Graph', icon: GitFork },
    { id: 'risk' as NavTab, label: 'Risk Analysis', icon: AlertTriangle },
    { id: 'approvals' as NavTab, label: 'Human Approvals', icon: CheckSquare, count: pendingApprovalsCount },
    { id: 'reports' as NavTab, label: 'Intelligence Reports', icon: FileText },
    { id: 'audit' as NavTab, label: 'Audit Ledger', icon: History },
    { id: 'settings' as NavTab, label: 'Settings & Admin', icon: Settings },
  ];

  return (
    <aside
      className={`relative flex flex-col bg-white border-r border-[#E4E7EC] transition-all duration-200 z-30 select-none ${
        collapsed ? 'w-20' : 'w-64'
      }`}
      style={{ height: '100vh' }}
    >
      {/* Brand Header */}
      <div className="flex items-center justify-between px-4 py-4 border-b border-[#E4E7EC] h-16">
        <div className="flex items-center space-x-3 overflow-hidden">
          <div className="w-9 h-9 rounded-lg bg-blue-600 flex items-center justify-center text-white shadow-sm flex-shrink-0">
            <ShieldAlert className="w-5 h-5" />
          </div>
          {!collapsed && (
            <div className="truncate">
              <h1 className="text-base font-bold text-[#172033] tracking-tight leading-none">
                INVESTRA <span className="text-blue-600 font-extrabold">AI</span>
              </h1>
              <p className="text-[10px] text-[#667085] font-medium tracking-wider uppercase mt-1">
                CYBER DAWN • PANIMALAR
              </p>
            </div>
          )}
        </div>
        <button
          onClick={onToggleCollapsed}
          className="p-1 rounded-md text-[#667085] hover:text-[#172033] hover:bg-[#F1F5F9] transition-colors"
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
        </button>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = currentTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onSelectTab(item.id)}
              className={`w-full flex items-center px-3 py-2.5 rounded-lg text-sm font-medium transition-all group ${
                isActive
                  ? 'bg-blue-50 text-blue-700 font-semibold'
                  : 'text-[#475467] hover:bg-[#F1F5F9] hover:text-[#172033]'
              }`}
              title={collapsed ? item.label : undefined}
            >
              <Icon
                className={`w-5 h-5 flex-shrink-0 transition-colors ${
                  isActive ? 'text-blue-600' : 'text-[#667085] group-hover:text-[#172033]'
                } ${collapsed ? 'mx-auto' : 'mr-3'}`}
              />
              {!collapsed && (
                <div className="flex-1 flex items-center justify-between text-left truncate">
                  <span className="truncate">{item.label}</span>
                  {item.count ? (
                    <span className="ml-2 px-1.5 py-0.5 text-xs font-bold rounded-full bg-amber-100 text-amber-800">
                      {item.count}
                    </span>
                  ) : item.badge ? (
                    <span className="ml-2 px-1.5 py-0.5 text-[10px] font-semibold rounded bg-purple-50 text-purple-700">
                      {item.badge}
                    </span>
                  ) : null}
                </div>
              )}
            </button>
          );
        })}
      </nav>

      {/* User Footer */}
      <div className="p-3 border-t border-[#E4E7EC] bg-[#F8FAFC]">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3 overflow-hidden">
            <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-800 font-bold text-xs flex items-center justify-center flex-shrink-0">
              {currentUser?.full_name ? currentUser.full_name[0].toUpperCase() : 'U'}
            </div>
            {!collapsed && (
              <div className="truncate">
                <p className="text-xs font-semibold text-[#172033] truncate">
                  {currentUser?.full_name || 'Investigator'}
                </p>
                <p className="text-[11px] text-[#667085] capitalize truncate">
                  {currentUser?.role || 'Guest'}
                </p>
              </div>
            )}
          </div>
          <button
            onClick={onLogout}
            className="p-1.5 text-[#667085] hover:text-red-600 hover:bg-red-50 rounded-md transition-colors"
            title="Sign out"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </aside>
  );
};
