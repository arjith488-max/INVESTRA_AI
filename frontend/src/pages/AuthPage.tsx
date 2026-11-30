import React, { useState } from 'react';
import { ShieldAlert, ArrowRight, Lock, Mail, UserCheck, Shield } from 'lucide-react';
import { api, setAuthToken } from '../services/api';
import { User } from '../types';

interface AuthPageProps {
  onLoginSuccess: (user: User) => void;
}

export const AuthPage: React.FC<AuthPageProps> = ({ onLoginSuccess }) => {
  const [isRegister, setIsRegister] = useState(false);
  const [email, setEmail] = useState('investigator@investra.ai');
  const [password, setPassword] = useState('InvestraCase2026!');
  const [fullName, setFullName] = useState('Lead Forensic Investigator');
  const [role, setRole] = useState<'admin' | 'investigator' | 'reviewer' | 'viewer'>('investigator');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      if (isRegister) {
        const res = await api.register({ email, password, full_name: fullName, role });
        setAuthToken(res.access_token);
        onLoginSuccess(res.user);
      } else {
        const res = await api.login({ email, password });
        setAuthToken(res.access_token);
        onLoginSuccess(res.user);
      }
    } catch (err: any) {
      setError(err.message || 'Authentication failed. Please verify credentials.');
    } finally {
      setLoading(false);
    }
  };

  const handleDemoSelect = (demoEmail: string, demoPwd: string, demoRole: any, demoName: string) => {
    setEmail(demoEmail);
    setPassword(demoPwd);
    setRole(demoRole);
    setFullName(demoName);
    setIsRegister(false);
    setError(null);
  };

  return (
    <div className="min-h-screen bg-[#F7F9FC] flex flex-col justify-center py-12 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-blue-600 text-white shadow-panel mb-4">
          <ShieldAlert className="w-8 h-8" />
        </div>
        <h2 className="text-3xl font-extrabold text-[#172033] tracking-tight">
          INVESTRA <span className="text-blue-600">AI</span>
        </h2>
        <p className="mt-1 text-xs uppercase tracking-widest font-bold text-[#667085]">
          Autonomous Multi-Agent Investigation Platform
        </p>
        <p className="text-xs text-[#667085] mt-1 font-medium">
          TEAM CYBER DAWN • PANIMALAR ENGINEERING COLLEGE, CHENNAI
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white py-8 px-6 shadow-modal border border-[#E4E7EC] rounded-2xl sm:px-10">
          <div className="flex border-b border-[#E4E7EC] mb-6">
            <button
              onClick={() => { setIsRegister(false); setError(null); }}
              className={`flex-1 pb-3 text-sm font-bold text-center border-b-2 transition-colors ${
                !isRegister ? 'border-blue-600 text-blue-600' : 'border-transparent text-[#667085] hover:text-[#172033]'
              }`}
            >
              Sign In
            </button>
            <button
              onClick={() => { setIsRegister(true); setError(null); }}
              className={`flex-1 pb-3 text-sm font-bold text-center border-b-2 transition-colors ${
                isRegister ? 'border-blue-600 text-blue-600' : 'border-transparent text-[#667085] hover:text-[#172033]'
              }`}
            >
              Register Analyst
            </button>
          </div>

          {error && (
            <div className="mb-5 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {isRegister && (
              <>
                <div>
                  <label className="block text-xs font-bold text-[#172033] mb-1">
                    Full Name & Title
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-100"
                    placeholder="e.g. Lead Cyber Forensic Analyst"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#172033] mb-1">
                    Assigned Role
                  </label>
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value as any)}
                    className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-100"
                  >
                    <option value="investigator">Investigator (Active Forensics & Swarm)</option>
                    <option value="reviewer">Reviewer (Human-in-the-Loop Signoff)</option>
                    <option value="admin">Administrator (Full Access & Storage)</option>
                    <option value="viewer">Viewer (Read-Only Compliance)</option>
                  </select>
                </div>
              </>
            )}

            <div>
              <label className="block text-xs font-bold text-[#172033] mb-1">
                Enterprise Email
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#667085] absolute left-3 top-2.5" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 text-sm border border-[#CBD5E1] rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-100"
                  placeholder="name@agency.gov or name@investra.ai"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#172033] mb-1">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#667085] absolute left-3 top-2.5" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 text-sm border border-[#CBD5E1] rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-100"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full mt-2 py-2.5 px-4 rounded-lg bg-blue-600 text-white font-semibold text-sm hover:bg-blue-700 shadow-sm transition-all disabled:opacity-50 flex items-center justify-center space-x-2"
            >
              <span>{loading ? 'Authenticating...' : isRegister ? 'Create Investigator Account' : 'Authenticate & Enter'}</span>
              {!loading && <ArrowRight className="w-4 h-4" />}
            </button>
          </form>

          {/* Seed Demo Account Quick Links */}
          <div className="mt-8 pt-6 border-t border-[#E4E7EC]">
            <p className="text-[11px] font-bold text-[#667085] uppercase tracking-wider text-center mb-3">
              One-Click Enterprise Role Demo Profiles:
            </p>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <button
                type="button"
                onClick={() => handleDemoSelect('investigator@investra.ai', 'InvestraCase2026!', 'investigator', 'Lead Investigator')}
                className="p-2 border border-[#E4E7EC] rounded-lg bg-[#F8FAFC] hover:border-blue-500 text-left transition-all"
              >
                <p className="font-bold text-[#172033]">Investigator</p>
                <p className="text-[10px] text-[#667085] truncate">investigator@investra.ai</p>
              </button>
              <button
                type="button"
                onClick={() => handleDemoSelect('reviewer@investra.ai', 'InvestraReview2026!', 'reviewer', 'Senior Intelligence Reviewer')}
                className="p-2 border border-[#E4E7EC] rounded-lg bg-[#F8FAFC] hover:border-blue-500 text-left transition-all"
              >
                <p className="font-bold text-[#172033]">Reviewer</p>
                <p className="text-[10px] text-[#667085] truncate">reviewer@investra.ai</p>
              </button>
              <button
                type="button"
                onClick={() => handleDemoSelect('admin@investra.ai', 'InvestraAdmin2026!', 'admin', 'Chief Administrator')}
                className="p-2 border border-[#E4E7EC] rounded-lg bg-[#F8FAFC] hover:border-blue-500 text-left transition-all"
              >
                <p className="font-bold text-[#172033]">Admin</p>
                <p className="text-[10px] text-[#667085] truncate">admin@investra.ai</p>
              </button>
              <button
                type="button"
                onClick={() => handleDemoSelect('viewer@investra.ai', 'InvestraView2026!', 'viewer', 'Compliance Auditor')}
                className="p-2 border border-[#E4E7EC] rounded-lg bg-[#F8FAFC] hover:border-blue-500 text-left transition-all"
              >
                <p className="font-bold text-[#172033]">Viewer</p>
                <p className="text-[10px] text-[#667085] truncate">viewer@investra.ai</p>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
