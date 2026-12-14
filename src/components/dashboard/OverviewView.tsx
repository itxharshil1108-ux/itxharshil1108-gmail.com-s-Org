import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CalendarClock,
  CheckSquare,
  FileText,
  HelpCircle,
  Loader2,
  MessageSquare,
  NotebookPen,
  Sparkles,
} from 'lucide-react';
import { apiFetch } from '../../lib/api';
import type { DashboardResponse, DashboardTab, QuotaStatus, UserInfo } from '../../types';

interface OverviewViewProps {
  user: UserInfo;
  quota: QuotaStatus;
  onNavigate: (tab: DashboardTab) => void;
  onQuotaChange: (quota: QuotaStatus) => void;
}

const DEMO_SAMPLE_ITEMS = [
  {
    tool: 'AI Answer Generator',
    detail: 'Sample: Explain TCP 3-Way Handshake (Computer Networks · Medium · English)',
    time: 'Demo Preview',
  },
  {
    tool: 'PDF Summarizer',
    detail: 'Sample: Cell_Biology_Chapter_3.pdf (14 pages · 5 chapter summaries)',
    time: 'Demo Preview',
  },
  {
    tool: 'MCQ Generator',
    detail: 'Sample: Calculus Derivatives Quiz (10 Medium MCQs · Score 8/10)',
    time: 'Demo Preview',
  },
];

