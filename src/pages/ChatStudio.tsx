import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Edit3,
  Pin,
  Plus,
  RefreshCw,
  Send,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { apiFetch, streamChat } from '../lib/api.ts';
import type { ChatMessage, Conversation } from '../types/nexora.ts';

export const ChatStudio: React.FC<{ initialQuery?: string; initialConvId?: string }> = ({
  initialQuery = '',
  initialConvId = '',
}) => {
  const { refreshUsage, usage } = useAuth();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeId, setActiveId] = useState<string>(initialConvId);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState(initialQuery);
  const [streamingText, setStreamingText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  const loadConversations = useCallback(async () => {
    try {
      const res = await apiFetch<{ conversations: Conversation[] }>('/api/conversations');
      setConversations(res.conversations);
      if (!activeId && res.conversations.length > 0 && !initialQuery) {
        setActiveId(res.conversations[0].conversationId);
      }
    } catch {
      // ignore
    }
  }, [activeId, initialQuery]);

  const loadMessages = useCallback(async (convId: string) => {
    if (!convId) {
      setMessages([]);
      return;
    }
    try {
      const res = await apiFetch<{ messages: ChatMessage[] }>(`/api/conversations/${convId}/messages`);
      setMessages(res.messages);
    } catch {
      setMessages([]);
    }
  }, []);

  useEffect(() => {
    void loadConversations();
  }, [loadConversations]);

  useEffect(() => {
    void loadMessages(activeId);
  }, [activeId, loadMessages]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, streamingText]);

  const handleNewChat = async () => {
    setError('');
    setActiveId('');
    setMessages([]);
  };

  const sendMessage = async (textToSend: string, regenerate = false) => {
    const clean = textToSend.trim();
    if (!clean || busy) return;
    setError('');
    setBusy(true);
    setStreamingText('');

    if (!regenerate) {
      setInput('');
      setMessages((prev) => [
        ...prev,
        {
          messageId: `temp_${Date.now()}`,
          conversationId: activeId || 'pending',
          ownerUid: '',
          role: 'user',
          content: clean,
          createdAt: new Date().toISOString(),
        },
      ]);
    } else {
      setMessages((prev) => {
        const last = prev[prev.length - 1];
        return last?.role === 'assistant' ? prev.slice(0, -1) : prev;
      });
    }

    let resolvedConvId = activeId;
    let accumulated = '';

    try {
      await streamChat(
        { conversationId: activeId || undefined, message: clean, regenerate },
        (evt) => {
          if (evt.type === 'meta' && evt.conversationId) {
            resolvedConvId = evt.conversationId;
            if (!activeId) setActiveId(evt.conversationId);
          } else if (evt.type === 'chunk' && evt.text) {
            accumulated += evt.text;
            setStreamingText(accumulated);
          } else if (evt.type === 'done' && evt.message) {
            setStreamingText('');
            setMessages((prev) => [...prev, evt.message!]);
          } else if (evt.type === 'error') {
            setError(evt.error || 'Failed to stream response.');
          }
        },
      );
      await Promise.all([loadConversations(), refreshUsage()]);
      if (resolvedConvId) setActiveId(resolvedConvId);
    } catch (err) {
      setStreamingText('');
      setError(err instanceof Error ? err.message : 'Unable to complete chat request.');
    } finally {
      setBusy(false);
    }
  };

  const handleRename = async (id: string) => {
    if (!editTitle.trim()) return;
    await apiFetch(`/api/conversations/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ title: editTitle.trim() }),
    });
    setEditingId(null);
    await loadConversations();
  };

  const handleTogglePin = async (conv: Conversation) => {
    await apiFetch(`/api/conversations/${conv.conversationId}`, {
      method: 'PATCH',
      body: JSON.stringify({ pinned: !conv.pinned }),
    });
    await loadConversations();
  };

  const handleDelete = async (id: string) => {
    await apiFetch(`/api/conversations/${id}`, { method: 'DELETE' });
    if (activeId === id) {
      setActiveId('');
      setMessages([]);
    }
    await loadConversations();
  };

  const handleCopy = (id: string, text: string) => {
    void navigator.clipboard?.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  const handleRegenerate = () => {
    const lastUser = [...messages].reverse().find((m) => m.role === 'user');
    if (lastUser) {
      void sendMessage(lastUser.content, true);
    }
  };

  const remainingChat = usage ? Math.max(0, usage.limits.chat - usage.record.toolUsage.chat) : null;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 h-[calc(100vh-11rem)] min-h-[520px]">
      {/* Conversation Sidebar */}
      <aside className="lg:col-span-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] flex flex-col overflow-hidden">
        <div className="p-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => void handleNewChat()}
            className="w-full py-2 px-3 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700 inline-flex items-center justify-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Conversation</span>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {conversations.length === 0 ? (
            <p className="p-3 text-xs text-slate-500 dark:text-slate-400">Your conversations will appear here.</p>
          ) : (
            conversations.map((conv) => (
              <div
                key={conv.conversationId}
                className={`group rounded-lg p-2.5 text-xs transition-colors ${
                  activeId === conv.conversationId
                    ? 'bg-blue-600/10 text-blue-600 dark:text-blue-400'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/60'
                }`}
              >
                {editingId === conv.conversationId ? (
                  <div className="flex items-center gap-1">
                    <input
                      type="text"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && void handleRename(conv.conversationId)}
                      className="flex-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B0F19] px-2 py-1 text-xs"
                      autoFocus
                    />
                    <button type="button" onClick={() => void handleRename(conv.conversationId)} className="p-1 text-emerald-500">
                      <Check className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setActiveId(conv.conversationId)}
                      className="flex-1 text-left truncate font-medium"
                    >
                      {conv.pinned ? '★ ' : ''}
                      {conv.title}
                    </button>
                    <div className="flex items-center gap-1 opacity-70 group-hover:opacity-100 shrink-0">
                      <button
                        type="button"
                        onClick={() => void handleTogglePin(conv)}
                        aria-label="Pin conversation"
                        className="p-1 hover:text-blue-500"
                      >
                        <Pin className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(conv.conversationId);
                          setEditTitle(conv.title);
                        }}
                        aria-label="Rename conversation"
                        className="p-1 hover:text-blue-500"
                      >
                        <Edit3 className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDelete(conv.conversationId)}
                        aria-label="Delete conversation"
                        className="p-1 hover:text-red-500"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </aside>

      {/* Main Chat Pane */}
      <section className="lg:col-span-9 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] flex flex-col overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <span>Universal AI Chat · Gemini 4 Hydrogen</span>
          {remainingChat !== null && (
            <span className="font-mono tabular-nums">Remaining today: {remainingChat}</span>
          )}
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
          {messages.length === 0 && !streamingText ? (
            <div className="h-full flex flex-col items-center justify-center text-center max-w-md mx-auto space-y-4 py-12">
              <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                Start a conversation
              </h3>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Ask technical questions, draft project plans, summarize notes, or brainstorm ideas.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 w-full">
                {[
                  'Outline a 4-week product launch checklist',
                  'Explain PostgreSQL indexing vs partitioning clearly',
                ].map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    onClick={() => void sendMessage(sample)}
                    className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 text-left text-xs text-slate-700 dark:text-slate-300 hover:border-blue-500/50"
                  >
                    {sample}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <>
              {messages.map((m, idx) => {
                const isLastAssistant = m.role === 'assistant' && idx === messages.length - 1;
                return (
                  <div
                    key={m.messageId}
                    className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`max-w-[85%] rounded-xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                        m.role === 'user'
                          ? 'bg-blue-600 text-white'
                          : 'bg-slate-100 dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100'
                      }`}
                    >
                      {m.content}
                    </div>
                    <div className="mt-1.5 flex items-center gap-3 text-[11px] text-slate-400 font-mono tabular-nums">
                      <span>{new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                      {m.role === 'assistant' && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleCopy(m.messageId, m.content)}
                            className="inline-flex items-center gap-1 hover:text-slate-700 dark:hover:text-slate-200"
                          >
                            {copiedId === m.messageId ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                            <span>{copiedId === m.messageId ? 'Copied' : 'Copy'}</span>
                          </button>
                          {isLastAssistant && !busy && (
                            <button
                              type="button"
                              onClick={handleRegenerate}
                              className="inline-flex items-center gap-1 hover:text-slate-700 dark:hover:text-slate-200"
                            >
                              <RefreshCw className="w-3 h-3" />
                              <span>Regenerate</span>
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                );
              })}

              {streamingText && (
                <div className="flex flex-col items-start">
                  <div className="max-w-[85%] rounded-xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap bg-slate-100 dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100">
                    {streamingText}
                  </div>
                </div>
              )}

              {busy && !streamingText && (
                <div className="text-xs text-slate-500 dark:text-slate-400">Generating response...</div>
              )}
              <div ref={endRef} />
            </>
          )}
        </div>

        {error && (
          <div className="mx-4 mb-2 px-3.5 py-2.5 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-600 dark:text-red-300">
            {error}
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendMessage(input);
          }}
          className="p-3 sm:p-4 border-t border-slate-200 dark:border-slate-800 flex items-end gap-2.5"
        >
          <textarea
            rows={2}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                void sendMessage(input);
              }
            }}
            placeholder="Message NEXORA AI... (Shift+Enter for new line)"
            className="flex-1 resize-none rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F19] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <button
            type="submit"
            disabled={busy || !input.trim()}
            aria-label="Send message"
            className="h-11 px-4 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 disabled:opacity-50 inline-flex items-center gap-2 shrink-0"
          >
            <Send className="w-4 h-4" />
            <span className="hidden sm:inline">Send</span>
          </button>
        </form>
      </section>
    </div>
  );
};
