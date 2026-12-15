import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Briefcase,
  FolderKanban,
  Image as ImageIcon,
  LifeBuoy,
  MessageSquare,
  PenTool,
  ShieldAlert,
  Video,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { apiFetch } from '../lib/api.ts';
import type { Conversation, SavedProject } from '../types/nexora.ts';

interface DashboardHomeProps {
  onNavigate: (path: string) => void;
}

export const DashboardHome: React.FC<DashboardHomeProps> = ({ onNavigate }) => {
  const { user, usage, bootstrap, refreshUser, refreshUsage } = useAuth();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [projects, setProjects] = useState<SavedProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [verifying, setVerifying] = useState(false);

  useEffect(() => {
    void refreshUsage();
    let mounted = true;
    (async () => {
      try {
        const [cRes, pRes] = await Promise.all([
          apiFetch<{ conversations: Conversation[] }>('/api/conversations'),
          apiFetch<{ projects: SavedProject[] }>('/api/projects'),
        ]);
        if (mounted) {
          setConversations(cRes.conversations.slice(0, 4));
          setProjects(pRes.projects.slice(0, 4));
        }
      } catch {
        // ignore
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [refreshUsage]);

  const handleVerifyEmail = async () => {
    setVerifying(true);
    try {
      await apiFetch('/api/auth/verify-email', { method: 'POST' });
      await refreshUser();
    } finally {
      setVerifying(false);
    }
  };

  const limits = usage?.limits || { chat: 20, writer: 10, study: 15, photo: 3, video: 0, productivity: 15 };
  const used = usage?.record.toolUsage || { chat: 0, writer: 0, study: 0, photo: 0, video: 0, productivity: 0 };

  const creditItems = [
    { label: 'AI Chat', used: used.chat, limit: limits.chat, path: '/app/chat' },
    { label: 'Content Writer', used: used.writer, limit: limits.writer, path: '/app/writer' },
    { label: 'Study Assistant', used: used.study, limit: limits.study, path: '/app/study' },
    { label: 'Photo Studio', used: used.photo, limit: limits.photo, path: '/app/photo' },
    { label: 'Productivity', used: used.productivity, limit: limits.productivity, path: '/app/productivity' },
  ];

  const studios = [
    { title: 'Universal AI Chat', desc: 'Streaming Gemini dialogue with multi-thread history.', icon: MessageSquare, path: '/app/chat' },
    { title: 'AI Content Writer', desc: '14 templates for scripts, blogs, SEO, emails, and copy.', icon: PenTool, path: '/app/writer' },
    { title: 'AI Study Assistant', desc: 'Notes, flashcards, quizzes, and document Q&A.', icon: BookOpen, path: '/app/study' },
    { title: 'AI Photo Studio', desc: 'Crop, resize, compress, enhance, and background keying.', icon: ImageIcon, path: '/app/photo' },
    { title: 'AI Video Studio', desc: 'Script, title, and caption suite + provider adapter.', icon: Video, path: '/app/video' },
    { title: 'Productivity Tools', desc: '11 creator, career, and project planning assistants.', icon: Briefcase, path: '/app/productivity' },
  ];

  return (
    <div className="space-y-8">
      {/* Welcome Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            Welcome back, {user?.displayName}
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Free Plan · Daily reset timezone: <span className="font-mono">{usage?.timezone || 'UTC'}</span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate('/app/chat')}
            className="px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 transition-colors whitespace-nowrap"
          >
            New AI Chat
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/app/support')}
            className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            Contact Support
          </button>
        </div>
      </div>

      {/* Email verification prompt */}
      {user && !user.emailVerified && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-sm text-amber-800 dark:text-amber-200">
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
            <span>Your email ({user.email}) is not marked verified yet. Confirm verification to enable full account alerts.</span>
          </div>
          <button
            type="button"
            disabled={verifying}
            onClick={() => void handleVerifyEmail()}
            className="px-3.5 py-1.5 rounded-lg bg-amber-600 text-white text-xs font-medium hover:bg-amber-700 whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            {verifying ? 'Verifying...' : 'Verify Email Now'}
          </button>
        </div>
      )}

      {/* Active Announcement */}
      {bootstrap?.announcements[0] && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <span className="text-xs font-semibold text-blue-600 dark:text-blue-400">Announcement · {bootstrap.announcements[0].title}</span>
            <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-300">{bootstrap.announcements[0].content}</p>
          </div>
        </div>
      )}

      {/* Remaining Daily Credits Strip */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Remaining Daily Credits</h3>
          <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
            Total today: {usage?.record.totalRequests ?? 0} requests
          </span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {creditItems.map((item) => {
            const remaining = Math.max(0, item.limit - item.used);
            const pct = item.limit > 0 ? Math.min(100, Math.round((item.used / item.limit) * 100)) : 0;
            return (
              <button
                key={item.label}
                type="button"
                onClick={() => onNavigate(item.path)}
                className="text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 hover:border-blue-500/50 transition-colors"
              >
                <div className="text-xs text-slate-500 dark:text-slate-400">{item.label}</div>
                <div className="mt-2 font-mono text-xl font-bold tabular-nums text-slate-900 dark:text-white">
                  {user?.role === 'admin' ? '∞' : remaining}
                  <span className="text-xs font-normal text-slate-400"> / {item.limit}</span>
                </div>
                <div className="mt-2.5 h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                  <div className="h-full bg-blue-600 dark:bg-blue-500" style={{ width: `${pct}%` }} />
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Available AI Studios */}
      <section className="space-y-3">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-white">AI Studios</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {studios.map((studio) => (
            <button
              key={studio.path}
              type="button"
              onClick={() => onNavigate(studio.path)}
              className="text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 hover:border-blue-500/60 transition-colors flex flex-col justify-between group"
            >
              <div>
                <studio.icon className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                <h4 className="mt-3 font-display text-base font-semibold text-slate-900 dark:text-white">{studio.title}</h4>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">{studio.desc}</p>
              </div>
              <div className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400">
                <span>Launch</span>
                <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Recent Conversations & Saved Projects */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Recent Conversations</h3>
            <button type="button" onClick={() => onNavigate('/app/chat')} className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline">
              View all
            </button>
          </div>
          {loading ? (
            <div className="space-y-2.5">
              <div className="h-10 rounded-lg bg-slate-100 dark:bg-slate-800/60 animate-pulse" />
              <div className="h-10 rounded-lg bg-slate-100 dark:bg-slate-800/60 animate-pulse" />
            </div>
          ) : conversations.length === 0 ? (
            <div className="py-6 text-center space-y-2">
              <p className="text-xs text-slate-500 dark:text-slate-400">No conversations yet.</p>
              <button
                type="button"
                onClick={() => onNavigate('/app/chat')}
                className="px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-slate-800 text-white text-xs font-medium"
              >
                Start First Conversation
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {conversations.map((c) => (
                <button
                  key={c.conversationId}
                  type="button"
                  onClick={() => onNavigate(`/app/chat?id=${c.conversationId}`)}
                  className="w-full py-3 text-left flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/40 px-2 rounded-lg"
                >
                  <span className="text-sm font-medium text-slate-800 dark:text-slate-200 truncate">{c.title}</span>
                  <span className="text-xs font-mono tabular-nums text-slate-400 shrink-0">{c.messageCount} msgs</span>
                </button>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Saved Projects</h3>
            <button type="button" onClick={() => onNavigate('/app/projects')} className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline">
              Open library
            </button>
          </div>
          {loading ? (
            <div className="space-y-2.5">
              <div className="h-10 rounded-lg bg-slate-100 dark:bg-slate-800/60 animate-pulse" />
              <div className="h-10 rounded-lg bg-slate-100 dark:bg-slate-800/60 animate-pulse" />
            </div>
          ) : projects.length === 0 ? (
            <div className="py-6 text-center space-y-2">
              <FolderKanban className="w-5 h-5 text-slate-400 mx-auto" />
              <p className="text-xs text-slate-500 dark:text-slate-400">Saved drafts, study notes, and edited photos appear here.</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {projects.map((p) => (
                <button
                  key={p.projectId}
                  type="button"
                  onClick={() => onNavigate('/app/projects')}
                  className="w-full py-3 text-left flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/40 px-2 rounded-lg"
                >
                  <span className="text-sm font-medium text-slate-800 dark:text-slate-200 truncate">{p.title}</span>
                  <span className="text-xs text-slate-400 shrink-0">{p.type}</span>
                </button>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Quick Support Notice */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <LifeBuoy className="w-5 h-5 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
          <div>
            <h4 className="text-sm font-semibold text-slate-900 dark:text-white">Human Support & Ticketing</h4>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              {bootstrap?.settings.humanSupportOnline
                ? 'Human support agents are currently marked online for ticket responses.'
                : 'No human agent is currently live online — submitted tickets are queued for review.'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('/app/support')}
          className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
        >
          Open Support Center
        </button>
      </div>
    </div>
  );
};
