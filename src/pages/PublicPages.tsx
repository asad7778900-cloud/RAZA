import React, { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Briefcase,
  Check,
  ChevronDown,
  FileText,
  Image as ImageIcon,
  Layers,
  MessageSquare,
  Search,
  ShieldCheck,
  Video,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { apiFetch } from '../lib/api.ts';
import { PRODUCTIVITY_TOOLS, WRITER_TOOLS } from '../types/nexora.ts';

interface PublicPagesProps {
  path: string;
  onNavigate: (path: string) => void;
}

const HERO_IMG = '/src/assets/images/hero_nexora_workspace_1797259198608.jpg';
const PHOTO_IMG = '/src/assets/images/tool_photo_studio_1797259198480.jpg';
const VIDEO_IMG = '/src/assets/images/tool_video_studio_1797259198619.jpg';
const ABOUT_IMG = '/src/assets/images/about_team_studio_1797259198805.jpg';

const MediaFrame: React.FC<{ src: string; alt: string; className?: string }> = ({ src, alt, className = '' }) => {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <div className={`bg-gradient-to-br from-slate-900 via-[#151D33] to-indigo-950 flex items-center justify-center p-6 ${className}`}>
        <span className="text-xs text-slate-400">{alt}</span>
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`object-cover ${className}`}
    />
  );
};

