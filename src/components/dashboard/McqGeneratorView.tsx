import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  HelpCircle,
  Loader2,
  RotateCcw,
  Sparkles,
  Trash2,
  XCircle,
} from 'lucide-react';
import { apiFetch } from '../../lib/api';
import type { McqQuizItem, QuotaStatus } from '../../types';

interface McqGeneratorViewProps {
  quota: QuotaStatus;
  onQuotaChange: (quota: QuotaStatus) => void;
}

interface QuizResultState {
  score: number;
  total: number;
  percentage: number;
  breakdown: Array<{
    id: number;
    selected: number;
    correctIndex: number;
    isCorrect: boolean;
    explanation: string;
  }>;
}

export const McqGeneratorView: React.FC<McqGeneratorViewProps> = ({ quota, onQuotaChange }) => {
  const [subject, setSubject] = useState('Physics');
  const [topic, setTopic] = useState('');
  const [count, setCount] = useState(5);
  const [difficulty, setDifficulty] = useState<'Easy' | 'Medium' | 'Hard'>('Medium');

  const [generating, setGenerating] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [loadingList, setLoadingList] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [quizzes, setQuizzes] = useState<McqQuizItem[]>([]);
  const [activeQuiz, setActiveQuiz] = useState<McqQuizItem | null>(null);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<number, number>>({});
  const [quizResult, setQuizResult] = useState<QuizResultState | null>(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const res = await apiFetch<{ quizzes: McqQuizItem[] }>('/api/ai/mcqs');
        if (active) {
          setQuizzes(res.quizzes);
          if (res.quizzes.length > 0) setActiveQuiz(res.quizzes[0]);
        }
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Failed to load MCQ quizzes');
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
    if (!subject.trim() || !topic.trim()) return;
    setError(null);
    setGenerating(true);

    try {
      const res = await apiFetch<{ quiz: McqQuizItem; quota: QuotaStatus }>('/api/ai/mcq', {
        method: 'POST',
        body: JSON.stringify({ subject, topic, count, difficulty }),
      });
      setQuizzes((prev) => [res.quiz, ...prev]);
      setActiveQuiz(res.quiz);
      setSelectedAnswers({});
      setQuizResult(null);
      onQuotaChange(res.quota);
      setTopic('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate MCQ quiz.');
    } finally {
      setGenerating(false);
    }
  };

  const handleSubmitQuiz = async () => {
    if (!activeQuiz) return;
    setError(null);
    setSubmitting(true);

    try {
      const answersArray = activeQuiz.questionsJson.map((_, idx) =>
        typeof selectedAnswers[idx] === 'number' ? selectedAnswers[idx] : -1,
      );
      const res = await apiFetch<QuizResultState & { quiz: McqQuizItem }>(
        `/api/ai/mcq/${activeQuiz.id}/attempt`,
        {
          method: 'POST',
          body: JSON.stringify({ answers: answersArray }),
        },
      );
      setQuizResult({
        score: res.score,
        total: res.total,
        percentage: res.percentage,
        breakdown: res.breakdown,
      });
      if (res.quiz) {
        setQuizzes((prev) => prev.map((q) => (q.id === res.quiz.id ? res.quiz : q)));
        setActiveQuiz(res.quiz);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit quiz.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRetake = () => {
    setSelectedAnswers({});
    setQuizResult(null);
  };

  const handleDelete = async (id: number) => {
    try {
      await apiFetch(`/api/ai/mcqs/${id}`, { method: 'DELETE' });
      const next = quizzes.filter((q) => q.id !== id);
      setQuizzes(next);
      if (activeQuiz?.id === id) {
        setActiveQuiz(next[0] ?? null);
        setSelectedAnswers({});
        setQuizResult(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete quiz');
    }
  };

  const countChoices = [5, 10, 15, 20].filter((n) => n <= quota.maxMcqQuestions);

  useEffect(() => {
    if (count > quota.maxMcqQuestions) {
      setCount(quota.maxMcqQuestions);
    }
  }, [count, quota.maxMcqQuestions]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">MCQ Generator &amp; Interactive Quiz</h1>
        <p className="text-sm text-slate-600 mt-1">
          Create custom multiple-choice practice tests (up to {quota.maxMcqQuestions} questions per
          quiz on {quota.planName}) and test yourself with instant explanations.
        </p>
      </div>

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-6">
          <form
            onSubmit={handleGenerate}
            className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4"
          >
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Subject</label>
                <input
                  type="text"
                  required
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="e.g. Organic Chemistry, Calculus"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Topic</label>
                <input
                  type="text"
                  required
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder="e.g. Newton's Laws of Motion"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Number of Questions (Max {quota.maxMcqQuestions})
                </label>
                <select
                  value={count}
                  onChange={(e) => setCount(Number(e.target.value))}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                >
                  {countChoices.map((n) => (
                    <option key={n} value={n}>
                      {n} Questions
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Difficulty Level
                </label>
                <div className="grid grid-cols-3 p-1 bg-slate-100 rounded-xl gap-1">
                  {(['Easy', 'Medium', 'Hard'] as const).map((level) => (
                    <button
                      key={level}
                      type="button"
                      onClick={() => setDifficulty(level)}
                      className={`py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                        difficulty === level
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {level}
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
                disabled={generating || !topic.trim()}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 hover:from-blue-700 hover:to-violet-700 text-white text-sm font-semibold shadow-sm cursor-pointer disabled:opacity-60"
              >
                {generating ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Building Quiz...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    Generate MCQs
                  </>
                )}
              </button>
            </div>
          </form>

          {/* Interactive Quiz Mode */}
          {activeQuiz ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
                <div>
                  <p className="text-xs text-slate-500">
                    {activeQuiz.subject} · {activeQuiz.difficulty} ·{' '}
                    {activeQuiz.questionsJson.length} Questions
                  </p>
                  <h2 className="text-lg font-bold text-slate-900 mt-0.5">{activeQuiz.topic}</h2>
                </div>
                {quizResult && (
                  <button
                    type="button"
                    onClick={handleRetake}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer shrink-0"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Retake Quiz
                  </button>
                )}
              </div>

              {quizResult && (
                <div className="p-4 rounded-xl bg-blue-50 border border-blue-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold text-blue-950">
                      Final Score: {quizResult.score} / {quizResult.total} ({quizResult.percentage}%)
                    </p>
                    <p className="text-xs text-blue-900 mt-0.5">
                      Review every question below with correct answers and explanations.
                    </p>
                  </div>
                </div>
              )}

              <div className="space-y-6">
                {activeQuiz.questionsJson.map((q, qIdx) => {
                  const chosen = selectedAnswers[qIdx];
                  const feedback = quizResult?.breakdown[qIdx];

                  return (
                    <div key={q.id} className="p-4 rounded-xl border border-slate-200 space-y-3">
                      <p className="text-sm font-semibold text-slate-900">
                        {qIdx + 1}. {q.question}
                      </p>

                      <div className="space-y-2">
                        {q.options.map((opt, optIdx) => {
                          const isSelected = chosen === optIdx;
                          const isCorrectOption = feedback && feedback.correctIndex === optIdx;
                          const isWrongSelection =
                            feedback && isSelected && !feedback.isCorrect;

                          let btnClass =
                            'border-slate-200 bg-white text-slate-800 hover:bg-slate-50';
                          if (!feedback && isSelected) {
                            btnClass = 'border-blue-600 bg-blue-50 text-blue-950 font-medium';
                          } else if (isCorrectOption) {
                            btnClass = 'border-emerald-500 bg-emerald-50 text-emerald-950 font-medium';
                          } else if (isWrongSelection) {
                            btnClass = 'border-red-400 bg-red-50 text-red-950';
                          }

                          return (
                            <button
                              key={optIdx}
                              type="button"
                              disabled={Boolean(feedback)}
                              onClick={() =>
                                setSelectedAnswers((prev) => ({ ...prev, [qIdx]: optIdx }))
                              }
                              className={`w-full text-left px-3.5 py-2.5 rounded-xl border text-sm transition-colors flex items-center justify-between gap-3 cursor-pointer disabled:cursor-default ${btnClass}`}
                            >
                              <span>
                                <span className="font-mono text-xs mr-2 text-slate-500">
                                  {String.fromCharCode(65 + optIdx)}.
                                </span>
                                {opt}
                              </span>

                              {isCorrectOption && (
                                <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 shrink-0">
                                  <CheckCircle2 className="w-4 h-4" />
                                  Correct
                                </span>
                              )}
                              {isWrongSelection && (
                                <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-700 shrink-0">
                                  <XCircle className="w-4 h-4" />
                                  Your Answer
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>

                      {feedback && (
                        <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700 leading-relaxed">
                          <strong>Explanation:</strong> {feedback.explanation}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {!quizResult && (
                <div className="flex items-center justify-between pt-2">
                  <span className="text-xs text-slate-500">
                    Answered {Object.keys(selectedAnswers).length} of{' '}
                    {activeQuiz.questionsJson.length} questions
                  </span>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={handleSubmitQuiz}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
                  >
                    {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                    Submit Quiz
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-2">
              <HelpCircle className="w-8 h-8 text-slate-300 mx-auto" />
              <p className="text-sm font-medium text-slate-700">
                Generate a quiz above to launch Interactive Quiz Mode
              </p>
            </div>
          )}
        </div>

        {/* Saved Quizzes List */}
        <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
          <h3 className="text-sm font-bold text-slate-900">Saved MCQ Quizzes</h3>
          {loadingList ? (
            <div className="py-6 flex justify-center">
              <Loader2 className="w-5 h-5 animate-spin text-slate-400" />
            </div>
          ) : quizzes.length === 0 ? (
            <p className="text-xs text-slate-500 py-4">No quizzes generated yet.</p>
          ) : (
            <ul className="space-y-2 max-h-[540px] overflow-y-auto pr-1">
              {quizzes.map((item) => (
                <li
                  key={item.id}
                  className={`rounded-xl border p-3 transition-colors ${
                    activeQuiz?.id === item.id
                      ? 'border-blue-500 bg-blue-50/50'
                      : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveQuiz(item);
                        setSelectedAnswers({});
                        setQuizResult(null);
                      }}
                      className="text-left flex-1 min-w-0 cursor-pointer"
                    >
                      <p className="text-xs font-semibold text-slate-900 truncate">{item.topic}</p>
                      <p className="text-[11px] text-slate-500 mt-1">
                        {item.subject} · {item.difficulty} · {item.questionCount} Qs
                        {item.lastScore !== null
                          ? ` · Best: ${item.lastScore}/${item.questionCount}`
                          : ''}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(item.id)}
                      className="p-1 text-slate-400 hover:text-red-600 cursor-pointer shrink-0"
                      aria-label="Delete quiz"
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
