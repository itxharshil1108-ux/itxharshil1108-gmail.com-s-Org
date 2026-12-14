import React, { useEffect, useRef, useState } from 'react';
import {
  Loader2,
  MessageSquare,
  Plus,
  Send,
  Trash2,
} from 'lucide-react';
import { apiFetch } from '../../lib/api';
import type { QuotaStatus, StudyChatThread } from '../../types';
import { MarkdownRenderer } from '../MarkdownRenderer';

interface StudyAssistantViewProps {
  onQuotaChange: (quota: QuotaStatus) => void;
}

const STARTER_PROMPTS = [
  'Explain recursion step-by-step with a simple real-life analogy.',
  'Walk me through solving quadratic equations by completing the square.',
  'Compare mitosis and meiosis in a clear table with key differences.',
];

export const StudyAssistantView: React.FC<StudyAssistantViewProps> = ({ onQuotaChange }) => {
  const [chats, setChats] = useState<StudyChatThread[]>([]);
  const [activeChat, setActiveChat] = useState<StudyChatThread | null>(null);
  const [difficulty, setDifficulty] = useState<'Beginner' | 'Intermediate' | 'Advanced'>(
    'Intermediate',
  );
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [loadingList, setLoadingList] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const res = await apiFetch<{ chats: StudyChatThread[] }>('/api/ai/chats');
        if (active) {
          setChats(res.chats);
          if (res.chats.length > 0) {
            setActiveChat(res.chats[0]);
            setDifficulty(res.chats[0].difficulty);
          }
        }
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Failed to load chats');
      } finally {
        if (active) setLoadingList(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeChat?.messagesJson.length]);

  const sendMessage = async (textToSend?: string) => {
    const content = (textToSend ?? message).trim();
    if (!content || sending) return;
    setError(null);
    setSending(true);
    if (!textToSend) setMessage('');

    try {
      const res = await apiFetch<{ chat: StudyChatThread; quota: QuotaStatus }>('/api/ai/chat', {
        method: 'POST',
        body: JSON.stringify({
          chatId: activeChat?.id,
          message: content,
          difficulty,
        }),
      });
      setActiveChat(res.chat);
      setChats((prev) => {
        const exists = prev.some((c) => c.id === res.chat.id);
        return exists
          ? prev.map((c) => (c.id === res.chat.id ? res.chat : c))
          : [res.chat, ...prev];
      });
      onQuotaChange(res.quota);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send message.');
    } finally {
      setSending(false);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await apiFetch(`/api/ai/chats/${id}`, { method: 'DELETE' });
      const next = chats.filter((c) => c.id !== id);
      setChats(next);
      if (activeChat?.id === id) setActiveChat(next[0] ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete conversation');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">AI Study Assistant</h1>
          <p className="text-sm text-slate-600 mt-1">
            Ask academic questions, get step-by-step explanations, and adjust explanation depth.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs font-medium text-slate-500">Explanation Level:</span>
          <div className="flex p-1 bg-slate-200/70 rounded-xl gap-1">
            {(['Beginner', 'Intermediate', 'Advanced'] as const).map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => setDifficulty(lvl)}
                className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  difficulty === lvl
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {lvl}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-5 items-stretch">
        {/* Chat Threads Sidebar */}
        <div className="lg:col-span-3 bg-white rounded-2xl border border-slate-200 p-4 flex flex-col gap-3">
          <button
            type="button"
            onClick={() => setActiveChat(null)}
            className="w-full py-2 px-3 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-800 flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            New Conversation
          </button>

          {loadingList ? (
            <div className="py-6 flex justify-center">
              <Loader2 className="w-4 h-4 animate-spin text-slate-400" />
            </div>
          ) : chats.length === 0 ? (
            <p className="text-xs text-slate-500 text-center py-4">No conversations yet.</p>
          ) : (
            <ul className="space-y-1.5 max-h-[480px] overflow-y-auto">
              {chats.map((c) => (
                <li
                  key={c.id}
                  className={`rounded-xl border p-2.5 flex items-center justify-between gap-2 ${
                    activeChat?.id === c.id
                      ? 'border-blue-500 bg-blue-50/50'
                      : 'border-transparent hover:bg-slate-50'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setActiveChat(c);
                      setDifficulty(c.difficulty);
                    }}
                    className="text-left flex-1 min-w-0 cursor-pointer"
                  >
                    <p className="text-xs font-semibold text-slate-900 truncate">{c.title}</p>
                    <p className="text-[11px] text-slate-500">{c.difficulty}</p>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(c.id)}
                    className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                    aria-label="Delete chat"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Active Chat Panel */}
        <div className="lg:col-span-9 bg-white rounded-2xl border border-slate-200 flex flex-col min-h-[540px] max-h-[680px]">
          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {!activeChat || activeChat.messagesJson.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center py-10 space-y-5">
                <MessageSquare className="w-10 h-10 text-blue-600" />
                <div className="max-w-md space-y-1.5">
                  <h2 className="text-base font-bold text-slate-900">
                    Ask any concept, equation, or assignment doubt
                  </h2>
                  <p className="text-xs text-slate-500">
                    Currently set to <strong>{difficulty}</strong> explanations. Try one of these:
                  </p>
                </div>
                <div className="grid gap-2 max-w-lg w-full">
                  {STARTER_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => sendMessage(prompt)}
                      className="text-left p-3 rounded-xl border border-slate-200 hover:border-blue-300 hover:bg-blue-50/40 text-xs text-slate-700 transition-colors cursor-pointer"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              activeChat.messagesJson.map((msg, idx) => (
                <div
                  key={idx}
                  className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-3 ${
                      msg.role === 'user'
                        ? 'bg-slate-900 text-white text-sm'
                        : 'bg-slate-50 border border-slate-200 text-slate-900'
                    }`}
                  >
                    {msg.role === 'user' ? (
                      <p className="whitespace-pre-wrap leading-relaxed">{msg.content}</p>
                    ) : (
                      <MarkdownRenderer content={msg.content} />
                    )}
                  </div>
                </div>
              ))
            )}
            {sending && (
              <div className="flex justify-start">
                <div className="rounded-2xl px-4 py-3 bg-slate-50 border border-slate-200 text-xs text-slate-600 flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
                  Preparing step-by-step explanation...
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {error && (
            <div className="mx-5 mb-2 p-2.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
              {error}
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
            className="p-4 border-t border-slate-200 flex items-center gap-3"
          >
            <input
              type="text"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder={`Ask a ${difficulty.toLowerCase()}-level question or follow-up...`}
              className="flex-1 px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            />
            <button
              type="submit"
              disabled={sending || !message.trim()}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 text-white text-sm font-semibold hover:from-blue-700 hover:to-violet-700 cursor-pointer disabled:opacity-60 shrink-0"
            >
              <Send className="w-4 h-4" />
              Send
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
