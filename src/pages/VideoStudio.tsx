import React, { useEffect, useState } from 'react';
import { AlertTriangle, Check, Copy, Film, Info, Save } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { apiFetch } from '../lib/api.ts';
import type { ProviderStatus, SavedProject } from '../types/nexora.ts';

export const VideoStudio: React.FC = () => {
  const { refreshUsage } = useAuth();
  const [tab, setTab] = useState<'preprod' | 'render'>('preprod');
  const [mode, setMode] = useState<'script' | 'titles' | 'captions' | 'description'>('script');
  const [aspectRatio, setAspectRatio] = useState<'16:9' | '9:16' | '1:1' | '4:5'>('16:9');
  const [tone, setTone] = useState('Clear & Engaging');
  const [topic, setTopic] = useState('');
  const [output, setOutput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [copied, setCopied] = useState(false);
  const [providers, setProviders] = useState<ProviderStatus | null>(null);
  const [history, setHistory] = useState<SavedProject[]>([]);

  // Provider-independent render job state
  const [renderMode, setRenderMode] = useState<'text-to-video' | 'image-to-video'>('text-to-video');
  const [renderPrompt, setRenderPrompt] = useState('');
  const [refImageName, setRefImageName] = useState('');
  const [renderStatus, setRenderStatus] = useState<'idle' | 'failed'>('idle');
  const [renderError, setRenderError] = useState('');

  const loadMeta = async () => {
    try {
      const [pRes, hRes] = await Promise.all([
        apiFetch<{ providers: ProviderStatus }>('/api/providers/status'),
        apiFetch<{ projects: SavedProject[] }>('/api/projects?type=video'),
      ]);
      setProviders(pRes.providers);
      setHistory(hRes.projects);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    void loadMeta();
  }, []);

  const handleGenerateAssist = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setBusy(true);
    try {
      const res = await apiFetch<{ text: string }>('/api/ai/video-assist', {
        method: 'POST',
        body: JSON.stringify({ mode, topic, aspectRatio, tone }),
      });
      setOutput(res.text);
      await refreshUsage();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate video copy.');
    } finally {
      setBusy(false);
    }
  };

  const handleSave = async () => {
    if (!output.trim()) return;
    await apiFetch('/api/projects', {
      method: 'POST',
      body: JSON.stringify({
        type: 'video',
        toolId: `video_${mode}`,
        title: `Video (${mode}): ${topic.slice(0, 48)}`,
        content: output,
        metadata: { aspectRatio, tone },
      }),
    });
    setNotice('Video project saved.');
    await loadMeta();
  };

  const handleImageRef = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      setRenderError('Reference image must be 10 MB or smaller.');
      return;
    }
    setRefImageName(file.name);
    setRenderError('');
  };

  const handleRenderRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setRenderError('');
    setRenderStatus('idle');
    try {
      await apiFetch('/api/ai/video-generate', {
        method: 'POST',
        body: JSON.stringify({ renderMode, prompt: renderPrompt, aspectRatio, refImageName }),
      });
    } catch (err) {
      setRenderStatus('failed');
      setRenderError(err instanceof Error ? err.message : 'Video provider is not configured.');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">AI Video Studio</h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Gemini pre-production scripting plus a provider-independent video rendering adapter.
        </p>
      </div>

      <div className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-[#111827] border border-slate-200 dark:border-slate-800 gap-1">
        <button
          type="button"
          onClick={() => setTab('preprod')}
          className={`px-4 py-2 rounded-lg text-xs font-medium ${
            tab === 'preprod' ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          Scripts, Titles & Captions (Active)
        </button>
        <button
          type="button"
          onClick={() => setTab('render')}
          className={`px-4 py-2 rounded-lg text-xs font-medium ${
            tab === 'render' ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          Video Rendering Adapter
        </button>
      </div>

      {tab === 'render' ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 max-w-3xl space-y-5">
          <div className="p-4 rounded-lg border border-amber-500/30 bg-amber-500/10 text-xs text-amber-800 dark:text-amber-200 flex items-start gap-2.5">
            <Info className="w-4 h-4 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">
                Video Provider Availability: {providers?.videoGeneration.enabled ? 'Connected' : 'Disabled / Unconfigured'}
              </p>
              <p className="mt-1">
                {providers?.videoGeneration.message ||
                  'Video generation is disabled by default until a video provider key (VIDEO_PROVIDER_API_KEY) is configured by an administrator.'}
              </p>
            </div>
          </div>

          <div className="flex gap-2">
            {(['text-to-video', 'image-to-video'] as const).map((rm) => (
              <button
                key={rm}
                type="button"
                onClick={() => setRenderMode(rm)}
                className={`px-3.5 py-2 rounded-lg text-xs font-medium border ${
                  renderMode === rm
                    ? 'border-blue-600 bg-blue-600/10 text-blue-600 dark:text-blue-400'
                    : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                {rm === 'text-to-video' ? 'Text-to-Video' : 'Image-to-Video'}
              </button>
            ))}
          </div>

          <form onSubmit={handleRenderRequest} className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {(['16:9', '9:16', '1:1', '4:5'] as const).map((ar) => (
                <button
                  key={ar}
                  type="button"
                  onClick={() => setAspectRatio(ar)}
                  className={`py-2 rounded-lg text-xs font-mono border ${
                    aspectRatio === ar
                      ? 'border-blue-600 bg-blue-600/10 text-blue-600 dark:text-blue-400'
                      : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {ar}
                </button>
              ))}
            </div>

            {renderMode === 'image-to-video' && (
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Source Frame Image (Max 10 MB)
                </label>
                <input type="file" accept="image/png,image/jpeg,image/webp" onChange={handleImageRef} className="text-xs text-slate-500" />
                {refImageName && <p className="mt-1 text-xs font-mono text-slate-400">Selected: {refImageName}</p>}
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Scene Prompt</label>
              <textarea
                rows={4}
                required
                value={renderPrompt}
                onChange={(e) => setRenderPrompt(e.target.value)}
                placeholder="Describe camera movement, lighting, and subject motion..."
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F19] p-3 text-sm text-slate-900 dark:text-white"
              />
            </div>

            {renderStatus === 'failed' && renderError && (
              <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-600 dark:text-red-300 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>Job Rejected: {renderError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={!renderPrompt.trim()}
              className="px-4 py-2.5 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 disabled:opacity-50 inline-flex items-center gap-2"
            >
              <Film className="w-4 h-4" />
              <span>Submit to Video Provider Adapter</span>
            </button>
          </form>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleGenerateAssist}
            className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-4"
          >
            <div className="grid grid-cols-2 gap-2">
              {[
                { id: 'script', label: 'Script Generator' },
                { id: 'titles', label: 'Title Generator' },
                { id: 'captions', label: 'Caption Generator' },
                { id: 'description', label: 'Description Writer' },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMode(m.id as typeof mode)}
                  className={`px-3 py-2 rounded-lg text-xs font-medium border ${
                    mode === m.id
                      ? 'border-blue-600 bg-blue-600/10 text-blue-600 dark:text-blue-400'
                      : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Aspect Ratio</label>
                <select
                  value={aspectRatio}
                  onChange={(e) => setAspectRatio(e.target.value as typeof aspectRatio)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F19] px-3 py-2 text-xs font-mono"
                >
                  <option value="16:9">16:9 (Widescreen)</option>
                  <option value="9:16">9:16 (Vertical)</option>
                  <option value="1:1">1:1 (Square)</option>
                  <option value="4:5">4:5 (Social Feed)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Tone</label>
                <select
                  value={tone}
                  onChange={(e) => setTone(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F19] px-3 py-2 text-xs"
                >
                  {['Clear & Engaging', 'Documentary', 'Fast-Paced Tutorial', 'Executive Brief'].map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Video Concept / Topic</label>
              <textarea
                required
                rows={6}
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="Describe your video idea, key talking points, and target runtime..."
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F19] p-3 text-sm text-slate-900 dark:text-white"
              />
            </div>

            {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}

            <button
              type="submit"
              disabled={busy || !topic.trim()}
              className="w-full py-2.5 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 disabled:opacity-50"
            >
              {busy ? 'Generating...' : 'Generate Video Copy'}
            </button>
          </form>

          <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-slate-900 dark:text-white">Pre-Production Output</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={!output}
                  onClick={() => {
                    void navigator.clipboard?.writeText(output);
                    setCopied(true);
                    setTimeout(() => setCopied(false), 1500);
                  }}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium disabled:opacity-40 inline-flex items-center gap-1"
                >
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? 'Copied' : 'Copy'}</span>
                </button>
                <button
                  type="button"
                  disabled={!output}
                  onClick={() => void handleSave()}
                  className="px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-xs font-medium disabled:opacity-40 inline-flex items-center gap-1"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Save Project</span>
                </button>
              </div>
            </div>
            {notice && <p className="text-xs text-emerald-600 dark:text-emerald-400">{notice}</p>}
            <textarea
              rows={14}
              value={output}
              onChange={(e) => setOutput(e.target.value)}
              placeholder="Generated scripts, titles, captions, or descriptions appear here."
              className="flex-1 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0F19] p-4 text-sm leading-relaxed text-slate-900 dark:text-slate-100"
            />
          </div>
        </div>
      )}

      {history.length > 0 && (
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-3">Video Project History</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {history.slice(0, 6).map((item) => (
              <button
                key={item.projectId}
                type="button"
                onClick={() => {
                  setTab('preprod');
                  setOutput(item.content);
                }}
                className="text-left p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:border-blue-500/50"
              >
                <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">{item.title}</div>
                <p className="mt-1 text-xs text-slate-500 line-clamp-2">{item.content}</p>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
