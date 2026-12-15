import React, { useEffect, useRef, useState } from 'react';
import { Download, Info, RotateCcw, Save, Sliders, Sparkles, Upload } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { apiFetch } from '../lib/api.ts';
import type { ProviderStatus } from '../types/nexora.ts';

interface EditState {
  brightness: number;
  contrast: number;
  saturate: number;
  grayscale: number;
  aspect: 'original' | '1:1' | '16:9' | '4:3' | '9:16';
  targetWidth: number;
  targetHeight: number;
  format: 'image/png' | 'image/jpeg' | 'image/webp';
  quality: number;
  removeBg: boolean;
  bgTolerance: number;
}

const DEFAULT_EDIT: EditState = {
  brightness: 100,
  contrast: 100,
  saturate: 100,
  grayscale: 0,
  aspect: 'original',
  targetWidth: 0,
  targetHeight: 0,
  format: 'image/png',
  quality: 90,
  removeBg: false,
  bgTolerance: 38,
};

export const PhotoStudio: React.FC = () => {
  const { refreshUsage, usage } = useAuth();
  const [tab, setTab] = useState<'editor' | 'ai_gen'>('editor');
  const [sourceUrl, setSourceUrl] = useState<string>('');
  const [fileName, setFileName] = useState<string>('edited-image');
  const [naturalSize, setNaturalSize] = useState({ w: 0, h: 0 });
  const [edit, setEdit] = useState<EditState>(DEFAULT_EDIT);
  const [history, setHistory] = useState<EditState[]>([]);
  const [outputBytes, setOutputBytes] = useState<number>(0);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [providers, setProviders] = useState<ProviderStatus | null>(null);

  // Cloud AI Gen state
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiBusy, setAiBusy] = useState(false);
  const [aiError, setAiError] = useState('');

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    void apiFetch<{ providers: ProviderStatus }>('/api/providers/status')
      .then((res) => setProviders(res.providers))
      .catch(() => {});
  }, []);

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setNotice('');

    const validTypes = ['image/png', 'image/jpeg', 'image/webp'];
    if (!validTypes.includes(file.type)) {
      setError('Unsupported format. Upload PNG, JPEG, or WebP images.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError('Image exceeds 10 MB upload limit.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const url = typeof reader.result === 'string' ? reader.result : '';
      const img = new Image();
      img.onload = () => {
        imgRef.current = img;
        setNaturalSize({ w: img.naturalWidth, h: img.naturalHeight });
        const init: EditState = {
          ...DEFAULT_EDIT,
          targetWidth: img.naturalWidth,
          targetHeight: img.naturalHeight,
        };
        setEdit(init);
        setHistory([init]);
        setFileName(file.name.replace(/\.[^.]+$/, ''));
        setSourceUrl(url);
      };
      img.src = url;
    };
    reader.readAsDataURL(file);
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    const img = imgRef.current;
    if (!canvas || !img || !sourceUrl) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let sx = 0;
    let sy = 0;
    let sw = img.naturalWidth;
    let sh = img.naturalHeight;

    if (edit.aspect !== 'original') {
      const [aw, ah] = edit.aspect.split(':').map(Number);
      const targetRatio = aw / ah;
      const srcRatio = sw / sh;
      if (srcRatio > targetRatio) {
        sw = Math.round(sh * targetRatio);
        sx = Math.round((img.naturalWidth - sw) / 2);
      } else {
        sh = Math.round(sw / targetRatio);
        sy = Math.round((img.naturalHeight - sh) / 2);
      }
    }

    const outW = Math.max(16, Math.min(4096, edit.targetWidth || sw));
    const outH = Math.max(16, Math.min(4096, edit.targetHeight || sh));
    canvas.width = outW;
    canvas.height = outH;

    ctx.clearRect(0, 0, outW, outH);
    ctx.filter = `brightness(${edit.brightness}%) contrast(${edit.contrast}%) saturate(${edit.saturate}%) grayscale(${edit.grayscale}%)`;
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, outW, outH);
    ctx.filter = 'none';

    if (edit.removeBg) {
      const frame = ctx.getImageData(0, 0, outW, outH);
      const d = frame.data;
      // Sample top-left pixel as reference backdrop color
      const r0 = d[0];
      const g0 = d[1];
      const b0 = d[2];
      const tol = edit.bgTolerance * 2.5;
      for (let i = 0; i < d.length; i += 4) {
        const dist = Math.abs(d[i] - r0) + Math.abs(d[i + 1] - g0) + Math.abs(d[i + 2] - b0);
        if (dist <= tol) {
          d[i + 3] = 0;
        }
      }
      ctx.putImageData(frame, 0, 0);
    }

    const dataUrl = canvas.toDataURL(edit.format, edit.quality / 100);
    setOutputBytes(Math.round((dataUrl.length * 3) / 4));
  }, [edit, sourceUrl]);

  const updateEdit = (patch: Partial<EditState>) => {
    setEdit((prev) => {
      const next = { ...prev, ...patch };
      setHistory((h) => [...h.slice(-14), next]);
      return next;
    });
  };

  const handleUndo = () => {
    if (history.length <= 1) return;
    const prev = history[history.length - 2];
    setHistory((h) => h.slice(0, -1));
    setEdit(prev);
  };

  const handleReset = () => {
    const reset: EditState = {
      ...DEFAULT_EDIT,
      targetWidth: naturalSize.w,
      targetHeight: naturalSize.h,
    };
    setEdit(reset);
    setHistory([reset]);
  };

  const handleDownload = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    setError('');
    try {
      await apiFetch('/api/photo/usage', { method: 'POST' });
      await refreshUsage();
      const ext = edit.format === 'image/png' ? 'png' : edit.format === 'image/webp' ? 'webp' : 'jpg';
      const url = canvas.toDataURL(edit.format, edit.quality / 100);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${fileName}-nexora.${ext}`;
      a.click();
      setNotice('Processed image downloaded.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to export image.');
    }
  };

  const handleSaveProject = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    setError('');
    setNotice('');
    try {
      await apiFetch('/api/photo/usage', { method: 'POST' });
      const previewData = canvas.toDataURL('image/jpeg', 0.72);
      await apiFetch('/api/projects', {
        method: 'POST',
        body: JSON.stringify({
          type: 'photo',
          toolId: 'photo_studio',
          title: `${fileName} (${canvas.width}×${canvas.height})`,
          content: previewData,
          metadata: { width: canvas.width, height: canvas.height, format: edit.format },
        }),
      });
      await refreshUsage();
      setNotice('Photo project saved to Saved Projects.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save photo project.');
    }
  };

  const handleCloudAiGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setAiBusy(true);
    setAiError('');
    try {
      await apiFetch('/api/ai/image', {
        method: 'POST',
        body: JSON.stringify({ prompt: aiPrompt }),
      });
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Image provider is not configured.');
    } finally {
      setAiBusy(false);
    }
  };

  const remaining = usage ? Math.max(0, usage.limits.photo - usage.record.toolUsage.photo) : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">AI Photo Studio</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Browser-native canvas processing plus cloud generative provider adapter.
          </p>
        </div>
        {remaining !== null && (
          <div className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
            Remaining photo operations today: {remaining}
          </div>
        )}
      </div>

      {/* Mode Switcher */}
      <div className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-[#111827] border border-slate-200 dark:border-slate-800 gap-1">
        <button
          type="button"
          onClick={() => setTab('editor')}
          className={`px-4 py-2 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 ${
            tab === 'editor' ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          <Sliders className="w-3.5 h-3.5" />
          <span>Photo Editor (Active)</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('ai_gen')}
          className={`px-4 py-2 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 ${
            tab === 'ai_gen' ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>Cloud AI Image Generation</span>
        </button>
      </div>

      {tab === 'ai_gen' ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 space-y-5 max-w-2xl">
          <div className="p-4 rounded-lg border border-amber-500/30 bg-amber-500/10 text-xs text-amber-800 dark:text-amber-200 flex items-start gap-2.5">
            <Info className="w-4 h-4 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">
                Provider Status: {providers?.imageGeneration.enabled ? 'Enabled' : 'Not Configured'}
              </p>
              <p className="mt-1">
                {providers?.imageGeneration.message ||
                  'Cloud AI image generation and image-to-image synthesis require connecting a billed IMAGE_PROVIDER_API_KEY on the server.'}
              </p>
            </div>
          </div>

          <form onSubmit={handleCloudAiGenerate} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Image Prompt</label>
              <textarea
                rows={4}
                required
                value={aiPrompt}
                onChange={(e) => setAiPrompt(e.target.value)}
                placeholder="Describe the image you want to generate or edit..."
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F19] p-3 text-sm text-slate-900 dark:text-white"
              />
            </div>
            {aiError && <p className="text-xs text-red-600 dark:text-red-400">{aiError}</p>}
            <button
              type="submit"
              disabled={aiBusy || !aiPrompt.trim()}
              className="px-4 py-2.5 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 disabled:opacity-50"
            >
              {aiBusy ? 'Checking Provider...' : 'Request Cloud Image Generation'}
            </button>
          </form>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Controls */}
          <div className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-5">
            <label className="w-full py-3 px-4 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 flex items-center justify-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer hover:border-blue-500">
              <Upload className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <span>{sourceUrl ? 'Replace Image (PNG / JPG / WebP)' : 'Upload Image (Max 10 MB)'}</span>
              <input type="file" accept="image/png,image/jpeg,image/webp" onChange={handleUpload} className="hidden" />
            </label>

            {sourceUrl && (
              <>
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-900 dark:text-white">Enhancements</span>
                    <button
                      type="button"
                      onClick={() => updateEdit({ brightness: 108, contrast: 112, saturate: 114 })}
                      className="text-xs text-blue-600 dark:text-blue-400 hover:underline"
                    >
                      Auto-Enhance
                    </button>
                  </div>
                  {[
                    { key: 'brightness' as const, label: 'Brightness', min: 40, max: 180 },
                    { key: 'contrast' as const, label: 'Contrast', min: 40, max: 180 },
                    { key: 'saturate' as const, label: 'Saturation', min: 0, max: 200 },
                    { key: 'grayscale' as const, label: 'Grayscale', min: 0, max: 100 },
                  ].map((s) => (
                    <div key={s.key}>
                      <div className="flex justify-between text-xs text-slate-600 dark:text-slate-400 mb-1">
                        <span>{s.label}</span>
                        <span className="font-mono tabular-nums">{edit[s.key]}%</span>
                      </div>
                      <input
                        type="range"
                        min={s.min}
                        max={s.max}
                        value={edit[s.key]}
                        onChange={(e) => updateEdit({ [s.key]: Number(e.target.value) })}
                        className="w-full accent-blue-600"
                      />
                    </div>
                  ))}
                </div>

                <div className="space-y-2 border-t border-slate-200 dark:border-slate-800 pt-4">
                  <span className="text-xs font-semibold text-slate-900 dark:text-white block">Crop Aspect Ratio</span>
                  <div className="grid grid-cols-5 gap-1.5">
                    {(['original', '1:1', '16:9', '4:3', '9:16'] as const).map((asp) => (
                      <button
                        key={asp}
                        type="button"
                        onClick={() => updateEdit({ aspect: asp })}
                        className={`py-1.5 rounded text-[11px] font-mono border ${
                          edit.aspect === asp
                            ? 'border-blue-600 bg-blue-600/10 text-blue-600 dark:text-blue-400'
                            : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {asp === 'original' ? 'Orig' : asp}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2 border-t border-slate-200 dark:border-slate-800 pt-4">
                  <span className="text-xs font-semibold text-slate-900 dark:text-white block">Resize (px)</span>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="number"
                      min={16}
                      max={4096}
                      value={edit.targetWidth}
                      onChange={(e) => updateEdit({ targetWidth: Number(e.target.value) })}
                      className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F19] px-2.5 py-1.5 text-xs font-mono tabular-nums"
                    />
                    <input
                      type="number"
                      min={16}
                      max={4096}
                      value={edit.targetHeight}
                      onChange={(e) => updateEdit({ targetHeight: Number(e.target.value) })}
                      className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F19] px-2.5 py-1.5 text-xs font-mono tabular-nums"
                    />
                  </div>
                </div>

                <div className="space-y-2 border-t border-slate-200 dark:border-slate-800 pt-4">
                  <label className="flex items-center justify-between text-xs font-semibold text-slate-900 dark:text-white cursor-pointer">
                    <span>Background Key Removal</span>
                    <input
                      type="checkbox"
                      checked={edit.removeBg}
                      onChange={(e) => updateEdit({ removeBg: e.target.checked, format: 'image/png' })}
                      className="accent-blue-600"
                    />
                  </label>
                  {edit.removeBg && (
                    <div>
                      <div className="flex justify-between text-[11px] text-slate-500 mb-1">
                        <span>Edge Color Tolerance</span>
                        <span className="font-mono">{edit.bgTolerance}</span>
                      </div>
                      <input
                        type="range"
                        min={5}
                        max={120}
                        value={edit.bgTolerance}
                        onChange={(e) => updateEdit({ bgTolerance: Number(e.target.value) })}
                        className="w-full accent-blue-600"
                      />
                    </div>
                  )}
                </div>

                <div className="space-y-2 border-t border-slate-200 dark:border-slate-800 pt-4">
                  <span className="text-xs font-semibold text-slate-900 dark:text-white block">Export & Compression</span>
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={edit.format}
                      onChange={(e) => updateEdit({ format: e.target.value as EditState['format'] })}
                      className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F19] px-2.5 py-1.5 text-xs"
                    >
                      <option value="image/png">PNG (Lossless)</option>
                      <option value="image/jpeg">JPEG (Compressed)</option>
                      <option value="image/webp">WebP (Compact)</option>
                    </select>
                    <div className="flex items-center gap-2 text-xs font-mono tabular-nums">
                      <input
                        type="range"
                        min={20}
                        max={100}
                        value={edit.quality}
                        onChange={(e) => updateEdit({ quality: Number(e.target.value) })}
                        className="w-full accent-blue-600"
                      />
                      <span>{edit.quality}%</span>
                    </div>
                  </div>
                  <p className="text-[11px] font-mono text-slate-500 tabular-nums">
                    Estimated output size: ~{Math.round(outputBytes / 1024)} KB
                  </p>
                </div>

                <div className="flex items-center gap-2 pt-2">
                  <button
                    type="button"
                    disabled={history.length <= 1}
                    onClick={handleUndo}
                    className="flex-1 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium disabled:opacity-40"
                  >
                    Undo ({Math.max(0, history.length - 1)})
                  </button>
                  <button
                    type="button"
                    onClick={handleReset}
                    className="flex-1 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium inline-flex items-center justify-center gap-1"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset</span>
                  </button>
                </div>
              </>
            )}
          </div>

          {/* Canvas Preview */}
          <div className="lg:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs font-mono text-slate-500 tabular-nums">
                {sourceUrl ? `Original: ${naturalSize.w}×${naturalSize.h}px` : 'No image loaded'}
              </span>
              {sourceUrl && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleSaveProject()}
                    className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium inline-flex items-center gap-1.5"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>Save Project</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDownload()}
                    className="px-3.5 py-2 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700 inline-flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download</span>
                  </button>
                </div>
              )}
            </div>

            {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}
            {notice && <p className="text-xs text-emerald-600 dark:text-emerald-400">{notice}</p>}

            <div className="flex-1 min-h-[380px] rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-[#0B0F19] flex items-center justify-center p-4 overflow-auto">
              {sourceUrl ? (
                <canvas ref={canvasRef} className="max-w-full max-h-[520px] rounded shadow-sm object-contain" />
              ) : (
                <div className="text-center space-y-2 max-w-sm">
                  <p className="text-sm font-medium text-slate-700 dark:text-slate-300">Upload an image to edit</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Supports instant local crop, resize, compression, color enhancement, and corner-keyed transparency.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
