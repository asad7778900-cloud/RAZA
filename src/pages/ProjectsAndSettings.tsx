import React, { useEffect, useState } from 'react';
import { Check, Copy, Download, Search, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { useTheme } from '../context/ThemeContext.tsx';
import { apiFetch } from '../lib/api.ts';
import type { SavedProject } from '../types/nexora.ts';

export const SavedProjectsPage: React.FC = () => {
  const [projects, setProjects] = useState<SavedProject[]>([]);
  const [filter, setFilter] = useState<'all' | 'writer' | 'study' | 'photo' | 'video' | 'productivity'>('all');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<SavedProject | null>(null);
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ projects: SavedProject[] }>('/api/projects');
      setProjects(res.projects);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const handleDelete = async (id: string) => {
    await apiFetch(`/api/projects/${id}`, { method: 'DELETE' });
    if (selected?.projectId === id) setSelected(null);
    await load();
  };

  const filtered = projects.filter(
    (p) =>
      (filter === 'all' || p.type === filter) &&
      (p.title.toLowerCase().includes(query.toLowerCase()) || p.content.toLowerCase().includes(query.toLowerCase())),
  );

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">Saved Projects</h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">All drafts, study guides, scripts, and exported photos saved to your account.</p>
      </div>

      <div className="flex flex-col sm:flex-row gap-3 justify-between">
        <div className="flex flex-wrap gap-1.5">
          {(['all', 'writer', 'study', 'photo', 'video', 'productivity'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setFilter(t)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium capitalize border ${
                filter === t
                  ? 'border-blue-600 bg-blue-600/10 text-blue-600 dark:text-blue-400'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] text-slate-600 dark:text-slate-300'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter projects..."
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111827] pl-8 pr-3 py-1.5 text-xs"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] divide-y divide-slate-200 dark:divide-slate-800 max-h-[560px] overflow-y-auto">
          {loading ? (
            <div className="p-6 text-xs text-slate-500">Loading saved projects...</div>
          ) : filtered.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
              No saved projects match this filter. Save outputs from any AI studio to see them here.
            </div>
          ) : (
            filtered.map((p) => (
              <div
                key={p.projectId}
                className={`p-4 flex items-center justify-between gap-3 ${
                  selected?.projectId === p.projectId ? 'bg-blue-600/5' : ''
                }`}
              >
                <button type="button" onClick={() => setSelected(p)} className="flex-1 text-left min-w-0">
                  <div className="text-sm font-medium text-slate-900 dark:text-white truncate">{p.title}</div>
                  <div className="mt-1 text-[11px] text-slate-500 font-mono">
                    {p.type} · {new Date(p.updatedAt).toLocaleDateString()}
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => void handleDelete(p.projectId)}
                  aria-label="Delete project"
                  className="p-2 text-slate-400 hover:text-red-500 shrink-0"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))
          )}
        </div>

        <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5">
          {!selected ? (
            <div className="py-20 text-center text-sm text-slate-500 dark:text-slate-400">
              Select a saved project to inspect, copy, or download.
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">{selected.title}</h3>
                  <p className="text-xs font-mono text-slate-400">
                    {selected.type} · {selected.toolId} · {new Date(selected.updatedAt).toLocaleString()}
                  </p>
                </div>
                {selected.type === 'photo' && selected.content.startsWith('data:image/') ? (
                  <a
                    href={selected.content}
                    download={`${selected.title.replace(/[^a-z0-9]/gi, '_')}.jpg`}
                    className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-medium inline-flex items-center gap-1.5 shrink-0"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download</span>
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard?.writeText(selected.content);
                      setCopied(true);
                      setTimeout(() => setCopied(false), 1500);
                    }}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium inline-flex items-center gap-1.5 shrink-0"
                  >
                    {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copied ? 'Copied' : 'Copy'}</span>
                  </button>
                )}
              </div>

              {selected.type === 'photo' && selected.content.startsWith('data:image/') ? (
                <img src={selected.content} alt={selected.title} className="max-h-[420px] rounded-lg border border-slate-200 dark:border-slate-800" referrerPolicy="no-referrer" />
              ) : (
                <pre className="whitespace-pre-wrap font-sans text-sm text-slate-800 dark:text-slate-200 bg-slate-50 dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800 rounded-lg p-4 max-h-[460px] overflow-y-auto leading-relaxed">
                  {selected.content}
                </pre>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export const AccountSettingsPage: React.FC<{ onNavigate: (path: string) => void }> = ({ onNavigate }) => {
  const { user, refreshUser, logout } = useAuth();
  const { theme, setTheme } = useTheme();
  const [displayName, setDisplayName] = useState(user?.displayName || '');
  const [photoURL, setPhotoURL] = useState(user?.photoURL || '');
  const [timezone, setTimezone] = useState(user?.preferences?.timezone || 'UTC');
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  // Deletion state
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteConfirmMode, setDeleteConfirmMode] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setNotice('');
    setError('');
    try {
      await apiFetch('/api/account/profile', {
        method: 'PATCH',
        body: JSON.stringify({
          displayName,
          photoURL,
          preferences: { theme, timezone },
        }),
      });
      await refreshUser();
      setNotice('Profile preferences saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleAvatarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 100 * 1024) {
      setError('Profile picture upload must be under 100 KB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setPhotoURL(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleDeleteAccount = async (immediate: boolean) => {
    setDeleteBusy(true);
    setError('');
    try {
      await apiFetch('/api/account/delete-request', {
        method: 'POST',
        body: JSON.stringify({ password: deletePassword, immediate }),
      });
      await logout();
      onNavigate('/');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Password confirmation failed.');
    } finally {
      setDeleteBusy(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-8">
      <div>
        <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">Account Settings</h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Manage your profile identity, theme preference, reset timezone, and account lifecycle.
        </p>
      </div>

      <form onSubmit={handleSave} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 space-y-5">
        {notice && <p className="text-xs text-emerald-600 dark:text-emerald-400">{notice}</p>}
        {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}

        <div className="flex items-center gap-4">
          {photoURL ? (
            <img src={photoURL} alt="Profile avatar" className="w-14 h-14 rounded-xl object-cover border border-slate-200 dark:border-slate-700" referrerPolicy="no-referrer" />
          ) : (
            <div className="w-14 h-14 rounded-xl bg-blue-600 text-white font-display text-xl font-bold flex items-center justify-center">
              {displayName.slice(0, 1).toUpperCase() || 'U'}
            </div>
          )}
          <div className="space-y-1">
            <label className="inline-block px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800">
              Upload Avatar (&le;100 KB)
              <input type="file" accept="image/png,image/jpeg,image/webp" onChange={handleAvatarUpload} className="hidden" />
            </label>
            <p className="text-[11px] text-slate-500">Or paste an HTTPS image URL below.</p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Display Name</label>
            <input
              type="text"
              required
              minLength={2}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F19] px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Email (read-only)</label>
            <input
              type="text"
              disabled
              value={user?.email || ''}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-[#0B0F19]/50 px-3 py-2 text-sm text-slate-500"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Profile Picture URL</label>
          <input
            type="text"
            value={photoURL}
            onChange={(e) => setPhotoURL(e.target.value)}
            placeholder="https://..."
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F19] px-3 py-2 text-xs font-mono"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Appearance</label>
            <select
              value={theme}
              onChange={(e) => setTheme(e.target.value as 'dark' | 'light')}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F19] px-3 py-2 text-sm"
            >
              <option value="dark">Dark Mode</option>
              <option value="light">Light Mode</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Daily Credit Timezone</label>
            <input
              type="text"
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F19] px-3 py-2 text-sm font-mono"
            />
          </div>
        </div>

        <div className="flex items-center justify-between pt-2">
          <span className="text-xs text-slate-500 font-mono">
            Role: {user?.role} · Email verified: {user?.emailVerified ? 'Yes' : 'No'}
          </span>
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </form>

      {/* Account Deletion */}
      <div className="rounded-xl border border-red-500/30 bg-white dark:bg-[#111827] p-6 space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-semibold text-red-600 dark:text-red-400">Delete Account</h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
              Submit an account deletion request or permanently purge your conversations, projects, and profile data.
            </p>
          </div>
          {!deleteConfirmMode && (
            <button
              type="button"
              onClick={() => setDeleteConfirmMode(true)}
              className="px-3.5 py-2 rounded-lg border border-red-500/40 text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-500/10 whitespace-nowrap"
            >
              Request Deletion
            </button>
          )}
        </div>

        {deleteConfirmMode && (
          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-3">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Confirm your current password to proceed
            </label>
            <input
              type="password"
              value={deletePassword}
              onChange={(e) => setDeletePassword(e.target.value)}
              placeholder="Enter password"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F19] px-3 py-2 text-sm"
            />
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={deleteBusy || !deletePassword}
                onClick={() => void handleDeleteAccount(true)}
                className="px-3.5 py-2 rounded-lg bg-red-600 text-white text-xs font-medium hover:bg-red-700 disabled:opacity-50"
              >
                Permanently Delete Now
              </button>
              <button
                type="button"
                disabled={deleteBusy || !deletePassword}
                onClick={() => void handleDeleteAccount(false)}
                className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium"
              >
                Mark for Deletion Review
              </button>
              <button
                type="button"
                onClick={() => setDeleteConfirmMode(false)}
                className="px-3.5 py-2 text-xs text-slate-500"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
