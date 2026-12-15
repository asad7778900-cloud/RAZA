import React, { useState } from 'react';
import { Check, Copy, Save } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { apiFetch } from '../lib/api.ts';
import { PRODUCTIVITY_TOOLS } from '../types/nexora.ts';

export const ProductivityStudio: React.FC<{ initialToolId?: string }> = ({ initialToolId }) => {
  const { refreshUsage, usage } = useAuth();
  const [category, setCategory] = useState<string>('All');
  const [selectedId, setSelectedId] = useState<string>(initialToolId || PRODUCTIVITY_TOOLS[0].id);
  const [input, setInput] = useState('');
  const [context, setContext] = useState('');
  const [output, setOutput] = useState('');
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const visibleTools = PRODUCTIVITY_TOOLS.filter((t) => category === 'All' || t.category === category);
  const activeTool = PRODUCTIVITY_TOOLS.find((t) => t.id === selectedId) || PRODUCTIVITY_TOOLS[0];

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setBusy(true);
    try {
      const res = await apiFetch<{ text: string }>('/api/ai/productivity', {
        method: 'POST',
        body: JSON.stringify({
          toolId: activeTool.id,
          toolName: activeTool.name,
          input,
          context,
        }),
      });
      setOutput(res.text);
      await refreshUsage();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate output.');
    } finally {
      setBusy(false);
    }
  };

  const handleSave = async () => {
    if (!output.trim()) return;
    await apiFetch('/api/projects', {
      method: 'POST',
      body: JSON.stringify({
        type: 'productivity',
        toolId: activeTool.id,
        title: `${activeTool.name}: ${input.slice(0, 42)}`,
        content: output,
      }),
    });
    setNotice('Saved to Saved Projects.');
  };

  const remaining = usage ? Math.max(0, usage.limits.productivity - usage.record.toolUsage.productivity) : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">Creator & Productivity Tools</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            11 modular workflows for strategy, career documents, creator planning, and operations.
          </p>
        </div>
        {remaining !== null && (
          <div className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
            Remaining productivity credits today: {remaining}
          </div>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        {['All', 'Strategy', 'Career', 'Growth', 'Creator', 'Operations'].map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategory(cat)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium border ${
              category === cat
                ? 'border-blue-600 bg-blue-600/10 text-blue-600 dark:text-blue-400'
                : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] text-slate-600 dark:text-slate-300'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
        {visibleTools.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSelectedId(t.id)}
            className={`p-3 rounded-lg border text-left transition-colors ${
              selectedId === t.id
                ? 'border-blue-600 bg-blue-600/10 text-blue-600 dark:text-blue-400'
                : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] text-slate-800 dark:text-slate-200'
            }`}
          >
            <div className="text-[11px] text-slate-400">{t.category}</div>
            <div className="text-xs font-semibold mt-0.5 truncate">{t.name}</div>
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form
          onSubmit={handleGenerate}
          className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-4"
        >
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">{activeTool.name}</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{activeTool.description}</p>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Goals / Role / Constraints (optional)</label>
            <input
              type="text"
              value={context}
              onChange={(e) => setContext(e.target.value)}
              placeholder="e.g. Senior Frontend Engineer, B2B fintech launch..."
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F19] px-3 py-2 text-xs text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Details & Requirements</label>
            <textarea
              required
              rows={7}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Provide project details, background bullets, or objectives..."
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F19] p-3 text-sm text-slate-900 dark:text-white"
            />
          </div>
          {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}
          <button
            type="submit"
            disabled={busy || !input.trim()}
            className="w-full py-2.5 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 disabled:opacity-50"
          >
            {busy ? 'Generating...' : 'Run Tool'}
          </button>
        </form>

        <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-slate-900 dark:text-white">Result</span>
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
                <span>Save</span>
              </button>
            </div>
          </div>
          {notice && <p className="text-xs text-emerald-600 dark:text-emerald-400">{notice}</p>}
          <textarea
            rows={15}
            value={output}
            onChange={(e) => setOutput(e.target.value)}
            placeholder="Tool output appears here and can be edited before saving."
            className="flex-1 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0F19] p-4 text-sm leading-relaxed text-slate-900 dark:text-slate-100"
          />
        </div>
      </div>
    </div>
  );
};