export const OverviewView: React.FC<OverviewViewProps> = ({
  user,
  quota,
  onNavigate,
  onQuotaChange,
}) => {
  const [data, setData] = useState<DashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showDemoPreview, setShowDemoPreview] = useState(false);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await apiFetch<DashboardResponse>('/api/dashboard');
        if (active) {
          setData(res);
          onQuotaChange(res.quota);
        }
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Failed to load dashboard');
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [onQuotaChange]);

  const tools: Array<{
    tab: DashboardTab;
    title: string;
    subtitle: string;
    icon: React.ComponentType<{ className?: string }>;
    iconColor: string;
    hoverClass: string;
  }> = [
    {
      tab: 'answers',
      title: 'AI Answer Generator',
      subtitle: 'Structured answers in English, Hindi, or Gujarati',
      icon: BookOpen,
      iconColor: 'bg-blue-600 text-white shadow-sm shadow-blue-600/25',
      hoverClass: 'hover:border-blue-400 hover:shadow-md',
    },
    {
      tab: 'pdf',
      title: 'PDF Summarizer',
      subtitle: 'Extract chapter notes and key exam questions',
      icon: FileText,
      iconColor: 'bg-violet-600 text-white shadow-sm shadow-violet-600/25',
      hoverClass: 'hover:border-violet-400 hover:shadow-md',
    },
    {
      tab: 'mcq',
      title: 'MCQ Generator',
      subtitle: 'Practice interactive quizzes with instant grading',
      icon: HelpCircle,
      iconColor: 'bg-teal-600 text-white shadow-sm shadow-teal-600/25',
      hoverClass: 'hover:border-teal-400 hover:shadow-md',
    },
    {
      tab: 'notes',
      title: 'Smart Notes Maker',
      subtitle: 'Short notes, formulas, definitions & exam sheets',
      icon: NotebookPen,
      iconColor: 'bg-amber-500 text-white shadow-sm shadow-amber-500/25',
      hoverClass: 'hover:border-amber-400 hover:shadow-md',
    },
    {
      tab: 'assignments',
      title: 'Assignment Manager',
      subtitle: 'Track pending work and submission deadlines',
      icon: CheckSquare,
      iconColor: 'bg-rose-600 text-white shadow-sm shadow-rose-600/25',
      hoverClass: 'hover:border-rose-400 hover:shadow-md',
    },
    {
      tab: 'assistant',
      title: 'AI Study Assistant',
      subtitle: 'Step-by-step concept tutoring at your pace',
      icon: MessageSquare,
      iconColor: 'bg-sky-600 text-white shadow-sm shadow-sky-600/25',
      hoverClass: 'hover:border-sky-400 hover:shadow-md',
    },
  ];

  const stats = data?.stats;
  const isAccountEmpty =
    stats &&
    stats.totalAssignments === 0 &&
    stats.answersGenerated === 0 &&
    stats.pdfsSummarized === 0 &&
    stats.mcqsGenerated === 0 &&
    stats.notesSaved === 0;

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600 text-white p-6 sm:p-7 shadow-lg shadow-indigo-600/15 flex flex-col md:flex-row md:items-center justify-between gap-5">
        <div>
          <p className="text-xs font-semibold text-sky-200">Student Workspace</p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white mt-1">
            Welcome back, {user.fullName}
          </h1>
          <p className="text-sm text-indigo-100 mt-1.5">
            {quota.planName} ·{' '}
            <span className="font-mono tabular-nums font-semibold text-white">
              {quota.remaining} / {quota.quotaLimit}
            </span>{' '}
            AI credits remaining ({quota.quotaPeriod === 'daily' ? 'resets daily' : 'monthly cycle'})
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {isAccountEmpty && (
            <button
              type="button"
              onClick={() => setShowDemoPreview((p) => !p)}
              className="px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-xs font-semibold text-white cursor-pointer whitespace-nowrap transition-colors"
            >
              {showDemoPreview ? 'Hide Sample Demo' : 'Preview Sample Demo'}
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigate('answers')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white text-indigo-700 hover:bg-indigo-50 text-sm font-bold shadow-sm cursor-pointer whitespace-nowrap transition-colors"
          >
            <Sparkles className="w-4 h-4" />
            New AI Answer
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* 4 Key Stat Cards */}
      {loading ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-28 rounded-2xl bg-white border border-slate-200 p-5 animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-2xl border border-blue-100 p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-blue-700">Total Assignments</p>
              <CheckSquare className="w-4 h-4 text-blue-600" />
            </div>
            <p className="text-3xl font-bold font-mono tabular-nums text-slate-900 mt-2">
              {showDemoPreview && isAccountEmpty ? '6' : stats?.totalAssignments ?? 0}
            </p>
            <p className="text-xs text-slate-500 mt-1.5">
              {showDemoPreview && isAccountEmpty
                ? 'Demo preview · 2 due this week'
                : `${stats?.completedAssignments ?? 0} completed · ${stats?.pendingAssignments ?? 0} active`}
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-violet-100 p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-violet-700">PDFs Summarized</p>
              <FileText className="w-4 h-4 text-violet-600" />
            </div>
            <p className="text-3xl font-bold font-mono tabular-nums text-slate-900 mt-2">
              {showDemoPreview && isAccountEmpty ? '4' : stats?.pdfsSummarized ?? 0}
            </p>
            <p className="text-xs text-slate-500 mt-1.5">
              {showDemoPreview && isAccountEmpty
                ? 'Demo preview · Chapter notes ready'
                : 'Extracted notes & exam questions'}
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-teal-100 p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-teal-700">MCQs Generated</p>
              <HelpCircle className="w-4 h-4 text-teal-600" />
            </div>
            <p className="text-3xl font-bold font-mono tabular-nums text-slate-900 mt-2">
              {showDemoPreview && isAccountEmpty ? '3' : stats?.mcqsGenerated ?? 0}
            </p>
            <p className="text-xs text-slate-500 mt-1.5">
              {showDemoPreview && isAccountEmpty
                ? 'Demo preview · Practice quizzes'
                : 'Interactive practice sets saved'}
            </p>
          </div>

          <div className="bg-gradient-to-br from-indigo-50 to-sky-50 rounded-2xl border border-indigo-200 p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-indigo-700">Remaining AI Credits</p>
              <Sparkles className="w-4 h-4 text-indigo-600" />
            </div>
            <p className="text-3xl font-bold font-mono tabular-nums text-indigo-950 mt-2">
              {quota.remaining}
              <span className="text-base font-normal text-indigo-500"> / {quota.quotaLimit}</span>
            </p>
            <p className="text-xs text-indigo-700 mt-1.5">
              {quota.planName} ·{' '}
              <button
                type="button"
                onClick={() => onNavigate('subscription')}
                className="text-indigo-900 hover:underline font-semibold cursor-pointer"
              >
                Manage plan
              </button>
            </p>
          </div>
        </div>
      )}

      {/* Deadline Reminders Banner (real user assignments) */}
      {data && data.upcomingDeadlines.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
            <div>
              <h2 className="text-sm font-bold text-amber-950">
                Upcoming Assignment Deadlines ({data.upcomingDeadlines.length})
              </h2>
              <p className="text-xs text-amber-900 mt-1">
                Next due: <strong>{data.upcomingDeadlines[0].title}</strong> (
                {data.upcomingDeadlines[0].subject}) on{' '}
                <span className="font-mono">{data.upcomingDeadlines[0].deadline}</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('assignments')}
            className="px-4 py-2 rounded-xl bg-amber-900 text-white text-xs font-semibold hover:bg-amber-950 cursor-pointer whitespace-nowrap shrink-0"
          >
            Review Deadlines
          </button>
        </div>
      )}

      {/* Quick Access to All 6 Tools */}
      <div>
        <h2 className="text-base font-bold text-slate-900 mb-3">Quick Access to AI Tools</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {tools.map((tool) => {
            const Icon = tool.icon;
            return (
              <button
                key={tool.tab}
                type="button"
                onClick={() => onNavigate(tool.tab)}
                className={`group text-left bg-white rounded-2xl border border-slate-200 p-5 transition-all cursor-pointer flex items-start justify-between gap-4 ${tool.hoverClass}`}
              >
                <div className="flex items-start gap-3.5">
                  <span
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105 ${tool.iconColor}`}
                  >
                    <Icon className="w-5 h-5" />
                  </span>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">{tool.title}</h3>
                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">{tool.subtitle}</p>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-indigo-600 shrink-0 mt-1 transition-colors" />
              </button>
            );
          })}
        </div>
      </div>

      {/* Recent Activity */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6">
        <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-base font-bold text-slate-900">Recent AI Activity</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {showDemoPreview && isAccountEmpty
                ? 'Showing clearly labeled sample demo activity (your real account currently has 0 items)'
                : 'Your latest saved study sessions across StudyMate AI'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('history')}
            className="text-xs font-semibold text-blue-600 hover:text-blue-700 cursor-pointer whitespace-nowrap"
          >
            View full history
          </button>
        </div>

        {loading ? (
          <div className="py-8 flex items-center justify-center text-slate-500 text-sm gap-2">
            <Loader2 className="w-4 h-4 animate-spin" /> Loading activity...
          </div>
        ) : data && data.recentActivity.length > 0 ? (
          <ul className="divide-y divide-slate-100">
            {data.recentActivity.map((item) => (
              <li key={item.id} className="py-3.5 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900 truncate">{item.summary}</p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {item.toolType.replace('_', ' ')} ·{' '}
                    <span className="font-mono">
                      {new Date(item.createdAt).toLocaleDateString()}
                    </span>
                  </p>
                </div>
                <span className="text-xs font-mono tabular-nums text-slate-500 shrink-0">
                  -{item.creditsUsed} credit
                </span>
              </li>
            ))}
          </ul>
        ) : showDemoPreview ? (
          <div className="mt-4 space-y-3">
            <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 text-xs text-blue-900">
              <strong>Demo Mode Active:</strong> These rows are illustrative examples only. Use any
              tool above to generate real AI results saved to your database.
            </div>
            <ul className="divide-y divide-slate-100">
              {DEMO_SAMPLE_ITEMS.map((item, i) => (
                <li key={i} className="py-3 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-800 truncate">{item.detail}</p>
                    <p className="text-xs text-slate-500 mt-0.5">{item.tool}</p>
                  </div>
                  <span className="text-xs font-mono text-slate-400 shrink-0">{item.time}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <div className="py-10 text-center space-y-3">
            <CalendarClock className="w-8 h-8 text-slate-300 mx-auto" />
            <p className="text-sm text-slate-600">
              No AI activity recorded yet. Generate your first answer, PDF summary, or MCQ quiz to
              see your real study history here.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
