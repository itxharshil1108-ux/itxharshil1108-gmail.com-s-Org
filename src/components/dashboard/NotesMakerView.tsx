import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Edit3,
  Loader2,
  NotebookPen,
  Save,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { exportTextAsPdf } from '../../lib/pdf-export';
import type { GeneratedNoteItem, QuotaStatus } from '../../types';
import { MarkdownRenderer } from '../MarkdownRenderer';

interface NotesMakerViewProps {
  onQuotaChange: (quota: QuotaStatus) => void;
}

export const NotesMakerView: React.FC<NotesMakerViewProps> = ({ onQuotaChange }) => {
  const [subject, setSubject] = useState('Computer Science');
  const [topic, setTopic] = useState('');
  const [sourceMaterial, setSourceMaterial] = useState('');

  const [generating, setGenerating] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [loadingList, setLoadingList] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const [notesList, setNotesList] = useState<GeneratedNoteItem[]>([]);
  const [activeNote, setActiveNote] = useState<GeneratedNoteItem | null>(null);
  const [activeSection, setActiveSection] = useState<
    'short' | 'detailed' | 'definitions' | 'formulas' | 'exam'
  >('short');

  const [isEditing, setIsEditing] = useState(false);
  const [editShort, setEditShort] = useState('');
  const [editDetailed, setEditDetailed] = useState('');
  const [editExam, setEditExam] = useState('');

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const res = await apiFetch<{ notes: GeneratedNoteItem[] }>('/api/ai/notes');
        if (active) {
          setNotesList(res.notes);
          if (res.notes.length > 0) setActiveNote(res.notes[0]);
        }
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Failed to load notes');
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
      const res = await apiFetch<{ note: GeneratedNoteItem; quota: QuotaStatus }>('/api/ai/notes', {
        method: 'POST',
        body: JSON.stringify({ subject, topic, sourceMaterial }),
      });
      setNotesList((prev) => [res.note, ...prev]);
      setActiveNote(res.note);
      setIsEditing(false);
      onQuotaChange(res.quota);
      setTopic('');
      setSourceMaterial('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate notes.');
    } finally {
      setGenerating(false);
    }
  };

  const startEditing = () => {
    if (!activeNote) return;
    setEditShort(activeNote.shortNotes);
    setEditDetailed(activeNote.detailedNotes);
    setEditExam(activeNote.examNotes);
    setIsEditing(true);
  };

  const handleSaveEdit = async () => {
    if (!activeNote) return;
    setSavingEdit(true);
    setError(null);
    try {
      const res = await apiFetch<{ note: GeneratedNoteItem }>(`/api/ai/notes/${activeNote.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          shortNotes: editShort,
          detailedNotes: editDetailed,
          examNotes: editExam,
        }),
      });
      setActiveNote(res.note);
      setNotesList((prev) => prev.map((n) => (n.id === res.note.id ? res.note : n)));
      setIsEditing(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save note edits');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleCopyAll = async () => {
    if (!activeNote) return;
    const text = [
      `# ${activeNote.topic} (${activeNote.subject})`,
      `## Short Notes\n${activeNote.shortNotes}`,
      `## Detailed Notes\n${activeNote.detailedNotes}`,
      `## Definitions\n${activeNote.definitionsJson.map((d) => `- ${d.term}: ${d.definition}`).join('\n')}`,
      `## Key Formulas & Rules\n${activeNote.formulasJson.map((f) => `- ${f.name}: ${f.formula} (${f.note})`).join('\n')}`,
      `## Important Points\n${activeNote.importantPointsJson.map((p) => `- ${p}`).join('\n')}`,
      `## Exam Prep Notes\n${activeNote.examNotes}`,
    ].join('\n\n');
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadPdf = () => {
    if (!activeNote) return;
    exportTextAsPdf({
      title: activeNote.topic,
      subtitle: `${activeNote.subject} · Smart Revision Notes`,
      sections: [
        { heading: 'Short Notes', body: activeNote.shortNotes },
        { heading: 'Detailed Notes', body: activeNote.detailedNotes },
        {
          heading: 'Important Definitions',
          body: activeNote.definitionsJson.map((d) => `• ${d.term}: ${d.definition}`).join('\n'),
        },
        {
          heading: 'Key Formulas & Principles',
          body: activeNote.formulasJson
            .map((f) => `• ${f.name}: ${f.formula} — ${f.note}`)
            .join('\n'),
        },
        {
          heading: 'Important Exam Points',
          body: activeNote.importantPointsJson.map((p, i) => `${i + 1}. ${p}`).join('\n'),
        },
        { heading: 'Exam Preparation Notes', body: activeNote.examNotes },
      ],
      fileName: `notes_${activeNote.topic}`,
    });
  };

  const handleDelete = async (id: number) => {
    try {
      await apiFetch(`/api/ai/notes/${id}`, { method: 'DELETE' });
      const next = notesList.filter((n) => n.id !== id);
      setNotesList(next);
      if (activeNote?.id === id) setActiveNote(next[0] ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete note');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Smart Notes Maker</h1>
        <p className="text-sm text-slate-600 mt-1">
          Generate short summaries, detailed explanations, definitions, key formulas, and exam prep
          sheets. Edit, copy, or export any notebook as PDF.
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
                  placeholder="e.g. Microeconomics, Data Structures"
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
                  placeholder="e.g. Binary Search Trees & Balancing"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Study Material / Lecture Paste (Optional)
              </label>
              <textarea
                rows={3}
                value={sourceMaterial}
                onChange={(e) => setSourceMaterial(e.target.value)}
                placeholder="Paste textbook excerpts, syllabus bullets, or rough lecture notes to structure into clean exam notes..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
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
                    Creating Notes...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    Generate Smart Notes
                  </>
                )}
              </button>
            </div>
          </form>

          {activeNote ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
                <div>
                  <p className="text-xs text-slate-500">{activeNote.subject}</p>
                  <h2 className="text-lg font-bold text-slate-900 mt-0.5">{activeNote.topic}</h2>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {isEditing ? (
                    <button
                      type="button"
                      disabled={savingEdit}
                      onClick={handleSaveEdit}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 cursor-pointer"
                    >
                      {savingEdit ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Save className="w-3.5 h-3.5" />
                      )}
                      Save Changes
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={startEditing}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      Edit
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleCopyAll}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    {copied ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        Copy All
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadPdf}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    PDF
                  </button>
                </div>
              </div>

              {/* Section Tabs */}
              <div className="flex flex-wrap gap-1.5 p-1 bg-slate-100 rounded-xl">
                {(
                  [
                    ['short', 'Short Notes'],
                    ['detailed', 'Detailed Notes'],
                    ['definitions', 'Definitions'],
                    ['formulas', 'Formulas & Key Points'],
                    ['exam', 'Exam Prep'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setActiveSection(key)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      activeSection === key
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {isEditing ? (
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Short Notes
                    </label>
                    <textarea
                      rows={5}
                      value={editShort}
                      onChange={(e) => setEditShort(e.target.value)}
                      className="w-full p-3 rounded-xl border border-slate-200 text-sm font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Detailed Notes
                    </label>
                    <textarea
                      rows={8}
                      value={editDetailed}
                      onChange={(e) => setEditDetailed(e.target.value)}
                      className="w-full p-3 rounded-xl border border-slate-200 text-sm font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Exam Prep Notes
                    </label>
                    <textarea
                      rows={4}
                      value={editExam}
                      onChange={(e) => setEditExam(e.target.value)}
                      className="w-full p-3 rounded-xl border border-slate-200 text-sm font-mono"
                    />
                  </div>
                </div>
              ) : (
                <div>
                  {activeSection === 'short' && (
                    <MarkdownRenderer content={activeNote.shortNotes} />
                  )}
                  {activeSection === 'detailed' && (
                    <MarkdownRenderer content={activeNote.detailedNotes} />
                  )}
                  {activeSection === 'definitions' && (
                    <div className="grid gap-3">
                      {activeNote.definitionsJson.map((d, i) => (
                        <div key={i} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                          <p className="text-sm font-bold text-slate-900">{d.term}</p>
                          <p className="text-sm text-slate-700 mt-1">{d.definition}</p>
                        </div>
                      ))}
                    </div>
                  )}
                  {activeSection === 'formulas' && (
                    <div className="space-y-5">
                      <div className="grid gap-3">
                        {activeNote.formulasJson.map((f, i) => (
                          <div
                            key={i}
                            className="p-3.5 rounded-xl bg-slate-50 border border-slate-200"
                          >
                            <p className="text-xs font-semibold text-blue-700">{f.name}</p>
                            <p className="text-sm font-mono font-semibold text-slate-900 mt-1">
                              {f.formula}
                            </p>
                            <p className="text-xs text-slate-600 mt-1">{f.note}</p>
                          </div>
                        ))}
                      </div>
                      <div>
                        <h4 className="text-sm font-bold text-slate-900 mb-2">Important Points</h4>
                        <ul className="list-disc pl-5 space-y-1.5 text-sm text-slate-700">
                          {activeNote.importantPointsJson.map((pt, i) => (
                            <li key={i}>{pt}</li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  )}
                  {activeSection === 'exam' && (
                    <MarkdownRenderer content={activeNote.examNotes} />
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-2">
              <NotebookPen className="w-8 h-8 text-slate-300 mx-auto" />
              <p className="text-sm font-medium text-slate-700">
                Create structured revision notes from any topic or pasted study material
              </p>
            </div>
          )}
        </div>

        {/* Saved Notes List */}
        <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
          <h3 className="text-sm font-bold text-slate-900">Saved Notebooks</h3>
          {loadingList ? (
            <div className="py-6 flex justify-center">
              <Loader2 className="w-5 h-5 animate-spin text-slate-400" />
            </div>
          ) : notesList.length === 0 ? (
            <p className="text-xs text-slate-500 py-4">No saved notes yet.</p>
          ) : (
            <ul className="space-y-2 max-h-[540px] overflow-y-auto pr-1">
              {notesList.map((item) => (
                <li
                  key={item.id}
                  className={`rounded-xl border p-3 transition-colors ${
                    activeNote?.id === item.id
                      ? 'border-blue-500 bg-blue-50/50'
                      : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveNote(item);
                        setIsEditing(false);
                      }}
                      className="text-left flex-1 min-w-0 cursor-pointer"
                    >
                      <p className="text-xs font-semibold text-slate-900 truncate">{item.topic}</p>
                      <p className="text-[11px] text-slate-500 mt-1">{item.subject}</p>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(item.id)}
                      className="p-1 text-slate-400 hover:text-red-600 cursor-pointer shrink-0"
                      aria-label="Delete note"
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
