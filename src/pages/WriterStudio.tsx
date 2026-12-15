import React, { useEffect, useState } from 'react';
import { Check, Copy, Save } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { apiFetch } from '../lib/api.ts';
import { WRITER_TOOLS, type SavedProject } from '../types/nexora.ts';

export const WriterStudio: React.FC<{ initialToolId?: string }> = ({ initialToolId }) => {
  const { refreshUsage, usage } = useAuth();
  const [selectedToolId, setSelectedToolId] = useState<string>(initialToolId || WRITER_TOOLS[0].id);
  const [prompt, setPrompt] = useState('');
  const [style, setStyle] = useState('Professional');
  const [length, setLength] = useState('medium');
  const [audience, setAudience] = useState('');
  const [output, setOutput] = useState('');
  const [title, setTitle] = useState('');
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [history, setHistory] = useState<SavedProject[]>([]);

  const activeTool = WRITER_TOOLS.find((t) => t.id === selectedToolId) || WRITER_TOOLS[0];

  const loadHistory = async () => {
    try {
      const res = await apiFetch<{ projects: SavedProject[] }>('/api/projects?type=writer');
      setHistory(res.projects);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    void loadHistory();
  }, []);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setBusy(true);
    try {
      const res = await apiFetch<{ text: string }>('/api/ai/writer', {
        method: 'POST',
        body: JSON.stringify({
          toolId: activeTool.id,
          toolName: activeTool.name,
          prompt,
          style,
          length,
          audience,
        }),
      });
      setOutput(res.text);
      if (!title) setTitle(`${activeTool.name}: ${prompt.slice(0, 40)}`);
      await refreshUsage();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Generation failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleSave = async () => {
    if (!output.trim()) return;
    setSaving(true);
    setNotice('');
    try {
      await apiFetch('/api/projects', {
        method: 'POST',
        body: JSON.stringify({
          type: 'writer',
          toolId: activeTool.id,
          title: title.trim() || `${activeTool.name} Draft`,
          content: output,
          metadata: { style, length },
        }),
      });
      setNotice('Saved to your Saved Projects library.');
      await loadHistory();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save document.');
    } finally {
      setSaving(false);
    }
  };

  const handleCopy = () => {
    void navigator.clipboard?.writeText(output);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const remaining = usage ? Math.max(0, usage.limits.writer - usage.record.toolUsage.writer) : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">AI Content Writer</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">14 specialized writing workflows with editable output and saved drafts.</p>
        </div>
        {remaining !== null && (
          <div className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
            Remaining writer credits today: {remaining}
          </div>
        )}
      </div>

      {/* Tool Selector Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
        {WRITER_TOOLS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSelectedToolId(t.id)}
            className={`px-3 py-2 rounded-lg text-xs font-medium text-left border transition-colors ${
              selectedToolId === t.id
                ? 'border-blue-600 bg-blue-600/10 text-blue-600 dark:text-blue-400'
                : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700'
            }`}
          >
            <span className="block truncate">{t.name}</span>
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Configuration & Input */}
        <form
          onSubmit={handleGenerate}
          className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-4"
        >
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">{activeTool.name}</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{activeTool.description}</p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Writing Style</label>
              <select
                value={style}
                onChange={(e) => setStyle(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F19] px-3 py-2 text-xs text-slate-900 dark:text-white"
              >
                {['Professional', 'Conversational', 'Editorial', 'Persuasive', 'Technical', 'Storytelling'].map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Output Length</label>
              <select
                value={length}
                onChange={(e) => setLength(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F19] px-3 py-2 text-xs text-slate-900 dark:text-white"
              >
                <option value="short">Short (100-180 words)</option>
                <option value="medium">Medium (250-450 words)</option>
                <option value="long">Long (600-900 words)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Target Audience (optional)</label>
            <input
              type="text"
              value={audience}
              onChange={(e) => setAudience(e.target.value)}
              placeholder="e.g. SaaS founders, college students..."
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F19] px-3 py-2 text-xs text-slate-900 dark:text-white"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Topic / Source Material</label>
            <textarea
              required
              rows={7}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Describe what you want to write or paste text to rewrite/summarize..."
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F19] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}

          <button
            type="submit"
            disabled={busy || !prompt.trim()}
            className="w-full py-2.5 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 disabled:opacity-50"
          >
            {busy ? 'Generating Draft...' : 'Generate Content'}
          </button>
        </form>

        {/* Editable Output Workspace */}
        <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Document title..."
              className="flex-1 min-w-[180px] rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F19] px-3 py-1.5 text-xs font-medium text-slate-900 dark:text-white"
            />
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopy}
                disabled={!output}
                className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 disabled:opacity-40 inline-flex items-center gap-1.5"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
              <button
                type="button"
                onClick={() => void handleSave()}
                disabled={!output || saving}
                className="px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-xs font-medium disabled:opacity-40 inline-flex items-center gap-1.5"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{saving ? 'Saving...' : 'Save Document'}</span>
              </button>
            </div>
          </div>

          {notice && <p className="text-xs text-emerald-600 dark:text-emerald-400">{notice}</p>}

          <textarea
            rows={15}
            value={output}
            onChange={(e) => setOutput(e.target.value)}
            placeholder="Generated content will appear here. You can edit the text directly before copying or saving."
            className="flex-1 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0F19] p-4 text-sm leading-relaxed text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
      </div>

      {/* Previous Writer Generations */}
      {history.length > 0 && (
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-3">Saved Writer Documents</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {history.slice(0, 6).map((doc) => (
              <button
                key={doc.projectId}
                type="button"
                onClick={() => {
                  setTitle(doc.title);
                  setOutput(doc.content);
                }}
                className="text-left p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:border-blue-500/50"
              >
                <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">{doc.title}</div>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 line-clamp-2">{doc.content}</p>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