export const PublicPages: React.FC<PublicPagesProps> = ({ path, onNavigate }) => {
  const { user, bootstrap } = useAuth();
  const [heroPrompt, setHeroPrompt] = useState('');
  const [openFaq, setOpenFaq] = useState<string | null>('faq-1');
  const [toolFilter, setToolFilter] = useState<'all' | 'chat' | 'writer' | 'study' | 'media' | 'productivity'>('all');
  const [faqQuery, setFaqQuery] = useState('');

  // Contact form state
  const [contactForm, setContactForm] = useState({ name: '', email: '', subject: '', message: '' });
  const [contactStatus, setContactStatus] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [contactBusy, setContactBusy] = useState(false);

  const handleHeroLaunch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = heroPrompt.trim();
    if (user) {
      onNavigate(q ? `/app/chat?q=${encodeURIComponent(q)}` : '/app/chat');
    } else {
      onNavigate(q ? `/register?next=${encodeURIComponent(`/app/chat?q=${encodeURIComponent(q)}`)}` : '/register');
    }
  };

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setContactBusy(true);
    setContactStatus(null);
    try {
      await apiFetch('/api/public/contact', {
        method: 'POST',
        body: JSON.stringify(contactForm),
      });
      setContactStatus({ type: 'ok', text: 'Your message has been logged for our team. Registered users can also track replies in Live Support.' });
      setContactForm({ name: '', email: '', subject: '', message: '' });
    } catch (err) {
      setContactStatus({ type: 'err', text: err instanceof Error ? err.message : 'Unable to send message.' });
    } finally {
      setContactBusy(false);
    }
  };

  const faqs = bootstrap?.faqs || [];
  const limits = bootstrap?.settings.dailyLimits || { chat: 20, writer: 10, study: 15, photo: 3, video: 0, productivity: 15 };

  if (path === '/features') {
    return (
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-16">
        <div className="max-w-3xl">
          <p className="text-xs font-medium text-blue-600 dark:text-blue-400">Platform Architecture</p>
          <h1 className="mt-2 font-display text-3xl sm:text-5xl font-bold tracking-tight text-balance text-slate-900 dark:text-white">
            One unified environment built for real daily execution.
          </h1>
          <p className="mt-4 text-base text-slate-600 dark:text-slate-300 leading-relaxed">
            NEXORA AI brings conversational reasoning, structured content creation, educational study workflows, browser-native photo engineering, video scripting, and customer support into one cohesive account.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[
            { num: '01', title: 'Universal AI Chat', desc: 'Streaming multi-turn Gemini workspace with persistent conversation threads, rename, pin, copy, and regenerate controls.' },
            { num: '02', title: '14 Content Writing Tools', desc: 'From YouTube scripts and SEO metadata to product copy and summarizers with customizable tone, length, and saved documents.' },
            { num: '03', title: 'Study & Document Workspace', desc: 'Interactive quizzes, flashcards, vocabulary breakdowns, and document-grounded Q&A designed to build real mastery.' },
            { num: '04', title: 'Browser Photo Studio', desc: 'Instant client-side crop, resize, JPEG/WebP compression, color enhancement, and alpha background keying with saved project history.' },
            { num: '05', title: 'Video Pre-Production & Adapter', desc: 'Gemini-powered scripts, titles, captions, and descriptions paired with an honest provider-independent video generation adapter.' },
            { num: '06', title: 'Role-Secured Operations', desc: 'Server-enforced daily usage allowances, real-time support tickets, audit logs, and protected admin controls.' },
          ].map((item) => (
            <div key={item.num} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6">
              <div className="font-mono text-xs text-blue-600 dark:text-blue-400">{item.num}</div>
              <h2 className="mt-3 font-display text-lg font-semibold text-slate-900 dark:text-white">{item.title}</h2>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>
    );
  }

  if (path === '/tools') {
    const categories = [
      { id: 'all', label: 'All Tools' },
      { id: 'chat', label: 'Chat' },
      { id: 'writer', label: 'Content Writer (14)' },
      { id: 'study', label: 'Study Assistant' },
      { id: 'media', label: 'Photo & Video' },
      { id: 'productivity', label: 'Productivity (11)' },
    ] as const;

    return (
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-10">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="max-w-2xl">
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white text-balance">
              NEXORA AI Tool Directory
            </h1>
            <p className="mt-3 text-base text-slate-600 dark:text-slate-300">
              Every module shares your saved projects library, notification feed, and server-verified daily allowance.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate(user ? '/app' : '/register')}
            className="px-4 py-2.5 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0 self-start"
          >
            {user ? 'Launch Workspace' : 'Start Free Account'}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 p-1.5 rounded-xl bg-slate-100 dark:bg-[#111827] border border-slate-200 dark:border-slate-800">
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setToolFilter(cat.id)}
              className={`px-3.5 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                toolFilter === cat.id
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {(toolFilter === 'all' || toolFilter === 'chat') && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 flex flex-col justify-between">
              <div>
                <div className="text-xs text-slate-500 dark:text-slate-400">Reasoning · Streaming</div>
                <h3 className="mt-2 font-display text-lg font-semibold text-slate-900 dark:text-white">Universal AI Chat</h3>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">Multi-conversation streaming assistant with history, regeneration, and copy actions.</p>
              </div>
              <button type="button" onClick={() => onNavigate(user ? '/app/chat' : '/register')} className="mt-5 text-sm font-medium text-blue-600 dark:text-blue-400 inline-flex items-center gap-1.5 hover:underline">
                <span>Open Chat</span><ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}

          {(toolFilter === 'all' || toolFilter === 'writer') && WRITER_TOOLS.map((t) => (
            <div key={t.id} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 flex flex-col justify-between">
              <div>
                <div className="text-xs text-slate-500 dark:text-slate-400">Content Writer · Gemini</div>
                <h3 className="mt-2 font-display text-base font-semibold text-slate-900 dark:text-white">{t.name}</h3>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">{t.description}</p>
              </div>
              <button type="button" onClick={() => onNavigate(user ? `/app/writer?tool=${t.id}` : '/register')} className="mt-5 text-sm font-medium text-blue-600 dark:text-blue-400 inline-flex items-center gap-1.5 hover:underline">
                <span>Open Writer</span><ArrowRight className="w-4 h-4" />
              </button>
            </div>
          ))}

          {(toolFilter === 'all' || toolFilter === 'study') && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 flex flex-col justify-between">
              <div>
                <div className="text-xs text-slate-500 dark:text-slate-400">Education · 9 Modes</div>
                <h3 className="mt-2 font-display text-lg font-semibold text-slate-900 dark:text-white">AI Study Assistant</h3>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">Topic explanations, study notes, quizzes, flashcards, vocabulary, and uploaded document Q&A.</p>
              </div>
              <button type="button" onClick={() => onNavigate(user ? '/app/study' : '/register')} className="mt-5 text-sm font-medium text-blue-600 dark:text-blue-400 inline-flex items-center gap-1.5 hover:underline">
                <span>Open Study Studio</span><ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}

          {(toolFilter === 'all' || toolFilter === 'media') && (
            <>
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 flex flex-col justify-between">
                <div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">Media · Canvas + Adapter</div>
                  <h3 className="mt-2 font-display text-lg font-semibold text-slate-900 dark:text-white">AI Photo Studio</h3>
                  <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">Crop, resize, compress, enhance, and remove backgrounds locally with cloud provider adapter readiness.</p>
                </div>
                <button type="button" onClick={() => onNavigate(user ? '/app/photo' : '/register')} className="mt-5 text-sm font-medium text-blue-600 dark:text-blue-400 inline-flex items-center gap-1.5 hover:underline">
                  <span>Open Photo Studio</span><ArrowRight className="w-4 h-4" />
                </button>
              </div>
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 flex flex-col justify-between">
                <div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">Media · Pre-Production + Adapter</div>
                  <h3 className="mt-2 font-display text-lg font-semibold text-slate-900 dark:text-white">AI Video Studio</h3>
                  <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">Generate production scripts, titles, captions, and descriptions, plus provider-independent video queue.</p>
                </div>
                <button type="button" onClick={() => onNavigate(user ? '/app/video' : '/register')} className="mt-5 text-sm font-medium text-blue-600 dark:text-blue-400 inline-flex items-center gap-1.5 hover:underline">
                  <span>Open Video Studio</span><ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </>
          )}

          {(toolFilter === 'all' || toolFilter === 'productivity') && PRODUCTIVITY_TOOLS.map((t) => (
            <div key={t.id} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 flex flex-col justify-between">
              <div>
                <div className="text-xs text-slate-500 dark:text-slate-400">Productivity · {t.category}</div>
                <h3 className="mt-2 font-display text-base font-semibold text-slate-900 dark:text-white">{t.name}</h3>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">{t.description}</p>
              </div>
              <button type="button" onClick={() => onNavigate(user ? `/app/productivity?tool=${t.id}` : '/register')} className="mt-5 text-sm font-medium text-blue-600 dark:text-blue-400 inline-flex items-center gap-1.5 hover:underline">
                <span>Open Tool</span><ArrowRight className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      </section>
    );
  }

  if (path === '/pricing') {
    return (
      <section className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-12">
        <div className="max-w-2xl">
          <p className="text-xs font-medium text-blue-600 dark:text-blue-400">Transparent Access</p>
          <h1 className="mt-2 font-display text-3xl sm:text-5xl font-bold tracking-tight text-slate-900 dark:text-white text-balance">
            Free for every registered creator.
          </h1>
          <p className="mt-4 text-base text-slate-600 dark:text-slate-300 leading-relaxed">
            NEXORA AI launches with a single Free plan backed by clear, server-enforced daily credits so you can test and build without entering payment details.
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-8 grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
          <div>
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">For individuals & early teams</div>
            <h2 className="mt-2 font-display text-2xl font-bold text-slate-900 dark:text-white">Free Plan</h2>
            <div className="mt-4 flex items-baseline gap-2">
              <span className="font-display text-4xl font-bold tabular-nums text-slate-900 dark:text-white">$0</span>
              <span className="text-sm text-slate-500 dark:text-slate-400">/ month · No card required</span>
            </div>
            <p className="mt-4 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Includes full dashboard access, conversation history, saved projects, support ticketing, and daily reset credits across active tools.
            </p>
            <button
              type="button"
              onClick={() => onNavigate(user ? '/app' : '/register')}
              className="mt-6 px-5 py-3 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 transition-colors"
            >
              {user ? 'Open Dashboard' : 'Create Free Account'}
            </button>
          </div>

          <div className="border-t lg:border-t-0 lg:border-l border-slate-200 dark:border-slate-800 pt-6 lg:pt-0 lg:pl-8">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-4">
              Daily Allowance Matrix ({bootstrap?.settings.timezone || 'UTC'} Reset)
            </h3>
            <dl className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
              {[
                ['Universal AI Chat', `${limits.chat} requests / day`],
                ['AI Content Writer', `${limits.writer} generations / day`],
                ['AI Study Assistant', `${limits.study} sessions / day`],
                ['Productivity & Creator Tools', `${limits.productivity} runs / day`],
                ['Photo Studio Operations', `${limits.photo} exports / day`],
                ['Cloud Video Generation', limits.video > 0 ? `${limits.video} jobs / day` : 'Disabled until provider configured'],
              ].map(([label, val]) => (
                <div key={label} className="py-3 flex items-center justify-between gap-4">
                  <dt className="text-slate-600 dark:text-slate-400">{label}</dt>
                  <dd className="font-mono text-xs font-medium tabular-nums text-slate-900 dark:text-slate-100">{val}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </section>
    );
  }

  if (path === '/about') {
    return (
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-14">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center">
            <p className="text-xs font-medium text-blue-600 dark:text-blue-400">About NEXORA AI</p>
            <h1 className="mt-2 font-display text-3xl sm:text-5xl font-bold tracking-tight text-slate-900 dark:text-white text-balance">
              Built for clarity, honest capability reporting, and cross-device reliability.
            </h1>
            <p className="mt-5 text-base text-slate-600 dark:text-slate-300 leading-relaxed">
              Most AI tools scatter your work across disconnected tabs. NEXORA AI unifies writing, studying, visual processing, planning, and live support inside one structured workspace—never fabricating results when an optional external media provider isn't connected.
            </p>
          </div>
          <div className="lg:col-span-6 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 min-h-[300px]">
            <MediaFrame src={ABOUT_IMG} alt="NEXORA AI engineering and research workspace" className="w-full h-full" />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6">
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">Server-Protected Keys</h2>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Gemini API calls, quota enforcement, and role checks execute exclusively on the server—no provider secrets ever enter browser bundles.
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6">
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">Installable PWA</h2>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Includes a full Web App Manifest, offline shell caching via Workbox, iOS install instructions, and responsive bottom thumb navigation.
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6">
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">Android Capacitor Path</h2>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Clean static build output (`dist/`) paired with documented Capacitor Android packaging, keystore signing, and APK/AAB testing steps.
            </p>
          </div>
        </div>
      </section>
    );
  }

  if (path === '/contact') {
    return (
      <section className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white">Contact NEXORA AI</h1>
        <p className="mt-3 text-base text-slate-600 dark:text-slate-300">
          Questions about partnerships, enterprise provisioning, or platform feedback? Send a note below or sign in to open a tracked Live Support ticket.
        </p>

        <form onSubmit={handleContactSubmit} className="mt-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 sm:p-8 space-y-5">
          {contactStatus && (
            <div className={`p-3.5 rounded-lg text-sm border ${contactStatus.type === 'ok' ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300' : 'bg-red-500/10 border-red-500/30 text-red-700 dark:text-red-300'}`}>
              {contactStatus.text}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Full Name</label>
              <input
                type="text"
                required
                value={contactForm.name}
                onChange={(e) => setContactForm({ ...contactForm, name: e.target.value })}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F19] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="Alex Morgan"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Email Address</label>
              <input
                type="email"
                required
                value={contactForm.email}
                onChange={(e) => setContactForm({ ...contactForm, email: e.target.value })}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F19] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="alex@company.com"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Subject</label>
            <input
              type="text"
              required
              value={contactForm.subject}
              onChange={(e) => setContactForm({ ...contactForm, subject: e.target.value })}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F19] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="How can we help?"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Message</label>
            <textarea
              required
              rows={5}
              value={contactForm.message}
              onChange={(e) => setContactForm({ ...contactForm, message: e.target.value })}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F19] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="Share context or details..."
            />
          </div>
          <button
            type="submit"
            disabled={contactBusy}
            className="px-5 py-2.5 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 disabled:opacity-60 transition-colors"
          >
            {contactBusy ? 'Sending...' : 'Send Message'}
          </button>
        </form>
      </section>
    );
  }

  if (path === '/help') {
    const filteredFaqs = faqs.filter(
      (f) =>
        f.question.toLowerCase().includes(faqQuery.toLowerCase()) ||
        f.answer.toLowerCase().includes(faqQuery.toLowerCase()) ||
        f.category.toLowerCase().includes(faqQuery.toLowerCase()),
    );
    return (
      <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-8">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white">Help Center</h1>
          <p className="mt-2 text-base text-slate-600 dark:text-slate-300">
            Search platform documentation, daily limit policies, and media provider availability.
          </p>
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={faqQuery}
            onChange={(e) => setFaqQuery(e.target.value)}
            placeholder="Search help articles..."
            className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111827] pl-10 pr-4 py-3 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827]">
          {filteredFaqs.length === 0 ? (
            <div className="p-6 text-sm text-slate-500 dark:text-slate-400">No help topics matched "{faqQuery}".</div>
          ) : (
            filteredFaqs.map((faq) => {
              const isOpen = openFaq === faq.faqId;
              return (
                <div key={faq.faqId} className="p-5">
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : faq.faqId)}
                    className="w-full flex items-center justify-between gap-4 text-left"
                  >
                    <div>
                      <span className="text-xs text-blue-600 dark:text-blue-400 font-medium">{faq.category}</span>
                      <h3 className="mt-0.5 text-sm sm:text-base font-semibold text-slate-900 dark:text-white">{faq.question}</h3>
                    </div>
                    <ChevronDown className={`w-4 h-4 text-slate-500 shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                  </button>
                  {isOpen && <p className="mt-3 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{faq.answer}</p>}
                </div>
              );
            })
          )}
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-[#111827] p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">Need direct assistance?</h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">Open a tracked support ticket inside your workspace or contact our team.</p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate(user ? '/app/support' : '/contact')}
            className="px-4 py-2.5 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 whitespace-nowrap shrink-0"
          >
            {user ? 'Open Live Support' : 'Contact Team'}
          </button>
        </div>
      </section>
    );
  }

  if (path === '/privacy') {
    return (
      <article className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-6 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
        <h1 className="font-display text-3xl font-bold text-slate-900 dark:text-white">Privacy Policy</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">Effective Date: December 2026</p>
        <section className="space-y-2">
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">1. Data We Collect</h2>
          <p>We collect only the account information needed to run your workspace: your display name, email address, hashed password credentials, timezone preference, saved conversations, saved projects, and support ticket messages.</p>
        </section>
        <section className="space-y-2">
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">2. How AI Requests Are Processed</h2>
          <p>Prompts submitted to AI Chat, Content Writer, Study Assistant, Video Pre-Production, and Productivity Tools are transmitted securely from our backend server to the configured Google Gemini API provider. Browser-side Photo Studio operations run locally in your browser canvas unless you explicitly save a project or invoke a connected cloud image provider.</p>
        </section>
        <section className="space-y-2">
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">3. Data Retention & Account Deletion</h2>
          <p>You can permanently delete your account and associated conversations, projects, usage logs, and notifications at any time from Account Settings after confirming your password.</p>
        </section>
      </article>
    );
  }

  if (path === '/terms') {
    return (
      <article className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-6 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
        <h1 className="font-display text-3xl font-bold text-slate-900 dark:text-white">Terms of Service</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">Effective Date: December 2026</p>
        <section className="space-y-2">
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">1. Fair Usage & Daily Limits</h2>
          <p>Free accounts are subject to server-enforced daily request quotas and rate limits designed to keep the platform reliable. Automated scraping, credential sharing, or attempts to bypass quota limits are prohibited.</p>
        </section>
        <section className="space-y-2">
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">2. Responsible AI Usage</h2>
          <p>Do not use NEXORA AI to generate deceptive, harmful, illegal, or abusive content. AI outputs should be reviewed for accuracy before publishing or academic submission.</p>
        </section>
        <section className="space-y-2">
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">3. Provider Availability</h2>
          <p>Optional third-party image and video generation providers remain disabled unless configured by the platform administrator.</p>
        </section>
      </article>
    );
  }

  // Homepage (/)
  return (
    <div>
      {/* Hero Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-16 lg:pt-20 lg:pb-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center">
            <p className="text-xs font-medium text-blue-600 dark:text-blue-400">
              All-in-One AI Workspace · Free Tier Live
            </p>
            <h1 className="mt-3 font-display text-4xl sm:text-5xl lg:text-[3.5rem] font-bold tracking-tight leading-[1.08] text-slate-900 dark:text-white text-balance">
              One Platform. Limitless Creativity.
            </h1>
            <p className="mt-5 text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
              Chat with Gemini, draft long-form content, master study material, edit photos in-browser, script videos, and manage support—inside one unified workspace.
            </p>

            {/* Main AI Search / Chat Prompt Launcher */}
            <form onSubmit={handleHeroLaunch} className="mt-7 flex flex-col sm:flex-row gap-2.5 max-w-xl">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={heroPrompt}
                  onChange={(e) => setHeroPrompt(e.target.value)}
                  placeholder="Ask NEXORA AI anything or launch a draft..."
                  className="w-full h-12 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111827] pl-10 pr-4 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <button
                type="submit"
                className="h-12 px-5 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
              >
                <span>{user ? 'Ask in Chat' : 'Start Free'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>

            <div className="mt-5 flex flex-wrap items-center gap-5 text-sm">
              {!user ? (
                <>
                  <button
                    type="button"
                    onClick={() => onNavigate('/login')}
                    className="font-medium text-slate-700 dark:text-slate-200 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
                  >
                    Sign in to existing account
                  </button>
                  <span className="text-slate-400" aria-hidden="true">·</span>
                  <button
                    type="button"
                    onClick={() => onNavigate('/tools')}
                    className="font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors"
                  >
                    Explore all tools
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => onNavigate('/app')}
                  className="font-medium text-blue-600 dark:text-blue-400 inline-flex items-center gap-1.5 hover:underline"
                >
                  <span>Go to your Dashboard ({user.displayName})</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          <div className="lg:col-span-6 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 min-h-[280px] lg:min-h-[420px]">
            <MediaFrame
              src={HERO_IMG}
              alt="NEXORA AI dark workstation display showing geometric neural light waves"
              className="w-full h-full"
            />
          </div>
        </div>
      </section>

      {/* Featured AI Studios Asymmetric Grid */}
      <section className="border-t border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0E1422] py-16 lg:py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
                Six integrated studios under one account
              </h2>
              <p className="mt-2 text-sm sm:text-base text-slate-600 dark:text-slate-400">
                Switch seamlessly between writing, learning, visual editing, and operational planning.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('/tools')}
              className="text-sm font-medium text-blue-600 dark:text-blue-400 inline-flex items-center gap-1.5 hover:underline whitespace-nowrap shrink-0"
            >
              <span>Browse tool catalog</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Large feature card */}
            <div className="md:col-span-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#111827] overflow-hidden grid grid-cols-1 sm:grid-cols-2">
              <div className="p-6 sm:p-8 flex flex-col justify-between">
                <div>
                  <MessageSquare className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                  <h3 className="mt-4 font-display text-xl font-semibold text-slate-900 dark:text-white">
                    Universal Chat, Writer & Study
                  </h3>
                  <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                    Real-time SSE streaming chat paired with 14 specialized writing templates and a 9-mode Study Assistant supporting quizzes, flashcards, and uploaded document Q&A.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate(user ? '/app/chat' : '/register')}
                  className="mt-6 self-start text-sm font-medium text-blue-600 dark:text-blue-400 inline-flex items-center gap-1.5 hover:underline"
                >
                  <span>Try Workspace</span><ArrowRight className="w-4 h-4" />
                </button>
              </div>
              <div className="min-h-[220px] border-t sm:border-t-0 sm:border-l border-slate-200 dark:border-slate-800">
                <MediaFrame src={PHOTO_IMG} alt="Optical glass prism studio preview" className="w-full h-full" />
              </div>
            </div>

            {/* Photo Studio */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#111827] p-6 sm:p-8 flex flex-col justify-between">
              <div>
                <ImageIcon className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                <h3 className="mt-4 font-display text-xl font-semibold text-slate-900 dark:text-white">
                  AI Photo Studio
                </h3>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  Crop, resize, compress, enhance, and key backgrounds directly in your browser canvas, with adapter hooks ready for cloud image models.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate(user ? '/app/photo' : '/register')}
                className="mt-6 self-start text-sm font-medium text-blue-600 dark:text-blue-400 inline-flex items-center gap-1.5 hover:underline"
              >
                <span>Open Photo Studio</span><ArrowRight className="w-4 h-4" />
              </button>
            </div>

            {/* Video Studio */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#111827] overflow-hidden md:col-span-2 grid grid-cols-1 sm:grid-cols-2">
              <div className="min-h-[200px] border-b sm:border-b-0 sm:border-r border-slate-200 dark:border-slate-800">
                <MediaFrame src={VIDEO_IMG} alt="Architectural coastal twilight video frame" className="w-full h-full" />
              </div>
              <div className="p-6 sm:p-8 flex flex-col justify-between">
                <div>
                  <Video className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                  <h3 className="mt-4 font-display text-xl font-semibold text-slate-900 dark:text-white">
                    AI Video Studio & Scripting
                  </h3>
                  <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                    Generate structured video scripts, titles, timed captions, and descriptions today, paired with a transparent video generation provider adapter.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate(user ? '/app/video' : '/register')}
                  className="mt-6 self-start text-sm font-medium text-blue-600 dark:text-blue-400 inline-flex items-center gap-1.5 hover:underline"
                >
                  <span>Open Video Studio</span><ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Productivity & Support */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#111827] p-6 sm:p-8 flex flex-col justify-between">
              <div>
                <Briefcase className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                <h3 className="mt-4 font-display text-xl font-semibold text-slate-900 dark:text-white">
                  11 Creator & Ops Tools
                </h3>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  Build resumes, startup briefs, social calendars, project plans, and marketing matrices saved directly to your workspace.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate(user ? '/app/productivity' : '/register')}
                className="mt-6 self-start text-sm font-medium text-blue-600 dark:text-blue-400 inline-flex items-center gap-1.5 hover:underline"
              >
                <span>Open Productivity</span><ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* How it Works + Benefits */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-24 space-y-16">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">How NEXORA AI works</h2>
            <p className="mt-3 text-sm sm:text-base text-slate-600 dark:text-slate-400">
              Three steps from free registration to saved, multi-format output.
            </p>
          </div>
          <div className="lg:col-span-2 grid grid-cols-1 sm:grid-cols-3 gap-6">
            {[
              { step: '01', title: 'Create a free account', desc: 'Register with email and password. Standard accounts receive immediate daily credits.' },
              { step: '02', title: 'Pick any AI studio', desc: 'Move between Chat, Writer, Study, Photo, Video Scripting, and Productivity tools.' },
              { step: '03', title: 'Save and export', desc: 'Store outputs in Saved Projects, download processed photos, or open support tickets.' },
            ].map((s) => (
              <div key={s.step} className="border-t border-slate-300 dark:border-slate-700 pt-4">
                <div className="font-mono text-xs text-blue-600 dark:text-blue-400">{s.step}</div>
                <h3 className="mt-2 font-display text-base font-semibold text-slate-900 dark:text-white">{s.title}</h3>
                <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 border-t border-slate-200 dark:border-slate-800 pt-12">
          {[
            { icon: ShieldCheck, title: 'Server-Verified Quotas', desc: 'Usage limits and access roles are enforced on the server, never client-only counters.' },
            { icon: FileText, title: 'Unified Project Library', desc: 'Save drafts, study guides, scripts, and edited photos in one searchable library.' },
            { icon: BookOpen, title: 'Honest Capability Status', desc: 'Optional external media providers display clear configuration state instead of mock outputs.' },
            { icon: Layers, title: 'PWA & Mobile Ready', desc: 'Installable on desktop and mobile with responsive bottom tab navigation.' },
          ].map((b) => (
            <div key={b.title} className="space-y-2">
              <b.icon className="w-5 h-5 text-blue-600 dark:text-blue-400" />
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">{b.title}</h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">{b.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* FAQ Section */}
      <section className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1422] py-16 lg:py-20">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">Frequently Asked Questions</h2>
            <button type="button" onClick={() => onNavigate('/help')} className="text-sm font-medium text-blue-600 dark:text-blue-400 hover:underline">
              Visit Help Center
            </button>
          </div>

          <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#111827]">
            {faqs.slice(0, 5).map((faq) => {
              const isOpen = openFaq === faq.faqId;
              return (
                <div key={faq.faqId} className="p-5">
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : faq.faqId)}
                    className="w-full flex items-center justify-between gap-4 text-left"
                  >
                    <span className="text-sm sm:text-base font-semibold text-slate-900 dark:text-white">{faq.question}</span>
                    <ChevronDown className={`w-4 h-4 text-slate-500 shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                  </button>
                  {isOpen && <p className="mt-3 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{faq.answer}</p>}
                </div>
              );
            })}
          </div>

          {!user && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-900 dark:bg-[#151E32] p-8 text-white flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
              <div>
                <h3 className="font-display text-xl font-bold">Ready to start building in NEXORA AI?</h3>
                <p className="mt-1.5 text-sm text-slate-300 flex items-center gap-2">
                  <Check className="w-4 h-4 text-blue-400 shrink-0" />
                  <span>Free daily credits included · No credit card required</span>
                </p>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => onNavigate('/login')}
                  className="px-4 py-2.5 rounded-lg border border-slate-700 text-sm font-medium text-slate-200 hover:bg-slate-800"
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('/register')}
                  className="px-4 py-2.5 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700"
                >
                  Create Account
                </button>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
