import React, { useCallback, useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { apiFetch } from '../lib/api.ts';
import type {
  Announcement,
  AuditLog,
  FaqItem,
  PlatformSettings,
  ProviderStatus,
  PublicUser,
  SupportTicket,
  TicketPriority,
  TicketStatus,
  UserRole,
} from '../types/nexora.ts';

interface AdminOverview {
  totalUsers: number;
  activeUsers: number;
  newRegistrations7d: number;
  totalAiRequests: number;
  dailyUsage: number;
  monthlyUsage: number;
  failedAiRequests: number;
  storageKb: number;
  estimatedApiCostUsd: number;
  openTickets: number;
  totalProjects: number;
  totalConversations: number;
  providers: ProviderStatus;
}

export const AdminDashboard: React.FC = () => {
  const { user, refreshBootstrap } = useAuth();
  const [tab, setTab] = useState<'overview' | 'users' | 'ai' | 'support' | 'platform'>('overview');
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [users, setUsers] = useState<PublicUser[]>([]);
  const [userSearch, setUserSearch] = useState('');
  const [settings, setSettings] = useState<PlatformSettings | null>(null);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [faqs, setFaqs] = useState<FaqItem[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  // New announcement & FAQ forms
  const [annTitle, setAnnTitle] = useState('');
  const [annContent, setAnnContent] = useState('');
  const [faqQ, setFaqQ] = useState('');
  const [faqA, setFaqA] = useState('');
  const [faqCat, setFaqCat] = useState('General');

  const loadAll = useCallback(async () => {
    try {
      const [ovRes, uRes, aiRes, tRes, annRes, logRes, pubRes] = await Promise.all([
        apiFetch<AdminOverview>('/api/admin/overview'),
        apiFetch<{ users: PublicUser[] }>('/api/admin/users'),
        apiFetch<{ settings: PlatformSettings }>('/api/admin/ai-config'),
        apiFetch<{ tickets: SupportTicket[] }>('/api/support/tickets'),
        apiFetch<{ announcements: Announcement[] }>('/api/admin/announcements'),
        apiFetch<{ logs: AuditLog[] }>('/api/admin/audit-logs'),
        apiFetch<{ faqs: FaqItem[] }>('/api/public/bootstrap'),
      ]);
      setOverview(ovRes);
      setUsers(uRes.users);
      setSettings(aiRes.settings);
      setTickets(tRes.tickets);
      setAnnouncements(annRes.announcements);
      setAuditLogs(logRes.logs);
      setFaqs(pubRes.faqs);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load admin data.');
    }
  }, []);

  useEffect(() => {
    if (user?.role === 'admin') {
      void loadAll();
    }
  }, [user?.role, loadAll]);

  if (user?.role !== 'admin') {
    return (
      <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-6 max-w-lg">
        <h2 className="font-display text-lg font-bold text-red-600 dark:text-red-300">Access Restricted</h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
          Administrator privileges verified on the server are required to access this console.
        </p>
      </div>
    );
  }

  const updateUser = async (uid: string, patch: { role?: UserRole; status?: 'active' | 'suspended'; customLimits?: Record<string, number> }) => {
    setNotice('');
    await apiFetch(`/api/admin/users/${uid}`, { method: 'PATCH', body: JSON.stringify(patch) });
    setNotice('User record updated.');
    await loadAll();
  };

  const saveSettings = async (patch: Partial<PlatformSettings>) => {
    setNotice('');
    const res = await apiFetch<{ settings: PlatformSettings }>('/api/admin/ai-config', {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
    setSettings(res.settings);
    setNotice('Platform configuration saved.');
    await Promise.all([loadAll(), refreshBootstrap()]);
  };

  const updateTicket = async (id: string, patch: { assignedAgentUid?: string; priority?: TicketPriority; status?: TicketStatus }) => {
    await apiFetch(`/api/admin/tickets/${id}`, { method: 'PATCH', body: JSON.stringify(patch) });
    await loadAll();
  };

  const createAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/admin/announcements', {
      method: 'POST',
      body: JSON.stringify({ title: annTitle, content: annContent }),
    });
    setAnnTitle('');
    setAnnContent('');
    await Promise.all([loadAll(), refreshBootstrap()]);
  };

  const createFaq = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/admin/faqs', {
      method: 'POST',
      body: JSON.stringify({ question: faqQ, answer: faqA, category: faqCat }),
    });
    setFaqQ('');
    setFaqA('');
    await Promise.all([loadAll(), refreshBootstrap()]);
  };

  const staffUsers = users.filter((u) => u.role === 'admin' || u.role === 'support_agent');
  const filteredUsers = users.filter(
    (u) =>
      u.email.toLowerCase().includes(userSearch.toLowerCase()) ||
      u.displayName.toLowerCase().includes(userSearch.toLowerCase()),
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">Admin Control Panel</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Server-verified RBAC console for user governance, AI limits, support routing, and audit logs.
          </p>
        </div>
        {notice && <span className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">{notice}</span>}
      </div>

      {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}

      <div className="flex flex-wrap gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-[#111827] border border-slate-200 dark:border-slate-800">
        {[
          { id: 'overview', label: 'Overview' },
          { id: 'users', label: `Users (${users.length})` },
          { id: 'ai', label: 'AI & Quotas' },
          { id: 'support', label: `Support (${tickets.length})` },
          { id: 'platform', label: 'Platform & Audit' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id as typeof tab)}
            className={`px-3.5 py-2 rounded-lg text-xs font-medium ${
              tab === t.id ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'overview' && overview && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          {[
            ['Total Users', overview.totalUsers],
            ['Active Users', overview.activeUsers],
            ['New Users (7d)', overview.newRegistrations7d],
            ['Total AI Requests', overview.totalAiRequests],
            ['Daily Usage', overview.dailyUsage],
            ['Monthly Usage', overview.monthlyUsage],
            ['Failed AI Requests', overview.failedAiRequests],
            ['Storage Used', `${overview.storageKb} KB`],
            ['Est. API Cost', `$${overview.estimatedApiCostUsd}`],
            ['Open Tickets', overview.openTickets],
          ].map(([label, val]) => (
            <div key={String(label)} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4">
              <div className="text-xs text-slate-500 dark:text-slate-400">{label}</div>
              <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-white">{val}</div>
            </div>
          ))}
        </div>
      )}

      {tab === 'users' && (
        <div className="space-y-4">
          <input
            type="search"
            value={userSearch}
            onChange={(e) => setUserSearch(e.target.value)}
            placeholder="Search users by name or email..."
            className="w-full sm:w-80 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111827] px-3.5 py-2 text-xs"
          />
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                <tr>
                  <th className="p-3.5">User</th>
                  <th className="p-3.5">Role</th>
                  <th className="p-3.5">Status</th>
                  <th className="p-3.5">Joined</th>
                  <th className="p-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {filteredUsers.map((u) => (
                  <tr key={u.uid}>
                    <td className="p-3.5">
                      <div className="font-medium text-slate-900 dark:text-white">{u.displayName}</div>
                      <div className="text-slate-500">{u.email}</div>
                    </td>
                    <td className="p-3.5">
                      <select
                        value={u.role}
                        disabled={u.uid === user.uid}
                        onChange={(e) => void updateUser(u.uid, { role: e.target.value as UserRole })}
                        className="rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F19] px-2 py-1 text-xs"
                      >
                        <option value="user">user</option>
                        <option value="support_agent">support_agent</option>
                        <option value="admin">admin</option>
                      </select>
                    </td>
                    <td className="p-3.5 font-mono">{u.status}</td>
                    <td className="p-3.5 font-mono tabular-nums text-slate-500">{new Date(u.createdAt).toLocaleDateString()}</td>
                    <td className="p-3.5 text-right space-x-2">
                      {u.uid !== user.uid && (
                        <button
                          type="button"
                          onClick={() => void updateUser(u.uid, { status: u.status === 'active' ? 'suspended' : 'active' })}
                          className="px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 text-xs hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          {u.status === 'active' ? 'Suspend' : 'Restore'}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void updateUser(u.uid, { customLimits: { chat: 50, writer: 25 } })}
                        className="px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 text-xs hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        Boost Limits
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'ai' && settings && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-4">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Daily Usage Limits</h3>
            <div className="grid grid-cols-2 gap-3">
              {(['chat', 'writer', 'study', 'photo', 'productivity', 'video'] as const).map((k) => (
                <div key={k}>
                  <label className="block text-xs text-slate-600 dark:text-slate-400 capitalize mb-1">{k} / day</label>
                  <input
                    type="number"
                    min={0}
                    value={settings.dailyLimits[k]}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        dailyLimits: { ...settings.dailyLimits, [k]: Number(e.target.value) },
                      })
                    }
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F19] px-3 py-2 text-xs font-mono tabular-nums"
                  />
                </div>
              ))}
            </div>
            <div>
              <label className="block text-xs text-slate-600 dark:text-slate-400 mb-1">Reset Timezone</label>
              <input
                type="text"
                value={settings.timezone}
                onChange={(e) => setSettings({ ...settings, timezone: e.target.value })}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F19] px-3 py-2 text-xs font-mono"
              />
            </div>
            <button
              type="button"
              onClick={() => void saveSettings({ dailyLimits: settings.dailyLimits, timezone: settings.timezone })}
              className="px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700"
            >
              Save Quotas
            </button>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-4">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Tool & Provider Switches</h3>
            <div className="space-y-2.5 text-xs">
              {Object.entries(settings.enabledTools).map(([toolKey, enabled]) => (
                <label key={toolKey} className="flex items-center justify-between py-1 cursor-pointer">
                  <span className="capitalize text-slate-700 dark:text-slate-300">Enable {toolKey}</span>
                  <input
                    type="checkbox"
                    checked={enabled}
                    onChange={(e) =>
                      void saveSettings({ enabledTools: { ...settings.enabledTools, [toolKey]: e.target.checked } })
                    }
                    className="accent-blue-600"
                  />
                </label>
              ))}
              <label className="flex items-center justify-between py-1 border-t border-slate-200 dark:border-slate-800 pt-3 cursor-pointer">
                <span>Cloud Image Provider Enabled</span>
                <input
                  type="checkbox"
                  checked={settings.imageProviderEnabled}
                  onChange={(e) => void saveSettings({ imageProviderEnabled: e.target.checked })}
                  className="accent-blue-600"
                />
              </label>
              <label className="flex items-center justify-between py-1 cursor-pointer">
                <span>Cloud Video Provider Enabled</span>
                <input
                  type="checkbox"
                  checked={settings.videoProviderEnabled}
                  onChange={(e) => void saveSettings({ videoProviderEnabled: e.target.checked })}
                  className="accent-blue-600"
                />
              </label>
              <label className="flex items-center justify-between py-1 cursor-pointer">
                <span>Human Support Agent Online</span>
                <input
                  type="checkbox"
                  checked={settings.humanSupportOnline}
                  onChange={(e) => void saveSettings({ humanSupportOnline: e.target.checked })}
                  className="accent-blue-600"
                />
              </label>
              <label className="flex items-center justify-between py-1 text-amber-600 dark:text-amber-400 cursor-pointer">
                <span>Maintenance Mode (Non-Admins Blocked)</span>
                <input
                  type="checkbox"
                  checked={settings.maintenanceMode}
                  onChange={(e) => void saveSettings({ maintenanceMode: e.target.checked })}
                  className="accent-amber-600"
                />
              </label>
            </div>
          </div>
        </div>
      )}

      {tab === 'support' && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
              <tr>
                <th className="p-3.5">Ticket</th>
                <th className="p-3.5">User</th>
                <th className="p-3.5">Priority</th>
                <th className="p-3.5">Status</th>
                <th className="p-3.5">Assigned Agent</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {tickets.map((t) => (
                <tr key={t.ticketId}>
                  <td className="p-3.5 font-medium text-slate-900 dark:text-white">{t.subject}</td>
                  <td className="p-3.5 text-slate-500">{t.ownerEmail}</td>
                  <td className="p-3.5">
                    <select
                      value={t.priority}
                      onChange={(e) => void updateTicket(t.ticketId, { priority: e.target.value as TicketPriority })}
                      className="rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F19] px-2 py-1 text-xs"
                    >
                      {(['Low', 'Normal', 'High', 'Urgent'] as const).map((p) => (
                        <option key={p} value={p}>{p}</option>
                      ))}
                    </select>
                  </td>
                  <td className="p-3.5">
                    <select
                      value={t.status}
                      onChange={(e) => void updateTicket(t.ticketId, { status: e.target.value as TicketStatus })}
                      className="rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F19] px-2 py-1 text-xs"
                    >
                      {(['Open', 'In Progress', 'Waiting for User', 'Resolved', 'Closed'] as const).map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </td>
                  <td className="p-3.5">
                    <select
                      value={t.assignedAgentUid || ''}
                      onChange={(e) => void updateTicket(t.ticketId, { assignedAgentUid: e.target.value })}
                      className="rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F19] px-2 py-1 text-xs"
                    >
                      <option value="">Unassigned</option>
                      {staffUsers.map((st) => (
                        <option key={st.uid} value={st.uid}>{st.displayName} ({st.role})</option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'platform' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Announcements */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-4">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Platform Announcements</h3>
              <form onSubmit={createAnnouncement} className="space-y-2.5">
                <input
                  type="text"
                  required
                  value={annTitle}
                  onChange={(e) => setAnnTitle(e.target.value)}
                  placeholder="Announcement title"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F19] px-3 py-2 text-xs"
                />
                <textarea
                  rows={2}
                  required
                  value={annContent}
                  onChange={(e) => setAnnContent(e.target.value)}
                  placeholder="Broadcast message..."
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F19] p-2.5 text-xs"
                />
                <button type="submit" className="px-3.5 py-2 rounded-lg bg-blue-600 text-white text-xs font-medium">
                  Publish Announcement
                </button>
              </form>
              <div className="divide-y divide-slate-200 dark:divide-slate-800">
                {announcements.map((a) => (
                  <div key={a.announcementId} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <div className="font-medium text-slate-900 dark:text-white truncate">{a.title}</div>
                      <div className="text-slate-500 truncate">{a.content}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        void apiFetch(`/api/admin/announcements/${a.announcementId}`, { method: 'DELETE' }).then(() => loadAll())
                      }
                      className="p-1.5 text-slate-400 hover:text-red-500"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* FAQs */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-4">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Manage Help Center FAQs</h3>
              <form onSubmit={createFaq} className="space-y-2.5">
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="text"
                    required
                    value={faqQ}
                    onChange={(e) => setFaqQ(e.target.value)}
                    placeholder="Question"
                    className="col-span-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F19] px-3 py-2 text-xs"
                  />
                  <input
                    type="text"
                    value={faqCat}
                    onChange={(e) => setFaqCat(e.target.value)}
                    placeholder="Category"
                    className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F19] px-3 py-2 text-xs"
                  />
                </div>
                <textarea
                  rows={2}
                  required
                  value={faqA}
                  onChange={(e) => setFaqA(e.target.value)}
                  placeholder="Answer"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F19] p-2.5 text-xs"
                />
                <button type="submit" className="px-3.5 py-2 rounded-lg bg-blue-600 text-white text-xs font-medium">
                  Add FAQ
                </button>
              </form>
              <div className="divide-y divide-slate-200 dark:divide-slate-800 max-h-48 overflow-y-auto">
                {faqs.map((f) => (
                  <div key={f.faqId} className="py-2 flex items-center justify-between gap-2 text-xs">
                    <span className="truncate text-slate-800 dark:text-slate-200">{f.question}</span>
                    <button
                      type="button"
                      onClick={() => void apiFetch(`/api/admin/faqs/${f.faqId}`, { method: 'DELETE' }).then(() => loadAll())}
                      className="p-1 text-slate-400 hover:text-red-500"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Audit Logs */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-3">Admin Audit Logs</h3>
            <div className="max-h-64 overflow-y-auto divide-y divide-slate-200 dark:divide-slate-800 text-xs font-mono">
              {auditLogs.length === 0 ? (
                <p className="py-4 text-slate-500">No audit entries recorded yet.</p>
              ) : (
                auditLogs.map((log) => (
                  <div key={log.logId} className="py-2 flex flex-wrap items-center justify-between gap-2">
                    <span>
                      <strong className="text-blue-600 dark:text-blue-400">{log.action}</strong> · {log.actorEmail} → {log.target}
                      {log.details ? ` (${log.details})` : ''}
                    </span>
                    <span className="text-slate-400 tabular-nums">{new Date(log.timestamp).toLocaleString()}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
