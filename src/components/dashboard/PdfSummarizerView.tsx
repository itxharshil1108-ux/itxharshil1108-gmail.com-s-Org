import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Download,
  FileText,
  Loader2,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import { apiFetch, resolveAuthToken } from '../../lib/api';
import { exportTextAsPdf } from '../../lib/pdf-export';
import type { PdfSummaryItem, QuotaStatus } from '../../types';
import { MarkdownRenderer } from '../MarkdownRenderer';

interface PdfSummarizerViewProps {
  quota: QuotaStatus;
  onQuotaChange: (quota: QuotaStatus) => void;
}

export const PdfSummarizerView: React.FC<PdfSummarizerViewProps> = ({
  quota,
  onQuotaChange,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [processingPhase, setProcessingPhase] = useState<'idle' | 'uploading' | 'analyzing'>('idle');
  const [error, setError] = useState<string | null>(null);

  const [summaries, setSummaries] = useState<PdfSummaryItem[]>([]);
  const [activeSummary, setActiveSummary] = useState<PdfSummaryItem | null>(null);
  const [loadingList, setLoadingList] = useState(true);
  const [openHintIdx, setOpenHintIdx] = useState<number | null>(null);
  const [showRawText, setShowRawText] = useState(false);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const res = await apiFetch<{ summaries: PdfSummaryItem[] }>('/api/ai/pdf-summaries');
        if (active) {
          setSummaries(res.summaries);
          if (res.summaries.length > 0) setActiveSummary(res.summaries[0]);
        }
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Failed to load PDF summaries');
      } finally {
        if (active) setLoadingList(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, []);

  const handleFilePick = (file: File | null) => {
    setError(null);
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') {
      setError('Only PDF documents (.pdf) are supported.');
      return;
    }
    const maxBytes = quota.maxPdfMb * 1024 * 1024;
    if (file.size > maxBytes) {
      setError(
        `This file is ${(file.size / (1024 * 1024)).toFixed(1)} MB. Your ${quota.planName} supports PDFs up to ${quota.maxPdfMb} MB.`,
      );
      return;
    }
    setSelectedFile(file);
  };

  const handleUploadAndSummarize = async () => {
    if (!selectedFile) return;
    setError(null);
    setUploadProgress(0);
    setProcessingPhase('uploading');

    try {
      const token = await resolveAuthToken();
      if (!token) throw new Error('Please sign in again to upload PDFs.');

      const formData = new FormData();
      formData.append('file', selectedFile);

      const responseData = await new Promise<{ summary: PdfSummaryItem; quota: QuotaStatus }>(
        (resolve, reject) => {
          const xhr = new XMLHttpRequest();
          xhr.open('POST', '/api/ai/pdf-summary');
          xhr.setRequestHeader('Authorization', `Bearer ${token}`);

          xhr.upload.onprogress = (ev) => {
            if (ev.lengthComputable) {
              const pct = Math.round((ev.loaded / ev.total) * 100);
              setUploadProgress(pct);
              if (pct >= 100) {
                setProcessingPhase('analyzing');
              }
            }
          };

          xhr.onload = () => {
            try {
              const parsed = JSON.parse(xhr.responseText || '{}') as Record<string, unknown>;
              if (xhr.status >= 200 && xhr.status < 300) {
                resolve(parsed as unknown as { summary: PdfSummaryItem; quota: QuotaStatus });
              } else {
                reject(
                  new Error(
                    typeof parsed['error'] === 'string'
                      ? parsed['error']
                      : `Upload failed (${xhr.status})`,
                  ),
                );
              }
            } catch {
              reject(new Error('Unexpected server response while analyzing PDF.'));
            }
          };

          xhr.onerror = () => reject(new Error('Network error during PDF upload.'));
          xhr.send(formData);
        },
      );

      setSummaries((prev) => [responseData.summary, ...prev]);
      setActiveSummary(responseData.summary);
      onQuotaChange(responseData.quota);
      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to summarize PDF.');
    } finally {
      setProcessingPhase('idle');
      setUploadProgress(0);
    }
  };

  const handleDownloadPdf = (item: PdfSummaryItem) => {
    const sections: Array<{ heading?: string; body: string }> = [
      { heading: 'Executive Summary', body: item.summaryMarkdown },
      {
        heading: 'Chapter-Wise Notes',
        body: item.chapterNotes.map((c) => `${c.chapter}\n${c.notes}`).join('\n\n'),
      },
      {
        heading: 'Important Exam Points',
        body: item.importantPoints.map((pt, i) => `${i + 1}. ${pt}`).join('\n'),
      },
      {
        heading: 'Important Questions & Hints',
        body: item.importantQuestions
          .map((q, i) => `Q${i + 1}: ${q.question}\nHint: ${q.hint}`)
          .join('\n\n'),
      },
    ];

    exportTextAsPdf({
      title: `PDF Study Summary: ${item.fileName}`,
      subtitle: `${item.pageCount} pages analyzed · StudyMate AI`,
      sections,
      fileName: `summary_${item.fileName.replace(/\.pdf$/i, '')}`,
    });
  };

  const handleDelete = async (id: number) => {
    try {
      await apiFetch(`/api/ai/pdf-summaries/${id}`, { method: 'DELETE' });
      const next = summaries.filter((s) => s.id !== id);
      setSummaries(next);
      if (activeSummary?.id === id) setActiveSummary(next[0] ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete summary');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">PDF Summarizer</h1>
        <p className="text-sm text-slate-600 mt-1">
          Upload lecture slides or textbook PDFs (up to {quota.maxPdfMb} MB on your {quota.planName})
          to extract text, chapter-wise notes, key takeaways, and practice questions.
        </p>
      </div>

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-6">
          {/* Upload Dropzone */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const file = e.dataTransfer.files?.[0] ?? null;
                handleFilePick(file);
              }}
              className="border-2 border-dashed border-slate-200 hover:border-blue-400 rounded-2xl p-8 text-center transition-colors bg-slate-50/50"
            >
              <UploadCloud className="w-9 h-9 text-blue-600 mx-auto" />
              <p className="text-sm font-semibold text-slate-900 mt-3">
                {selectedFile ? selectedFile.name : 'Drag & drop a PDF file or browse'}
              </p>
              <p className="text-xs text-slate-500 mt-1">
                {selectedFile
                  ? `${(selectedFile.size / (1024 * 1024)).toFixed(2)} MB · Ready to analyze`
                  : `Text-based PDFs up to ${quota.maxPdfMb} MB`}
              </p>

              <input
                ref={fileInputRef}
                type="file"
                accept="application/pdf,.pdf"
                onChange={(e) => handleFilePick(e.target.files?.[0] ?? null)}
                className="hidden"
              />
              <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={processingPhase !== 'idle'}
                  className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
                >
                  Choose PDF File
                </button>
                {selectedFile && (
                  <button
                    type="button"
                    onClick={handleUploadAndSummarize}
                    disabled={processingPhase !== 'idle'}
                    className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 text-white text-xs font-semibold hover:from-blue-700 hover:to-violet-700 cursor-pointer disabled:opacity-60"
                  >
                    {processingPhase !== 'idle' && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    {processingPhase === 'uploading' && `Uploading (${uploadProgress}%)...`}
                    {processingPhase === 'analyzing' && 'Extracting & Summarizing...'}
                    {processingPhase === 'idle' && 'Summarize PDF'}
                  </button>
                )}
              </div>
            </div>

            {processingPhase !== 'idle' && (
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs text-slate-600">
                  <span>
                    {processingPhase === 'uploading'
                      ? 'Uploading PDF securely...'
                      : 'Extracting text & generating chapter notes...'}
                  </span>
                  <span className="font-mono tabular-nums">{uploadProgress}%</span>
                </div>
                <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-blue-600 to-violet-600 transition-all duration-200"
                    style={{ width: `${Math.max(8, uploadProgress)}%` }}
                  />
                </div>
              </div>
            )}

            {error && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
                {error}
              </div>
            )}
          </div>

          {/* Active PDF Summary Result */}
          {activeSummary ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
                <div>
                  <p className="text-xs text-slate-500">
                    {activeSummary.pageCount} pages ·{' '}
                    {(activeSummary.fileSizeBytes / 1024).toFixed(0)} KB
                  </p>
                  <h2 className="text-lg font-bold text-slate-900 mt-0.5">
                    {activeSummary.fileName}
                  </h2>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowRawText((p) => !p)}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    {showRawText ? 'Hide Extracted Text' : 'View Extracted Text'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDownloadPdf(activeSummary)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download PDF
                  </button>
                </div>
              </div>

              {showRawText && activeSummary.extractedTextPreview && (
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs font-mono text-slate-700 whitespace-pre-wrap max-h-60 overflow-y-auto">
                  {activeSummary.extractedTextPreview}
                </div>
              )}

              <div>
                <h3 className="text-sm font-bold text-slate-900 mb-2">Summary</h3>
                <MarkdownRenderer content={activeSummary.summaryMarkdown} />
              </div>

              {activeSummary.chapterNotes.length > 0 && (
                <div className="pt-4 border-t border-slate-100 space-y-3">
                  <h3 className="text-sm font-bold text-slate-900">Chapter-Wise Notes</h3>
                  <div className="grid gap-3">
                    {activeSummary.chapterNotes.map((ch, idx) => (
                      <div key={idx} className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                        <h4 className="text-sm font-bold text-slate-900">{ch.chapter}</h4>
                        <p className="text-sm text-slate-700 mt-1.5 leading-relaxed">{ch.notes}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {activeSummary.importantPoints.length > 0 && (
                <div className="pt-4 border-t border-slate-100 space-y-2">
                  <h3 className="text-sm font-bold text-slate-900">Highlighted Key Points</h3>
                  <ul className="list-disc pl-5 space-y-1.5 text-sm text-slate-700">
                    {activeSummary.importantPoints.map((pt, idx) => (
                      <li key={idx}>{pt}</li>
                    ))}
                  </ul>
                </div>
              )}

              {activeSummary.importantQuestions.length > 0 && (
                <div className="pt-4 border-t border-slate-100 space-y-2.5">
                  <h3 className="text-sm font-bold text-slate-900">Important Exam Questions</h3>
                  <div className="space-y-2">
                    {activeSummary.importantQuestions.map((item, idx) => {
                      const isOpen = openHintIdx === idx;
                      return (
                        <div key={idx} className="rounded-xl border border-slate-200 p-3.5">
                          <button
                            type="button"
                            onClick={() => setOpenHintIdx(isOpen ? null : idx)}
                            className="w-full flex items-center justify-between gap-3 text-left cursor-pointer"
                          >
                            <span className="text-sm font-semibold text-slate-900">
                              Q{idx + 1}. {item.question}
                            </span>
                            {isOpen ? (
                              <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" />
                            ) : (
                              <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                            )}
                          </button>
                          {isOpen && (
                            <p className="text-xs text-slate-600 mt-2 pt-2 border-t border-slate-100 leading-relaxed">
                              <strong>Answer Hint:</strong> {item.hint}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-2">
              <FileText className="w-8 h-8 text-slate-300 mx-auto" />
              <p className="text-sm font-medium text-slate-700">
                Upload a PDF to generate structured chapter notes
              </p>
            </div>
          )}
        </div>

        {/* Saved PDF Summaries */}
        <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
          <h3 className="text-sm font-bold text-slate-900">Summarized PDFs</h3>
          {loadingList ? (
            <div className="py-6 flex justify-center">
              <Loader2 className="w-5 h-5 animate-spin text-slate-400" />
            </div>
          ) : summaries.length === 0 ? (
            <p className="text-xs text-slate-500 py-4">No PDFs summarized yet.</p>
          ) : (
            <ul className="space-y-2 max-h-[540px] overflow-y-auto pr-1">
              {summaries.map((item) => (
                <li
                  key={item.id}
                  className={`rounded-xl border p-3 transition-colors ${
                    activeSummary?.id === item.id
                      ? 'border-blue-500 bg-blue-50/50'
                      : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveSummary(item);
                        setOpenHintIdx(null);
                      }}
                      className="text-left flex-1 min-w-0 cursor-pointer"
                    >
                      <p className="text-xs font-semibold text-slate-900 truncate">
                        {item.fileName}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-1">
                        {item.pageCount} pages · {item.importantQuestions.length} exam questions
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(item.id)}
                      className="p-1 text-slate-400 hover:text-red-600 cursor-pointer shrink-0"
                      aria-label="Delete PDF summary"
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
