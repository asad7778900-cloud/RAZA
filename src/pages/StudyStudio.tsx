import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, FileUp, RotateCw, Save } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { apiFetch } from '../lib/api.ts';
import type { SavedProject } from '../types/nexora.ts';

interface QuizQuestion {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

interface Flashcard {
  front: string;
  back: string;
  hint?: string;
}

const STUDY_MODES = [
  { id: 'qa', label: 'Question Answering' },
  { id: 'explain', label: 'Topic Explanation' },
  { id: 'notes', label: 'Study Notes' },
  { id: 'summary', label: 'Summarizer' },
  { id: 'practice', label: 'Practice Problems' },
  { id: 'quiz', label: 'Interactive Quiz' },
  { id: 'flashcards', label: 'Flashcards' },
  { id: 'vocabulary', label: 'Vocabulary' },
  { id: 'document_qa', label: 'Document Q&A' },
] as const;

export const StudyStudio: React.FC = () => {
  const { refreshUsage, usage } = useAuth();
  const [mode, setMode] = useState<(typeof STUDY_MODES)[number]['id']>('explain');
  const [level, setLevel] = useState('Intermediate');
  const [topic, setTopic] = useState('');
  const [docName, setDocName] = useState('');
  const [documentText, setDocumentText] = useState('');
  const [resultText, setResultText] = useState('');
  const [quiz, setQuiz] = useState<QuizQuestion[]>([]);
  const [quizAnswers, setQuizAnswers] = useState<Record<number, number>>({});
  const [flashcards, setFlashcards] = useState<Flashcard[]>([]);
  const [cardIdx, setCardIdx] = useState(0);
  const [cardFlipped, setCardFlipped] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [history, setHistory] = useState<SavedProject[]>([]);

  const loadHistory = async () => {
    try {
      const res = await apiFetch<{ projects: SavedProject[] }>('/api/projects?type=study');
      setHistory(res.projects);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    void loadHistory();
  }, []);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    if (file.size > 200 * 1024) {
      setError('Study document must be 200 KB or smaller (.txt, .md, .csv, .json).');
      return;
    }
    const text = await file.text();
    setDocName(file.name);
    setDocumentText(text.slice(0, 18000));
    setMode('document_qa');
  };

  const handleRun = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setBusy(true);
    setQuiz([]);
    setQuizAnswers({});
    setFlashcards([]);
    setCardIdx(0);
    setCardFlipped(false);

