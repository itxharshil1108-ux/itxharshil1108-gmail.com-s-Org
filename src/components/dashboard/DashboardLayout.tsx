import React, { useState } from 'react';
import {
  BookOpen,
  CheckSquare,
  CreditCard,
  FileText,
  GraduationCap,
  HelpCircle,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  NotebookPen,
  Settings,
  X,
} from 'lucide-react';
import type { DashboardTab, QuotaStatus, UserInfo } from '../../types';
import { AnswerGeneratorView } from './AnswerGeneratorView';
import { AssignmentManagerView } from './AssignmentManagerView';
import { HistoryView } from './HistoryView';
import { McqGeneratorView } from './McqGeneratorView';
import { NotesMakerView } from './NotesMakerView';
import { OverviewView } from './OverviewView';
import { PdfSummarizerView } from './PdfSummarizerView';
import { SettingsView } from './SettingsView';
import { StudyAssistantView } from './StudyAssistantView';
import { SubscriptionView } from './SubscriptionView';

interface DashboardLayoutProps {
  user: UserInfo;
  quota: QuotaStatus;
  onQuotaChange: (quota: QuotaStatus) => void;
  onUserUpdated: (user: UserInfo) => void;
  onLogout: () => void;
  onBackToHome: () => void;
}

const NAV_ITEMS: Array<{
  id: DashboardTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'overview', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'answers', label: 'AI Answer Generator', icon: BookOpen },
  { id: 'pdf', label: 'PDF Summarizer', icon: FileText },
  { id: 'mcq', label: 'MCQ Generator', icon: HelpCircle },
  { id: 'notes', label: 'Notes Maker', icon: NotebookPen },
  { id: 'assignments', label: 'Assignment Manager', icon: CheckSquare },
  { id: 'assistant', label: 'AI Study Assistant', icon: MessageSquare },
  { id: 'history', label: 'My History', icon: History },
  { id: 'subscription', label: 'Subscription', icon: CreditCard },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export const DashboardLayout: React.FC<DashboardLayoutProps> = ({
  user,
  quota,
  onQuotaChange,
  onUserUpdated,
  onLogout,
  onBackToHome,
}) => {
  const [activeTab, setActiveTab] = useState<DashboardTab>('overview');
  const [mobileOpen, setMobileOpen] = useState(false);

  const activeLabel = NAV_ITEMS.find((n) => n.id === activeTab)?.label || 'Dashboard';

  const handleSelectTab = (tab: DashboardTab) => {
    setActiveTab(tab);
    setMobileOpen(false);
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-slate-950 text-slate-200 border-r border-slate-800">
      <div className="h-16 px-5 border-b border-slate-800/80 flex items-center justify-between shrink-0">
        <button
          type="button"
          onClick={onBackToHome}
          className="flex items-center gap-2.5 text-base font-bold text-white cursor-pointer whitespace-nowrap"
        >
          <span className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-500 via-indigo-500 to-violet-600 text-white flex items-center justify-center shadow-md shadow-blue-600/25">
            <GraduationCap className="w-4 h-4" />
          </span>
          <span>StudyMate AI</span>
        </button>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:bg-slate-800 cursor-pointer"
          aria-label="Close sidebar"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto p-3 space-y-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelectTab(item.id)}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all cursor-pointer whitespace-nowrap ${
                isActive
                  ? 'bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600 text-white shadow-md shadow-indigo-600/25'
                  : 'text-slate-300 hover:text-white hover:bg-white/[0.07]'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="p-3 border-t border-slate-800/80 space-y-2 shrink-0">
        <div className="px-3 py-2.5 rounded-xl bg-white/[0.06] border border-white/10">
          <p className="text-xs font-semibold text-white truncate">{user.fullName}</p>
          <p className="text-[11px] text-slate-400 truncate">{user.email}</p>
          <p className="text-[11px] font-mono tabular-nums text-sky-400 mt-1">
            {quota.remaining}/{quota.quotaLimit} credits · {quota.planName}
          </p>
        </div>

        <button
          type="button"
          onClick={onLogout}
          className="w-full flex items-center gap-3 px-3.5 py-2 rounded-xl text-sm font-medium text-rose-400 hover:bg-rose-500/10 hover:text-rose-300 transition-colors cursor-pointer"
        >
          <LogOut className="w-4 h-4 shrink-0" />
          <span>Logout</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F4F7FB] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative w-72 max-w-[85vw] h-full z-10">{sidebarContent}</div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur-md border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer"
              aria-label="Open navigation menu"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-2 text-sm text-slate-500 truncate">
              <span className="hidden sm:inline">Workspace</span>
              <span className="hidden sm:inline" aria-hidden="true">
                /
              </span>
              <span className="font-semibold text-slate-900 truncate">{activeLabel}</span>
            </div>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <button
              type="button"
              onClick={() => handleSelectTab('subscription')}
              className="text-xs font-mono tabular-nums text-indigo-700 hover:text-indigo-900 cursor-pointer whitespace-nowrap font-medium"
            >
              Credits: <strong>{quota.remaining}</strong>/{quota.quotaLimit}
            </button>
            <button
              type="button"
              onClick={() => handleSelectTab('settings')}
              className="w-8 h-8 rounded-full bg-slate-900 text-white text-xs font-bold flex items-center justify-center cursor-pointer overflow-hidden shrink-0"
              title="Account Settings"
            >
              {user.avatarUrl ? (
                <img
                  src={user.avatarUrl}
                  alt={user.fullName}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                user.fullName.slice(0, 1).toUpperCase()
              )}
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {activeTab === 'overview' && (
            <OverviewView
              user={user}
              quota={quota}
              onNavigate={handleSelectTab}
              onQuotaChange={onQuotaChange}
            />
          )}
          {activeTab === 'answers' && <AnswerGeneratorView onQuotaChange={onQuotaChange} />}
          {activeTab === 'pdf' && (
            <PdfSummarizerView quota={quota} onQuotaChange={onQuotaChange} />
          )}
          {activeTab === 'mcq' && (
            <McqGeneratorView quota={quota} onQuotaChange={onQuotaChange} />
          )}
          {activeTab === 'notes' && <NotesMakerView onQuotaChange={onQuotaChange} />}
          {activeTab === 'assignments' && <AssignmentManagerView />}
          {activeTab === 'assistant' && <StudyAssistantView onQuotaChange={onQuotaChange} />}
          {activeTab === 'history' && <HistoryView onNavigate={handleSelectTab} />}
          {activeTab === 'subscription' && (
            <SubscriptionView user={user} quota={quota} onQuotaChange={onQuotaChange} />
          )}
          {activeTab === 'settings' && <SettingsView onUserUpdated={onUserUpdated} />}
        </main>
      </div>
    </div>
  );
};
