import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  Check,
  Copy,
  Download,
  Loader2,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { exportTextAsPdf } from '../../lib/pdf-export';
import type { GeneratedAnswerItem, QuotaStatus } from '../../types';
import { MarkdownRenderer } from '../MarkdownRenderer';

interface AnswerGeneratorViewProps {
  onQuotaChange: (quota: QuotaStatus) => void;
}

const SUBJECT_PRESETS = [
  'Computer Science',
  'Mathematics',
  'Physics',
  'Chemistry',
  'Biology',
  'Economics',
  'History',
  'Business Studies',
  'English Literature',
];

export const AnswerGeneratorView: React.FC<AnswerGeneratorViewProps> = ({ onQuotaChange }) => {
  const [question, setQuestion] = useState('');
  const [subject, setSubject] = useState('Computer Science');
  const [answerLength, setAnswerLength] = useState<'Short' | 'Medium' | 'Detailed'>('Medium');
  const [language, setLanguage] = useState<'English' | 'Hindi' | 'Gujarati'>('English');

  const [generating, setGenerating] = useState(false);
  const [loadingList, setLoadingList] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<number | null>(null);

  const [answers, setAnswers] = useState<GeneratedAnswerItem[]>([]);
  const [activeAnswer, setActiveAnswer] = useState<GeneratedAnswerItem | null>(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const res = await apiFetch<{ answers: GeneratedAnswerItem[] }>('/api/ai/answers');
        if (active) {
          setAnswers(res.answers);
          if (res.answers.length > 0) setActiveAnswer(res.answers[0]);
        }
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Failed to load saved answers');
      } finally {
        if (active) setLoadingList(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, []);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!question.trim()) return;
    setError(null);
    setGenerating(true);

    try {
      const res = await apiFetch<{ answer: GeneratedAnswerItem; quota: QuotaStatus }>(
        '/api/ai/answer',
        {
          method: 'POST',
          body: JSON.stringify({ question, subject, answerLength, language }),
        },
      );
      setAnswers((prev) => [res.answer, ...prev]);
      setActiveAnswer(res.answer);
      onQuotaChange(res.quota);
      setQuestion('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate answer.');
    } finally {
      setGenerating(false);
    }
  };

  const handleCopy = async (item: GeneratedAnswerItem) => {
    await navigator.clipboard.writeText(item.answerMarkdown);
    setCopiedId(item.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleDownloadPdf = (item: GeneratedAnswerItem) => {
    exportTextAsPdf({
      title: item.question,
      subtitle: `${item.subject} · ${item.answerLength} Answer · ${item.language}`,
      sections: [{ body: item.answerMarkdown }],
      fileName: `answer_${item.subject}_${item.id}`,
    });
  };

  const handleDelete = async (id: number) => {
    try {
      await apiFetch(`/api/ai/answers/${id}`, { method: 'DELETE' });
      const next = answers.filter((a) => a.id !== id);
      setAnswers(next);
      if (activeAnswer?.id === id) {
        setActiveAnswer(next[0] ?? null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete answer');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">AI Answer Generator</h1>
        <p className="text-sm text-slate-600 mt-1">
          Generate structured, student-friendly assignment answers with headings, bullet points, and
          examples in English, Hindi, or Gujarati.
        </p>
      </div>

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Input Form + Output */}
        <div className="lg:col-span-8 space-y-6">
          <form
            onSubmit={handleGenerate}
            className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4"
          >
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Assignment Question or Topic
              </label>
              <textarea
                rows={4}
                required
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="e.g. Explain how TCP congestion control works using slow start and congestion avoidance with an example."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>

            <div className="grid sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Subject</label>
                <select
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                >
                  {SUBJECT_PRESETS.map((sub) => (
                    <option key={sub} value={sub}>
                      {sub}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Answer Length
                </label>
                <div className="grid grid-cols-3 p-1 bg-slate-100 rounded-xl gap-1">
                  {(['Short', 'Medium', 'Detailed'] as const).map((len) => (
                    <button
                      key={len}
                      type="button"
                      onClick={() => setAnswerLength(len)}
                      className={`py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                        answerLength === len
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {len}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Language
                </label>
                <div className="grid grid-cols-3 p-1 bg-slate-100 rounded-xl gap-1">
                  {(['English', 'Hindi', 'Gujarati'] as const).map((lang) => (
                    <button
                      key={lang}
                      type="button"
                      onClick={() => setLanguage(lang)}
                      className={`py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                        language === lang
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {lang}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
                {error}
              </div>
            )}

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={generating || !question.trim()}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 hover:from-blue-700 hover:to-violet-700 text-white text-sm font-semibold shadow-sm cursor-pointer disabled:opacity-60"
              >
                {generating ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Generating Answer...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    Generate Answer
                  </>
                )}
              </button>
            </div>
          </form>

          {/* Active Answer Display */}
          {activeAnswer ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-4 border-b border-slate-100">
                <div>
                  <p className="text-xs text-slate-500">
                    {activeAnswer.subject} · {activeAnswer.answerLength} · {activeAnswer.language}
                  </p>
                  <h2 className="text-lg font-bold text-slate-900 mt-1">
                    {activeAnswer.question}
                  </h2>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleCopy(activeAnswer)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    {copiedId === activeAnswer.id ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        Copy
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDownloadPdf(activeAnswer)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download PDF
                  </button>
                </div>
              </div>

              <MarkdownRenderer content={activeAnswer.answerMarkdown} />
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-2">
              <BookOpen className="w-8 h-8 text-slate-300 mx-auto" />
              <p className="text-sm font-medium text-slate-700">
                Your generated answer will appear here
              </p>
              <p className="text-xs text-slate-500">
                Enter any academic question above and choose your preferred length and language.
              </p>
            </div>
          )}
        </div>

        {/* Saved Answers Sidebar */}
        <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
          <h3 className="text-sm font-bold text-slate-900">Saved Answers</h3>
          {loadingList ? (
            <div className="py-6 flex justify-center">
              <Loader2 className="w-5 h-5 animate-spin text-slate-400" />
            </div>
          ) : answers.length === 0 ? (
            <p className="text-xs text-slate-500 py-4">No saved answers yet.</p>
          ) : (
            <ul className="space-y-2 max-h-[540px] overflow-y-auto pr-1">
              {answers.map((item) => (
                <li
                  key={item.id}
                  className={`rounded-xl border p-3 transition-colors ${
                    activeAnswer?.id === item.id
                      ? 'border-blue-500 bg-blue-50/50'
                      : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setActiveAnswer(item)}
                      className="text-left flex-1 min-w-0 cursor-pointer"
                    >
                      <p className="text-xs font-semibold text-slate-900 line-clamp-2">
                        {item.question}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-1">
                        {item.subject} · {item.language}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(item.id)}
                      className="p-1 text-slate-400 hover:text-red-600 cursor-pointer shrink-0"
                      aria-label="Delete answer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
};
