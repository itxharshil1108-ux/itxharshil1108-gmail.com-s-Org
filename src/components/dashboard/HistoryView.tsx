import React, { useEffect, useState } from 'react';
import { History, Loader2, Search } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import type {
  AiUsageItem,
  DashboardTab,
  GeneratedAnswerItem,
  GeneratedNoteItem,
  McqQuizItem,
  PdfSummaryItem,
} from '../../types';

interface HistoryViewProps {
  onNavigate: (tab: DashboardTab) => void;
}

interface HistoryPayload {
  usage: AiUsageItem[];
  answers: GeneratedAnswerItem[];
  pdfs: PdfSummaryItem[];
  mcqs: McqQuizItem[];
  notes: GeneratedNoteItem[];
}

export const HistoryView: React.FC<HistoryViewProps> = ({ onNavigate }) => {
  const [data, setData] = useState<HistoryPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'answers' | 'pdfs' | 'mcqs' | 'notes'>('all');

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const res = await apiFetch<HistoryPayload>('/api/history');
        if (active) setData(res);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Failed to load history');
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, []);

  const query = search.trim().toLowerCase();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">My History</h1>
        <p className="text-sm text-slate-600 mt-1">
          Search and revisit your saved answers, PDF summaries, MCQ quizzes, and notebooks.
        </p>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-wrap gap-1 p-1 bg-slate-200/70 rounded-xl">
          {(
            [
              ['all', 'All Activity'],
              ['answers', 'Answers'],
              ['pdfs', 'PDF Summaries'],
              ['mcqs', 'MCQs'],
              ['notes', 'Notes'],
            ] as const
          ).map(([val, label]) => (
            <button
              key={val}
              type="button"
              onClick={() => setFilter(val)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                filter === val
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search saved items..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
          />
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="py-12 flex justify-center">
          <Loader2 className="w-6 h-6 animate-spin text-slate-400" />
        </div>
      ) : !data ? null : (
        <div className="space-y-6">
          {(filter === 'all' || filter === 'answers') && data.answers.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900">Generated Answers</h2>
                <button
                  type="button"
                  onClick={() => onNavigate('answers')}
                  className="text-xs font-semibold text-blue-600 hover:underline cursor-pointer"
                >
                  Open Answer Generator
                </button>
              </div>
              <ul className="divide-y divide-slate-100">
                {data.answers
                  .filter(
                    (a) =>
                      !query ||
                      a.question.toLowerCase().includes(query) ||
                      a.subject.toLowerCase().includes(query),
                  )
                  .map((a) => (
                    <li key={a.id} className="py-3 flex items-center justify-between gap-4">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900 truncate">{a.question}</p>
                        <p className="text-xs text-slate-500">
                          {a.subject} · {a.answerLength} · {a.language}
                        </p>
                      </div>
                      <span className="text-xs font-mono text-slate-400 shrink-0">
                        {new Date(a.createdAt).toLocaleDateString()}
                      </span>
                    </li>
                  ))}
              </ul>
            </div>
          )}

          {(filter === 'all' || filter === 'pdfs') && data.pdfs.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900">PDF Summaries</h2>
                <button
                  type="button"
                  onClick={() => onNavigate('pdf')}
                  className="text-xs font-semibold text-blue-600 hover:underline cursor-pointer"
                >
                  Open PDF Summarizer
                </button>
              </div>
              <ul className="divide-y divide-slate-100">
                {data.pdfs
                  .filter((p) => !query || p.fileName.toLowerCase().includes(query))
                  .map((p) => (
                    <li key={p.id} className="py-3 flex items-center justify-between gap-4">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900 truncate">{p.fileName}</p>
                        <p className="text-xs text-slate-500">
                          {p.pageCount} pages · {p.chapterNotes.length} chapter notes
                        </p>
                      </div>
                      <span className="text-xs font-mono text-slate-400 shrink-0">
                        {new Date(p.createdAt).toLocaleDateString()}
                      </span>
                    </li>
                  ))}
              </ul>
            </div>
          )}

          {(filter === 'all' || filter === 'mcqs') && data.mcqs.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900">MCQ Quizzes</h2>
                <button
                  type="button"
                  onClick={() => onNavigate('mcq')}
                  className="text-xs font-semibold text-blue-600 hover:underline cursor-pointer"
                >
                  Open MCQ Generator
                </button>
              </div>
              <ul className="divide-y divide-slate-100">
                {data.mcqs
                  .filter(
                    (q) =>
                      !query ||
                      q.topic.toLowerCase().includes(query) ||
                      q.subject.toLowerCase().includes(query),
                  )
                  .map((q) => (
                    <li key={q.id} className="py-3 flex items-center justify-between gap-4">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900 truncate">{q.topic}</p>
                        <p className="text-xs text-slate-500">
                          {q.subject} · {q.difficulty} · {q.questionCount} questions
                          {q.lastScore !== null ? ` · Last Score: ${q.lastScore}/${q.questionCount}` : ''}
                        </p>
                      </div>
                      <span className="text-xs font-mono text-slate-400 shrink-0">
                        {new Date(q.createdAt).toLocaleDateString()}
                      </span>
                    </li>
                  ))}
              </ul>
            </div>
          )}

          {(filter === 'all' || filter === 'notes') && data.notes.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900">Smart Notes</h2>
                <button
                  type="button"
                  onClick={() => onNavigate('notes')}
                  className="text-xs font-semibold text-blue-600 hover:underline cursor-pointer"
                >
                  Open Notes Maker
                </button>
              </div>
              <ul className="divide-y divide-slate-100">
                {data.notes
                  .filter(
                    (n) =>
                      !query ||
                      n.topic.toLowerCase().includes(query) ||
                      n.subject.toLowerCase().includes(query),
                  )
                  .map((n) => (
                    <li key={n.id} className="py-3 flex items-center justify-between gap-4">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900 truncate">{n.topic}</p>
                        <p className="text-xs text-slate-500">{n.subject}</p>
                      </div>
                      <span className="text-xs font-mono text-slate-400 shrink-0">
                        {new Date(n.updatedAt).toLocaleDateString()}
                      </span>
                    </li>
                  ))}
              </ul>
            </div>
          )}

          {data.usage.length === 0 && (
            <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-2">
              <History className="w-8 h-8 text-slate-300 mx-auto" />
              <p className="text-sm font-medium text-slate-700">No saved history yet</p>
              <p className="text-xs text-slate-500">
                Your generated answers, PDFs, MCQs, and notes will appear here automatically.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