    try {
      const res = await apiFetch<{ text: string; quiz?: QuizQuestion[]; flashcards?: Flashcard[] }>('/api/ai/study', {
        method: 'POST',
        body: JSON.stringify({ mode, topicOrQuestion: topic, documentText, level }),
      });
      setResultText(res.text);
      if (res.quiz) setQuiz(res.quiz);
      if (res.flashcards) setFlashcards(res.flashcards);
      await refreshUsage();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Study generation failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleSave = async () => {
    const content =
      quiz.length > 0
        ? JSON.stringify(quiz, null, 2)
        : flashcards.length > 0
          ? JSON.stringify(flashcards, null, 2)
          : resultText;
    if (!content) return;
    await apiFetch('/api/projects', {
      method: 'POST',
      body: JSON.stringify({
        type: 'study',
        toolId: mode,
        title: `Study (${mode}): ${(topic || docName || 'Session').slice(0, 48)}`,
        content,
      }),
    });
    setNotice('Study session saved to Saved Projects.');
    await loadHistory();
  };

  const remaining = usage ? Math.max(0, usage.limits.study - usage.record.toolUsage.study) : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">AI Study Assistant</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Concept explanations, structured notes, quizzes, flashcards, and document-grounded Q&A.
          </p>
        </div>
        {remaining !== null && (
          <div className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
            Remaining study credits today: {remaining}
          </div>
        )}
      </div>

      {/* Mode Switcher */}
      <div className="flex flex-wrap gap-2">
        {STUDY_MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => setMode(m.id)}
            className={`px-3 py-2 rounded-lg text-xs font-medium border transition-colors ${
              mode === m.id
                ? 'border-blue-600 bg-blue-600/10 text-blue-600 dark:text-blue-400'
                : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] text-slate-700 dark:text-slate-300'
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form
          onSubmit={handleRun}
          className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-4"
        >
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Academic Level</label>
            <select
              value={level}
              onChange={(e) => setLevel(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F19] px-3 py-2 text-xs text-slate-900 dark:text-white"
            >
              {['Foundational / High School', 'Intermediate', 'University / Advanced'].map((l) => (
                <option key={l} value={l}>{l}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              {mode === 'document_qa' ? 'Question about your document' : 'Topic, Question, or Concept'}
            </label>
            <textarea
              rows={5}
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="e.g. Explain cellular respiration vs fermentation, or ask a question about your uploaded notes..."
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F19] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Reference Document (optional)
              </label>
              <label className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-600 dark:text-blue-400 cursor-pointer hover:underline">
                <FileUp className="w-3.5 h-3.5" />
                <span>Upload .txt / .md</span>
                <input type="file" accept=".txt,.md,.csv,.json" onChange={handleFileUpload} className="hidden" />
              </label>
            </div>
            {docName && <p className="text-[11px] font-mono text-slate-500">Loaded: {docName}</p>}
            <textarea
              rows={3}
              value={documentText}
              onChange={(e) => setDocumentText(e.target.value)}
              placeholder="Or paste study text / lecture excerpt here..."
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F19] px-3 py-2 text-xs text-slate-900 dark:text-white"
            />
          </div>

          {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}

          <button
            type="submit"
            disabled={busy || (!topic.trim() && !documentText.trim())}
            className="w-full py-2.5 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 disabled:opacity-50"
          >
            {busy ? 'Generating Study Material...' : 'Generate Study Output'}
          </button>
        </form>

        {/* Output Area */}
        <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Study Workspace</h3>
            {(resultText || quiz.length > 0 || flashcards.length > 0) && (
              <button
                type="button"
                onClick={() => void handleSave()}
                className="px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-xs font-medium inline-flex items-center gap-1.5"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Save Session</span>
              </button>
            )}
          </div>

          {notice && <p className="text-xs text-emerald-600 dark:text-emerald-400">{notice}</p>}

          {quiz.length > 0 ? (
            <div className="space-y-4">
              {quiz.map((q, qIdx) => {
                const chosen = quizAnswers[qIdx];
                return (
                  <div key={qIdx} className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0F19] space-y-2.5">
                    <p className="text-sm font-medium text-slate-900 dark:text-white">
                      {qIdx + 1}. {q.question}
                    </p>
                    <div className="space-y-1.5">
                      {q.options.map((opt, oIdx) => {
                        const isPicked = chosen === oIdx;
                        const isRight = oIdx === q.correctIndex;
                        let style = 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300';
                        if (chosen !== undefined) {
                          if (isRight) style = 'border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300';
                          else if (isPicked) style = 'border-red-500 bg-red-500/10 text-red-700 dark:text-red-300';
                        }
                        return (
                          <button
                            key={oIdx}
                            type="button"
                            onClick={() => setQuizAnswers((prev) => ({ ...prev, [qIdx]: oIdx }))}
                            className={`w-full text-left px-3 py-2 rounded-lg border text-xs ${style}`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                    {chosen !== undefined && (
                      <p className="text-xs text-slate-600 dark:text-slate-400 pt-1">{q.explanation}</p>
                    )}
                  </div>
                );
              })}
            </div>
          ) : flashcards.length > 0 ? (
            <div className="space-y-4">
              <button
                type="button"
                onClick={() => setCardFlipped((f) => !f)}
                className="w-full min-h-[220px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F19] p-8 flex flex-col items-center justify-center text-center gap-3"
              >
                <span className="text-[11px] font-mono uppercase tracking-wider text-blue-600 dark:text-blue-400">
                  {cardFlipped ? 'Answer' : 'Prompt'} · Card {cardIdx + 1} / {flashcards.length}
                </span>
                <p className="text-base sm:text-lg font-medium text-slate-900 dark:text-white">
                  {cardFlipped ? flashcards[cardIdx].back : flashcards[cardIdx].front}
                </p>
                {!cardFlipped && flashcards[cardIdx].hint && (
                  <p className="text-xs text-slate-500">Hint: {flashcards[cardIdx].hint}</p>
                )}
                <span className="inline-flex items-center gap-1 text-xs text-slate-400 pt-2">
                  <RotateCw className="w-3.5 h-3.5" />
                  <span>Click card to flip</span>
                </span>
              </button>
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  disabled={cardIdx === 0}
                  onClick={() => {
                    setCardIdx((i) => i - 1);
                    setCardFlipped(false);
                  }}
                  className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium disabled:opacity-40 inline-flex items-center gap-1"
                >
                  <ChevronLeft className="w-4 h-4" /> Previous
                </button>
                <button
                  type="button"
                  disabled={cardIdx === flashcards.length - 1}
                  onClick={() => {
                    setCardIdx((i) => i + 1);
                    setCardFlipped(false);
                  }}
                  className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium disabled:opacity-40 inline-flex items-center gap-1"
                >
                  Next <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          ) : resultText ? (
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0F19] p-4 text-sm leading-relaxed whitespace-pre-wrap text-slate-900 dark:text-slate-100 max-h-[520px] overflow-y-auto">
              {resultText}
            </div>
          ) : (
            <div className="py-16 text-center text-sm text-slate-500 dark:text-slate-400">
              Choose a study mode and submit a topic or document to begin.
            </div>
          )}
        </div>
      </div>

      {history.length > 0 && (
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-3">Study History</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {history.slice(0, 6).map((item) => (
              <button
                key={item.projectId}
                type="button"
                onClick={() => {
                  setQuiz([]);
                  setFlashcards([]);
                  setResultText(item.content);
                }}
                className="text-left p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:border-blue-500/50"
              >
                <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">{item.title}</div>
                <div className="mt-1 text-[11px] font-mono text-slate-400">
                  {new Date(item.createdAt).toLocaleDateString()}
                </div>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
