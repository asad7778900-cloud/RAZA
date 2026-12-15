import React, { useCallback, useEffect, useState } from 'react';
import { Info, Lock, Plus, Send } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { apiFetch } from '../lib/api.ts';
import type { SupportMessage, SupportTicket, TicketPriority, TicketStatus } from '../types/nexora.ts';

export const SupportCenter: React.FC = () => {
  const { user, bootstrap, refreshNotifications } = useAuth();
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [activeTicket, setActiveTicket] = useState<SupportTicket | null>(null);
  const [messages, setMessages] = useState<SupportMessage[]>([]);
  const [showNew, setShowNew] = useState(false);

  // New ticket form
  const [subject, setSubject] = useState('');
  const [category, setCategory] = useState('Account & Access');
  const [priority, setPriority] = useState<TicketPriority>('Normal');
  const [message, setMessage] = useState('');
  const [attachmentName, setAttachmentName] = useState('');
  const [attachmentType, setAttachmentType] = useState('');

  // Reply form
  const [replyText, setReplyText] = useState('');
  const [isInternalNote, setIsInternalNote] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const isStaff = user?.role === 'admin' || user?.role === 'support_agent';

  const loadTickets = useCallback(async () => {
    try {
      const res = await apiFetch<{ tickets: SupportTicket[] }>('/api/support/tickets');
      setTickets(res.tickets);
      if (!activeTicket && res.tickets.length > 0) {
        setActiveTicket(res.tickets[0]);
      }
    } catch {
      // ignore
    }
  }, [activeTicket]);

  const loadThread = useCallback(async (ticketId: string) => {
    try {
      const res = await apiFetch<{ ticket: SupportTicket; messages: SupportMessage[] }>(
        `/api/support/tickets/${ticketId}/messages`,
      );
      setActiveTicket(res.ticket);
      setMessages(res.messages);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    void loadTickets();
  }, [loadTickets]);

  // Real-time thread synchronization while viewing a ticket
  useEffect(() => {
    if (!activeTicket) return;
    void loadThread(activeTicket.ticketId);
    const id = window.setInterval(() => {
      void loadThread(activeTicket.ticketId);
    }, 5000);
    return () => window.clearInterval(id);
  }, [activeTicket?.ticketId, loadThread]);

  const handleAttachment = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setError('Attachment must be 5 MB or smaller.');
      return;
    }
    setAttachmentName(file.name);
    setAttachmentType(file.type || 'application/octet-stream');
    setError('');
  };

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const res = await apiFetch<{ ticket: SupportTicket }>('/api/support/tickets', {
        method: 'POST',
        body: JSON.stringify({ subject, category, priority, message, attachmentName, attachmentType }),
      });
      setSubject('');
      setMessage('');
      setAttachmentName('');
      setAttachmentType('');
      setShowNew(false);
      await loadTickets();
      setActiveTicket(res.ticket);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create ticket.');
    } finally {
      setBusy(false);
    }
  };

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTicket || !replyText.trim()) return;
    setBusy(true);
    setError('');
    try {
      await apiFetch(`/api/support/tickets/${activeTicket.ticketId}/messages`, {
        method: 'POST',
        body: JSON.stringify({ message: replyText, isInternalNote }),
      });
      setReplyText('');
      setIsInternalNote(false);
      await Promise.all([loadThread(activeTicket.ticketId), loadTickets(), refreshNotifications()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send reply.');
    } finally {
      setBusy(false);
    }
  };

  const handleStatusChange = async (status: TicketStatus) => {
    if (!activeTicket) return;
    await apiFetch(`/api/support/tickets/${activeTicket.ticketId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    await Promise.all([loadThread(activeTicket.ticketId), loadTickets()]);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">Live Customer Support</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Human support ticket desk — separate from automated Gemini AI Chat.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowNew((v) => !v)}
          className="px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700 inline-flex items-center gap-1.5 self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>{showNew ? 'Cancel' : 'New Support Ticket'}</span>
        </button>
      </div>

      {/* Honest Human Availability Banner */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-300">
        <Info className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
        <span>
          <strong>Agent Availability:</strong>{' '}
          {bootstrap?.settings.humanSupportOnline
            ? 'Human support staff are currently online and actively monitoring tickets.'
            : 'No human agent is currently marked online. Your ticket is saved and queued for human agent review.'}
        </span>
      </div>

      {showNew && (
        <form onSubmit={handleCreateTicket} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-4">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Submit a Support Ticket</h3>
          {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-1">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F19] px-3 py-2 text-xs"
              >
                <option value="Account & Access">Account & Access</option>
                <option value="AI Tools & Limits">AI Tools & Limits</option>
                <option value="Bug Report">Bug Report</option>
                <option value="Privacy & Deletion">Privacy & Deletion</option>
                <option value="General">General</option>
              </select>
            </div>
            <div className="sm:col-span-1">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Priority</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as TicketPriority)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F19] px-3 py-2 text-xs"
              >
                {(['Low', 'Normal', 'High', 'Urgent'] as const).map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-1">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Attachment (optional)</label>
              <input type="file" onChange={handleAttachment} className="text-xs text-slate-500 w-full" />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Subject</label>
            <input
              type="text"
              required
              minLength={4}
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Brief summary of your issue"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F19] px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Message</label>
            <textarea
              required
              minLength={10}
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Include steps, browser info, or context..."
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F19] p-3 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={busy}
            className="px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700 disabled:opacity-50"
          >
            {busy ? 'Submitting...' : 'Submit Ticket'}
          </button>
        </form>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 min-h-[460px]">
        {/* Ticket List */}
        <div className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] divide-y divide-slate-200 dark:divide-slate-800 overflow-y-auto max-h-[540px]">
          {tickets.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
              No support tickets yet. Create one if you need help from a human agent.
            </div>
          ) : (
            tickets.map((t) => (
              <button
                key={t.ticketId}
                type="button"
                onClick={() => setActiveTicket(t)}
                className={`w-full text-left p-4 hover:bg-slate-50 dark:hover:bg-slate-800/40 ${
                  activeTicket?.ticketId === t.ticketId ? 'bg-blue-600/5' : ''
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium text-slate-900 dark:text-white truncate">{t.subject}</span>
                  <span className="text-[11px] font-mono text-blue-600 dark:text-blue-400 shrink-0">{t.status}</span>
                </div>
                <div className="mt-1 text-[11px] text-slate-500">
                  {t.category} · {t.priority} {isStaff ? `· ${t.ownerEmail}` : ''}
                </div>
              </button>
            ))
          )}
        </div>

        {/* Thread View */}
        <div className="lg:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] flex flex-col overflow-hidden">
          {!activeTicket ? (
            <div className="flex-1 flex items-center justify-center p-8 text-sm text-slate-500 dark:text-slate-400">
              Select a ticket to view messages and replies.
            </div>
          ) : (
            <>
              <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{activeTicket.subject}</h3>
                  <p className="text-xs text-slate-500 font-mono">
                    {activeTicket.category} · {activeTicket.priority} · Status: {activeTicket.status}
                  </p>
                </div>
                {isStaff && (
                  <select
                    value={activeTicket.status}
                    onChange={(e) => void handleStatusChange(e.target.value as TicketStatus)}
                    className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F19] px-2.5 py-1.5 text-xs"
                  >
                    {(['Open', 'In Progress', 'Waiting for User', 'Resolved', 'Closed'] as const).map((st) => (
                      <option key={st} value={st}>{st}</option>
                    ))}
                  </select>
                )}
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-3 max-h-[360px]">
                {messages.map((m) => (
                  <div
                    key={m.messageId}
                    className={`rounded-lg p-3.5 text-sm border ${
                      m.isInternalNote
                        ? 'border-amber-500/40 bg-amber-500/10'
                        : m.senderUid === user?.uid
                          ? 'border-blue-600/20 bg-blue-600/5'
                          : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0F19]'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs text-slate-500 mb-1.5">
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        {m.senderName} ({m.senderRole})
                        {m.isInternalNote && ' · Internal Staff Note'}
                      </span>
                      <span className="font-mono tabular-nums">{new Date(m.createdAt).toLocaleString()}</span>
                    </div>
                    <p className="whitespace-pre-wrap text-slate-800 dark:text-slate-200">{m.message}</p>
                    {m.attachmentName && (
                      <p className="mt-2 text-xs font-mono text-slate-500">Attachment: {m.attachmentName}</p>
                    )}
                  </div>
                ))}
              </div>

              <form onSubmit={handleSendReply} className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
                {isStaff && (
                  <label className="inline-flex items-center gap-2 text-xs text-amber-600 dark:text-amber-400 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isInternalNote}
                      onChange={(e) => setIsInternalNote(e.target.checked)}
                      className="accent-amber-600"
                    />
                    <Lock className="w-3.5 h-3.5" />
                    <span>Internal note (visible to support staff & admins only)</span>
                  </label>
                )}
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder="Write a reply..."
                    className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F19] px-3.5 py-2 text-sm"
                  />
                  <button
                    type="submit"
                    disabled={busy || !replyText.trim()}
                    className="px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700 disabled:opacity-50 inline-flex items-center gap-1.5"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Send</span>
                  </button>
                </div>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
