import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  History,
  Play,
  RotateCcw,
  Sparkles,
  Trash2,
  TrendingDown,
  TrendingUp,
  Volume2,
  X,
  XCircle,
} from 'lucide-react';
import {BUNPOU_LIST} from '../data/bunpou';
import {KANJI_VOCAB, KOTOBA_LIST} from '../data/vocab';
import type {
  AppState,
  Difficulty,
  JlptLevel,
  QuizAnswerRecord,
  QuizModeChoice,
  QuizSessionRecord,
} from '../types';
import {
  computeQuizPerformanceStats,
  countQuizBank,
  generateMultiModelQuiz,
  QUIZ_MODE_CHOICES,
  QUIZ_MODELS,
  QUIZ_PRESET_COUNTS,
  type GeneratedQuizOption,
  type GeneratedQuizQuestion,
  type QuizVocabEntry,
} from '../utils/quizMultiModel';
import {
  clearQuizDraft,
  loadQuizDraft,
  saveQuizDraft,
  type QuizSessionDraft,
} from '../utils/examDraft';
import type {MistakeInput} from '../utils/mistakes';
import {stripRubyHtml} from '../utils/ruby';
import {speakJapanese} from '../utils/tts';
import {RubyText} from './ShellComponents';
import {Jp} from './Jp';

function formatShortDate(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleDateString('id-ID', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso.slice(0, 16);
  }
}

function getChoiceLabel(choice: QuizModeChoice): string {
  if (choice === 'random') return 'Acak 4 Model';
  if (choice === 'random5') return 'Acak 5 Model';
  return QUIZ_MODELS[choice].label;
}

export function MultiModelQuizView({
  state,
  onSaveSession,
  onClearHistory,
  onMarkHard,
  onToggleQuizFurigana,
  onAddMistakes,
  onSessionActiveChange,
}: {
  state: AppState;
  onSaveSession: (session: QuizSessionRecord) => void;
  onClearHistory: () => void;
  onMarkHard: (id: string, deck: 'kanji' | 'kotoba' | 'bunpou') => void;
  onToggleQuizFurigana: (enabled: boolean) => void;
  onAddMistakes?: (items: MistakeInput[]) => void;
  onSessionActiveChange?: (active: boolean) => void;
}) {
  const [dataset, setDataset] = useState<'kanji' | 'kotoba' | 'bunpou'>('kanji');
  const [levelFilter, setLevelFilter] = useState<'ALL' | JlptLevel>('ALL');
  const [diffFilter, setDiffFilter] = useState<'ALL' | Difficulty>('ALL');
  const [modeChoice, setModeChoice] = useState<QuizModeChoice>('random5');
  const [customCount, setCustomCount] = useState('');

  // Active quiz session state
  const [stage, setStage] = useState<'setup' | 'run' | 'result'>('setup');
  const [savedDraft, setSavedDraft] = useState<QuizSessionDraft | null>(() => loadQuizDraft());
  const [questions, setQuestions] = useState<GeneratedQuizQuestion[]>([]);
  const [pos, setPos] = useState(0);
  const [locked, setLocked] = useState(false);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [wrongFeedback, setWrongFeedback] = useState<QuizAnswerRecord | null>(null);
  const [answersLog, setAnswersLog] = useState<QuizAnswerRecord[]>([]);

  // History modal & clear confirmation
  const [confirmClear, setConfirmClear] = useState(false);
  const [historyModalId, setHistoryModalId] = useState<string | null>(null);
  const [historyFilter, setHistoryFilter] = useState<'all' | 'wrong' | 'right'>('all');

  const autoAdvanceRef = useRef<number | null>(null);
  const sessionSavedRef = useRef(false);
  const [activeMeta, setActiveMeta] = useState<{
    dataset: 'kanji' | 'kotoba' | 'bunpou';
    scopeLabel: string;
    mode: QuizModeChoice;
  }>({dataset: 'kanji', scopeLabel: 'Semua', mode: 'random5'});

  useEffect(() => {
    return () => {
      if (autoAdvanceRef.current) window.clearTimeout(autoAdvanceRef.current);
      onSessionActiveChange?.(false);
    };
  }, [onSessionActiveChange]);

  useEffect(() => {
    onSessionActiveChange?.(stage === 'run');
  }, [stage, onSessionActiveChange]);

  useEffect(() => {
    if (stage !== 'run' || questions.length === 0) return;
    saveQuizDraft({
      dataset: activeMeta.dataset,
      scopeLabel: activeMeta.scopeLabel,
      mode: activeMeta.mode,
      questions,
      pos,
      answersLog,
    });
  }, [stage, activeMeta, questions, pos, answersLog]);

  const showFurigana = state.furigana.quiz;

  // Build active vocab pool
  const pool: QuizVocabEntry[] = useMemo(() => {
    if (dataset === 'kanji') {
      return KANJI_VOCAB.filter(
        (k) =>
          (levelFilter === 'ALL' || k.lv === levelFilter) &&
          (diffFilter === 'ALL' || k.dif === diffFilter)
      ).map((k) => ({
        id: k.id,
        k: k.k,
        r: k.r,
        m: k.m,
        ex: k.ex,
        exRuby: k.exRuby,
        exi: k.exi,
        lv: k.lv,
        dif: k.dif,
      }));
    }
    if (dataset === 'kotoba') {
      return KOTOBA_LIST.filter(
        (w) =>
          (levelFilter === 'ALL' || w.lv === levelFilter) &&
          (diffFilter === 'ALL' || w.dif === diffFilter)
      ).map((w) => ({
        id: w.id,
        k: w.k,
        r: w.r,
        m: w.m,
        ex: w.ex,
        exRuby: w.exRuby,
        exi: w.exi,
        lv: w.lv,
        dif: w.dif,
      }));
    }
    return BUNPOU_LIST.filter((b) => levelFilter === 'ALL' || b.lv === levelFilter).map((b) => ({
      id: b.id,
      k: b.p,
      r: b.setsu || '',
      m: b.m,
      ex: stripRubyHtml(b.ex),
      exRuby: b.ex,
      exi: b.exi,
      lv: b.lv,
    }));
  }, [dataset, levelFilter, diffFilter]);

  const scopeLabel = useMemo(() => {
    const dsLabel =
      dataset === 'kanji' ? 'Kosakata Kanji' : dataset === 'kotoba' ? 'Kotoba' : 'Bunpou';
    const parts = [dsLabel];
    if (dataset !== 'kotoba' && levelFilter !== 'ALL') parts.push(levelFilter);
    if (dataset !== 'bunpou' && diffFilter !== 'ALL') parts.push(diffFilter);
    return parts.join(' · ');
  }, [dataset, levelFilter, diffFilter]);

  const totalBank = useMemo(
    () => countQuizBank(pool, modeChoice, dataset === 'bunpou'),
    [pool, modeChoice, dataset]
  );

  // Filter quiz history by selected dataset (or show all with badge)
  const sessions = state.quizSessions;
  const perfStats = useMemo(() => computeQuizPerformanceStats(sessions), [sessions]);

  const enterResultStage = useCallback(() => {
    clearQuizDraft();
    setSavedDraft(null);
    setStage('result');
  }, []);

  const resumeDraft = useCallback((draft: QuizSessionDraft) => {
    if (autoAdvanceRef.current) window.clearTimeout(autoAdvanceRef.current);
    sessionSavedRef.current = false;
    setActiveMeta({
      dataset: draft.dataset,
      scopeLabel: draft.scopeLabel,
      mode: draft.mode,
    });
    setDataset(draft.dataset);
    setModeChoice(draft.mode);
    setQuestions(draft.questions);
    setPos(Math.min(draft.pos, Math.max(0, draft.questions.length - 1)));
    setLocked(false);
    setSelectedIdx(null);
    setWrongFeedback(null);
    setAnswersLog(draft.answersLog);
    setStage('run');
  }, []);

  const discardDraft = useCallback(() => {
    clearQuizDraft();
    setSavedDraft(null);
  }, []);

  const startQuiz = useCallback(
    (count: number, customPool?: QuizVocabEntry[]) => {
      if (autoAdvanceRef.current) window.clearTimeout(autoAdvanceRef.current);
      const targetPool = customPool && customPool.length >= 4 ? customPool : pool;
      const qs = generateMultiModelQuiz(targetPool, modeChoice, count, dataset === 'bunpou');
      if (qs.length === 0) return;

      clearQuizDraft();
      setSavedDraft(null);
      sessionSavedRef.current = false;
      setActiveMeta({
        dataset,
        scopeLabel: customPool ? `${scopeLabel} (Ulang Salah)` : scopeLabel,
        mode: modeChoice,
      });
      setQuestions(qs);
      setPos(0);
      setLocked(false);
      setSelectedIdx(null);
      setWrongFeedback(null);
      setAnswersLog([]);
      setStage('run');
    },
    [pool, modeChoice, dataset, scopeLabel]
  );

  // Save session once when entering result stage & clear draft
  useEffect(() => {
    if (stage !== 'result') return;
    clearQuizDraft();
    if (sessionSavedRef.current || answersLog.length === 0) return;
    sessionSavedRef.current = true;
    const correct = answersLog.filter((a) => a.isCorrect).length;
    const total = answersLog.length;
    const score = Math.round((correct / total) * 100);
    onSaveSession({
      id: `qz_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      dataset: activeMeta.dataset,
      scopeLabel: activeMeta.scopeLabel,
      mode: activeMeta.mode,
      correct,
      total,
      score,
      completedAt: new Date().toISOString(),
      answers: answersLog,
    });
  }, [stage, activeMeta, answersLog, onSaveSession]);

  const advanceAfterWrong = useCallback(() => {
    if (autoAdvanceRef.current) window.clearTimeout(autoAdvanceRef.current);
    setLocked(false);
    setSelectedIdx(null);
    setWrongFeedback(null);
    if (pos + 1 < questions.length) {
      setPos((p) => p + 1);
    } else {
      enterResultStage();
    }
  }, [pos, questions.length, enterResultStage]);

  const handleAnswer = useCallback(
    (opt: GeneratedQuizOption, idx: number) => {
      if (locked) return;
      const q = questions[pos];
      if (!q) return;

      setLocked(true);
      setSelectedIdx(idx);
      const isCorrect = idx === q.correctIndex;
      const rec: QuizAnswerRecord = {
        no: pos + 1,
        itemId: q.item.id,
        k: q.item.k,
        r: q.item.r,
        m: q.item.m,
        model: q.type,
        prompt: q.promptMain,
        correctLabel: q.correctLabel,
        chosenLabel: opt.label,
        isCorrect,
      };
      setAnswersLog((prev) => [...prev, rec]);

      if (isCorrect) {
        setWrongFeedback(null);
        autoAdvanceRef.current = window.setTimeout(() => {
          setLocked(false);
          setSelectedIdx(null);
          if (pos + 1 < questions.length) {
            setPos((p) => p + 1);
          } else {
            enterResultStage();
          }
        }, 420);
      } else {
        // Pause on wrong answer so learner sees the right answer & meaning (exact kanji-n4-plus-plus UX)
        setWrongFeedback(rec);
        onAddMistakes?.([
          {
            id: `quiz_${q.type}_${q.item.id}`,
            source: 'quiz',
            categoryLabel: `Kuis 5 Model · ${QUIZ_MODELS[q.type].label}`,
            prompt: `${QUIZ_MODELS[q.type].prompt}: ${q.promptMain}`,
            options: q.options.map((o) => o.label),
            correctIndex: q.correctIndex,
            lastPickedIndex: idx,
            explanation: `${q.item.k}${q.item.r ? `（${q.item.r}）` : ''} = ${q.item.m}${q.item.ex ? ` · ${q.item.ex}` : ''}`,
          },
        ]);
      }
    },
    [locked, questions, pos, onAddMistakes, enterResultStage]
  );

  // Keyboard shortcuts during quiz run (1-4, A-D, Space/Enter after wrong)
  useEffect(() => {
    if (stage !== 'run' || historyModalId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (wrongFeedback && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        advanceAfterWrong();
        return;
      }

      if (locked) return;
      let idx = -1;
      if (/^[1-4]$/.test(e.key)) idx = Number(e.key) - 1;
      else if (/^[a-dA-D]$/.test(e.key)) idx = e.key.toUpperCase().charCodeAt(0) - 65;

      if (idx >= 0) {
        const opt = questions[pos]?.options[idx];
        if (opt) {
          e.preventDefault();
          handleAnswer(opt, idx);
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [stage, historyModalId, wrongFeedback, locked, questions, pos, handleAnswer, advanceAfterWrong]);

  const finishEarly = () => {
    if (autoAdvanceRef.current) window.clearTimeout(autoAdvanceRef.current);
    setWrongFeedback(null);
    if (answersLog.length === 0) {
      clearQuizDraft();
      setSavedDraft(null);
      setStage('setup');
    } else {
      enterResultStage();
    }
  };

  const activeHistorySession = useMemo(
    () => (historyModalId ? sessions.find((s) => s.id === historyModalId) || sessions[0] || null : null),
    [historyModalId, sessions]
  );

  /* ==================== PERFORMANCE PANEL (kk parity) ==================== */
  const performancePanel = (
    <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
          <BarChart3 className="h-4 w-4 text-sky-600" />
          <span>Statistik Performa Kuis</span>
        </h3>

        {sessions.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setHistoryFilter('all');
                setHistoryModalId(sessions[0].id);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-sky-200 bg-sky-50 px-3 py-1 text-xs font-semibold text-sky-700 hover:bg-sky-100 dark:border-sky-800 dark:bg-sky-950/60 dark:text-sky-200"
            >
              <History className="h-3.5 w-3.5" />
              <span>Riwayat Jawaban ({sessions.length})</span>
            </button>

            {confirmClear ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    onClearHistory();
                    setConfirmClear(false);
                    setHistoryModalId(null);
                  }}
                  className="rounded-lg bg-rose-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-rose-700"
                >
                  Ya, Hapus
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-600 dark:border-slate-700 dark:text-slate-300"
                >
                  Batal
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-500 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 dark:border-slate-700 dark:text-slate-400"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Hapus Riwayat</span>
              </button>
            )}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-800/50">
          <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Persentase Jawaban Benar
          </div>
          <div className="mt-1 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-extrabold text-emerald-700 tabular dark:text-emerald-400">
              {perfStats.overallAccuracyPct}%
            </span>
            <span className="text-xs font-medium text-slate-600 tabular dark:text-slate-300">
              {perfStats.totalCorrect}/{perfStats.totalAnswered} benar
            </span>
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
            <div
              className="h-full rounded-full bg-emerald-600 transition-all"
              style={{width: `${perfStats.overallAccuracyPct}%`}}
            />
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-800/50">
          <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Skor Terakhir
          </div>
          <div className="mt-1 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-extrabold text-sky-700 tabular dark:text-sky-400">
              {perfStats.latestScore === null ? '—' : `${perfStats.latestScore}%`}
            </span>
            {perfStats.trendDelta === null ? (
              <span className="text-xs text-slate-500">
                {perfStats.totalSessions === 1 ? 'Sesi pertama' : 'Belum ada sesi'}
              </span>
            ) : (
              <span
                className={`inline-flex items-center gap-0.5 text-xs font-bold tabular ${
                  perfStats.trendDelta > 0
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : perfStats.trendDelta < 0
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-slate-500'
                }`}
              >
                {perfStats.trendDelta > 0 ? (
                  <TrendingUp className="h-3.5 w-3.5" />
                ) : perfStats.trendDelta < 0 ? (
                  <TrendingDown className="h-3.5 w-3.5" />
                ) : null}
                {perfStats.trendDelta > 0 ? `+${perfStats.trendDelta}%` : `${perfStats.trendDelta}%`}
              </span>
            )}
          </div>
          <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
            Dibanding skor kuis sebelumnya
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-800/50">
          <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Skor Terbaik
          </div>
          <div className="mt-1 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-extrabold text-slate-900 tabular dark:text-white">
              {perfStats.bestScore}%
            </span>
            <span className="text-xs font-medium text-slate-500 tabular">
              {perfStats.totalSessions} sesi
            </span>
          </div>
          <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
            Rekor akurasi kuis multi-model
          </p>
        </div>
      </div>

      {sessions.length > 0 && (
        <div className="space-y-1.5">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Sesi Terakhir (Klik untuk rincian jawaban)
          </div>
          <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
            {sessions.slice(0, 6).map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  setHistoryFilter('all');
                  setHistoryModalId(s.id);
                }}
                className="flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left text-xs transition hover:bg-slate-50 dark:hover:bg-slate-800/60"
              >
                <div className="min-w-0">
                  <div className="truncate font-semibold text-slate-900 dark:text-white">
                    {getChoiceLabel(s.mode)} · <span className="text-slate-500">{s.scopeLabel}</span>
                  </div>
                  <div className="text-[11px] text-slate-400">{formatShortDate(s.completedAt)}</div>
                </div>
                <div className="flex shrink-0 items-center gap-2.5 tabular">
                  <span className="text-slate-500">
                    {s.correct}/{s.total}
                  </span>
                  <span
                    className={`rounded-md px-2 py-0.5 font-bold ${
                      s.score >= 80
                        ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                        : s.score >= 60
                          ? 'bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                          : 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                    }`}
                  >
                    {s.score}%
                  </span>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );

  /* ==================== ANSWER HISTORY MODAL (Ok parity) ==================== */
  const historyModal = activeHistorySession ? (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-3 backdrop-blur-xs sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quiz-history-title"
    >
      <div className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900">
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div>
            <h4
              id="quiz-history-title"
              className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white"
            >
              <History className="h-4 w-4 text-sky-600" />
              <span>Riwayat Jawaban Kuis</span>
            </h4>
            <p className="mt-0.5 text-xs text-slate-500">
              {sessions.length} sesi tersimpan di perangkat ini
            </p>
          </div>
          <button
            type="button"
            onClick={() => setHistoryModalId(null)}
            aria-label="Tutup riwayat jawaban"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {sessions.length > 1 && (
          <div className="border-b border-slate-100 bg-slate-50/70 px-5 py-3 dark:border-slate-800 dark:bg-slate-800/60">
            <label
              htmlFor="quiz-session-select"
              className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-slate-500"
            >
              Pilih Sesi Kuis
            </label>
            <select
              id="quiz-session-select"
              value={activeHistorySession.id}
              onChange={(e) => {
                setHistoryModalId(e.target.value);
                setHistoryFilter('all');
              }}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              {sessions.map((s, idx) => (
                <option key={s.id} value={s.id}>
                  Sesi #{sessions.length - idx} · {getChoiceLabel(s.mode)} · {s.scopeLabel} ·{' '}
                  {s.correct}/{s.total} ({s.score}%) · {formatShortDate(s.completedAt)}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-3 dark:border-slate-800">
          <div className="text-xs text-slate-700 dark:text-slate-300">
            <strong className="text-slate-900 dark:text-white">
              {getChoiceLabel(activeHistorySession.mode)}
            </strong>{' '}
            · {activeHistorySession.scopeLabel} ·{' '}
            <strong className="text-sky-700 tabular dark:text-sky-400">
              {activeHistorySession.score}%
            </strong>{' '}
            <span className="text-slate-500 tabular">
              ({activeHistorySession.correct}/{activeHistorySession.total} benar)
            </span>
          </div>

          <div className="flex items-center gap-1.5" role="group" aria-label="Filter jawaban">
            {(
              [
                ['all', `Semua (${activeHistorySession.answers.length})`],
                [
                  'wrong',
                  `Salah (${activeHistorySession.answers.filter((a) => !a.isCorrect).length})`,
                ],
                [
                  'right',
                  `Benar (${activeHistorySession.answers.filter((a) => a.isCorrect).length})`,
                ],
              ] as const
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => setHistoryFilter(k)}
                className={`rounded-lg border px-2.5 py-1 text-xs font-semibold ${
                  historyFilter === k
                    ? k === 'wrong'
                      ? 'border-rose-600 bg-rose-600 text-white'
                      : k === 'right'
                        ? 'border-emerald-600 bg-emerald-600 text-white'
                        : 'border-sky-600 bg-sky-600 text-white'
                    : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 space-y-2 overflow-y-auto p-4">
          {activeHistorySession.answers
            .filter((a) =>
              historyFilter === 'all' ? true : historyFilter === 'wrong' ? !a.isCorrect : a.isCorrect
            )
            .map((a) => (
              <div
                key={`${a.no}_${a.itemId}`}
                className={`rounded-xl border p-3 text-xs ${
                  a.isCorrect
                    ? 'border-emerald-200 bg-emerald-50/40 dark:border-emerald-900/60 dark:bg-emerald-950/20'
                    : 'border-rose-200 bg-rose-50/40 dark:border-rose-900/60 dark:bg-rose-950/20'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="font-mono font-bold text-slate-500">#{a.no}</span>{' '}
                    <span className="font-semibold text-sky-700 dark:text-sky-400">
                      {QUIZ_MODELS[a.model].short}
                    </span>{' '}
                    <Jp className="font-bold text-slate-900 dark:text-white">{a.k}</Jp>
                    {a.r && <Jp className="ml-1.5 text-slate-500">({a.r})</Jp>}
                    <span className="ml-1.5 text-slate-600 dark:text-slate-300">— {a.m}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => speakJapanese(a.r || a.k)}
                    className="rounded p-1 text-slate-500 hover:bg-slate-200/70 dark:hover:bg-slate-700"
                    aria-label={`Putar suara ${a.k}`}
                  >
                    <Volume2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-[11px]">
                  <span>
                    Jawaban benar:{' '}
                    <Jp as="strong" className="text-emerald-700 dark:text-emerald-400">
                      {a.correctLabel}
                    </Jp>
                  </span>
                  {!a.isCorrect && (
                    <span>
                      Pilihanmu:{' '}
                      <Jp as="strong" className="text-rose-700 dark:text-rose-400">
                        {a.chosenLabel}
                      </Jp>
                    </span>
                  )}
                </div>
              </div>
            ))}
        </div>
      </div>
    </div>
  ) : null;

  /* ==================== STAGE 1: SETUP (Dk parity) ==================== */
  if (stage === 'setup') {
    const parsedCustom = parseInt(customCount, 10);
    const customValid = Number.isFinite(parsedCustom) && parsedCustom >= 1 && parsedCustom <= totalBank;

    return (
      <div className="mx-auto max-w-3xl space-y-5">
        {savedDraft && (
          <div
            role="region"
            aria-label="Lanjutkan ujian Kuis 5 Model"
            className="rounded-2xl border border-amber-300 bg-amber-50/90 p-4 shadow-2xs dark:border-amber-600/60 dark:bg-amber-950/50"
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="flex items-center gap-1.5 text-sm font-bold text-amber-950 dark:text-amber-100">
                  <RotateCcw className="h-4 w-4 text-amber-700 dark:text-amber-300" />
                  <span>Lanjutkan ujian</span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-amber-900 dark:text-amber-200">
                  Draf kuis <strong>{getChoiceLabel(savedDraft.mode)}</strong> ({savedDraft.scopeLabel})
                  tersimpan di soal {savedDraft.pos + 1}/{savedDraft.questions.length} (
                  {savedDraft.answersLog.length} terjawab).
                </p>
              </div>
              <div className="flex shrink-0 flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => resumeDraft(savedDraft)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-amber-700"
                >
                  <Play className="h-3.5 w-3.5" />
                  <span>Lanjutkan Ujian</span>
                </button>
                <button
                  type="button"
                  onClick={discardDraft}
                  className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-white px-3 py-2 text-xs font-semibold text-amber-900 transition hover:bg-amber-100 dark:border-amber-700 dark:bg-amber-900/40 dark:text-amber-100"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Hapus Draf</span>
                </button>
              </div>
            </div>
          </div>
        )}

        <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900 dark:text-white">
                <Sparkles className="h-5 w-5 text-sky-600" />
                <span>Kuis Pilihan Ganda Multi-Model (5 Variasi)</span>
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                Setiap kosakata menghasilkan hingga <strong>5 variasi soal otomatis</strong> (termasuk
                melengkapi kalimat <Jp>📖→漢</Jp>). Tersedia{' '}
                <strong className="text-sky-700 tabular dark:text-sky-400">
                  {totalBank.toLocaleString('id-ID')} variasi soal
                </strong>{' '}
                pada cakupan aktif ({pool.length} kosakata).
              </p>
            </div>
            <button
              type="button"
              aria-pressed={showFurigana}
              onClick={() => onToggleQuizFurigana(!showFurigana)}
              className={`shrink-0 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                showFurigana
                  ? 'border-sky-400 bg-sky-50 text-sky-800 dark:border-sky-600 dark:bg-sky-950/60 dark:text-sky-200'
                  : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              Furigana Kuis: {showFurigana ? 'Aktif' : 'Mati'}
            </button>
          </div>

          {/* Dataset & Scope Filters */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/40">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ['kanji', `Kosakata Kanji (${KANJI_VOCAB.length})`],
                  ['kotoba', `Kotoba (${KOTOBA_LIST.length})`],
                  ['bunpou', `Bunpou (${BUNPOU_LIST.length})`],
                ] as const
              ).map(([id, lbl]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setDataset(id);
                    if (id === 'bunpou' && (modeChoice === 'k2r' || modeChoice === 'r2k')) {
                      setModeChoice('random5');
                    }
                  }}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                    dataset === id
                      ? 'bg-sky-600 text-white'
                      : 'bg-white text-slate-700 hover:bg-slate-100 dark:bg-slate-900 dark:text-slate-300'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap gap-2 text-xs">
              {dataset !== 'kotoba' && (
                <select
                  aria-label="Filter level kuis"
                  value={levelFilter}
                  onChange={(e) => setLevelFilter(e.target.value as 'ALL' | JlptLevel)}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                >
                  <option value="ALL">Level: Semua</option>
                  <option value="N2">N2</option>
                  <option value="N3">N3</option>
                </select>
              )}
              {dataset !== 'bunpou' && (
                <select
                  aria-label="Filter kesulitan kuis"
                  value={diffFilter}
                  onChange={(e) => setDiffFilter(e.target.value as 'ALL' | Difficulty)}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                >
                  <option value="ALL">Kesulitan: Semua</option>
                  <option value="easy">Easy</option>
                  <option value="medium">Medium</option>
                  <option value="hard">Hard</option>
                </select>
              )}
            </div>
          </div>

          {/* 5 Quiz Models + Random 4 / Random 5 Selector */}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {QUIZ_MODE_CHOICES.filter((m) =>
              dataset === 'bunpou' ? m.key !== 'k2r' && m.key !== 'r2k' : true
            ).map((m) => {
              const active = modeChoice === m.key;
              return (
                <button
                  key={m.key}
                  type="button"
                  onClick={() => setModeChoice(m.key)}
                  className={`flex min-h-[46px] items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-left text-xs font-semibold transition sm:text-sm ${
                    m.fullWidth ? 'sm:col-span-2' : ''
                  } ${
                    active
                      ? 'border-sky-500 bg-sky-50 text-sky-900 dark:border-sky-500 dark:bg-sky-950/60 dark:text-sky-100'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  <Jp className="shrink-0 rounded-md bg-slate-900/5 px-2 py-0.5 text-xs font-bold dark:bg-white/10">
                    {m.short}
                  </Jp>
                  <span>{m.label}</span>
                </button>
              );
            })}
          </div>

          {/* Preset Counts & Custom Input */}
          <div className="space-y-2.5 border-t border-slate-100 pt-4 dark:border-slate-800">
            <div className="text-xs font-bold text-slate-700 dark:text-slate-300">
              Pilih Jumlah Soal untuk Mulai:
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {QUIZ_PRESET_COUNTS.map((cnt) => {
                const disabled = cnt > totalBank;
                return (
                  <button
                    key={cnt}
                    type="button"
                    disabled={disabled}
                    onClick={() => startQuiz(cnt)}
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-sky-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-sky-700 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Play className="h-3.5 w-3.5" />
                    <span>{cnt} Soal</span>
                  </button>
                );
              })}
              <button
                type="button"
                disabled={totalBank < 4}
                onClick={() => startQuiz(Math.min(totalBank, 100))}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-sky-300 bg-sky-50 px-3.5 py-2 text-xs font-bold text-sky-800 hover:bg-sky-100 disabled:opacity-40 dark:border-sky-700 dark:bg-sky-950/50 dark:text-sky-200"
              >
                <span>Maraton ({Math.min(totalBank, 100)})</span>
              </button>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (customValid) startQuiz(parsedCustom);
                }}
                className="flex items-center gap-1.5"
              >
                <input
                  type="number"
                  min={1}
                  max={totalBank}
                  value={customCount}
                  onChange={(e) => setCustomCount(e.target.value)}
                  placeholder="Kustom..."
                  aria-label="Jumlah soal kustom"
                  className="w-24 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-900 tabular dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
                <button
                  type="submit"
                  disabled={!customValid}
                  className="min-h-[38px] rounded-xl bg-slate-900 px-3 py-2 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-40 dark:bg-slate-700"
                >
                  Mulai
                </button>
              </form>
            </div>
          </div>
        </div>

        {performancePanel}
        {historyModal}
      </div>
    );
  }

  /* ==================== STAGE 2: RUNNER (Ek parity) ==================== */
  if (stage === 'run' && questions[pos]) {
    const q = questions[pos];
    const meta = QUIZ_MODELS[q.type];
    const progressPct = Math.round(((pos + 1) / questions.length) * 100);
    const supportsFuriganaToggle = q.type === 'k2m' || q.type === 'm2k';

    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm font-bold text-slate-700 tabular dark:text-slate-300">
            Soal {pos + 1} dari {questions.length}
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <Jp className="text-xs font-bold text-sky-700 dark:text-sky-400">
              {meta.short} · {meta.label}
            </Jp>
            {supportsFuriganaToggle && (
              <button
                type="button"
                aria-pressed={showFurigana}
                onClick={() => onToggleQuizFurigana(!showFurigana)}
                className={`rounded-lg border px-2.5 py-1 text-xs font-semibold ${
                  showFurigana
                    ? 'border-sky-300 bg-sky-50 text-sky-700 dark:border-sky-700 dark:bg-sky-950/60 dark:text-sky-200'
                    : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                }`}
              >
                Furigana: {showFurigana ? 'Aktif' : 'Mati'}
              </button>
            )}
            <button
              type="button"
              onClick={finishEarly}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-600 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
            >
              Selesai
            </button>
          </div>
        </div>

        <div className="h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
          <div
            className="h-full rounded-full bg-sky-600 transition-all duration-300"
            style={{width: `${progressPct}%`}}
          />
        </div>

        <div className="relative rounded-2xl border border-slate-200 bg-white p-6 text-center sm:p-9 dark:border-slate-800 dark:bg-slate-900">
          {q.type !== 'k2r' && (
            <button
              type="button"
              onClick={() => speakJapanese(q.item.r || q.item.k)}
              className="absolute top-3.5 right-3.5 inline-flex items-center gap-1 rounded-xl border border-sky-200 bg-sky-50 px-3 py-1.5 text-xs font-bold text-sky-700 hover:bg-sky-100 dark:border-sky-800 dark:bg-sky-950/60 dark:text-sky-200"
              aria-label="Putar audio soal"
            >
              <Volume2 className="h-3.5 w-3.5" />
              <span>Suara</span>
            </button>
          )}

          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">{meta.prompt}</p>

          <Jp as="div"
            className={`mt-3 break-words font-extrabold text-slate-900 dark:text-white ${
              q.type === 'r2k'
                ? 'jp text-3xl text-sky-700 sm:text-5xl dark:text-sky-300'
                : q.type === 'm2k'
                  ? 'text-2xl sm:text-3xl'
                  : q.type === 'ex2k'
                    ? 'jp text-lg leading-relaxed sm:text-2xl'
                    : q.item.k.length >= 6
                      ? 'jp text-3xl sm:text-5xl'
                      : 'jp text-5xl sm:text-6xl'
            }`}
          >
            {q.type === 'k2m' && showFurigana && q.item.r ? (
              <ruby>
                {q.promptMain}
                <rt className="text-sm font-medium text-sky-600 dark:text-sky-400">{q.item.r}</rt>
              </ruby>
            ) : (
              q.promptMain
            )}
          </Jp>

          {q.promptSub && (
            <p className="mt-2.5 text-xs text-slate-500 dark:text-slate-400">{q.promptSub}</p>
          )}
        </div>

        {/* 4 Shuffled Options */}
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {q.options.map((opt, idx) => {
            const isCorrect = idx === q.correctIndex;
            const isPicked = selectedIdx === idx;
            let cls =
              'border-slate-200 bg-white text-slate-800 hover:border-sky-400 hover:bg-sky-50/50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800';
            if (locked) {
              if (isCorrect) {
                cls =
                  'border-emerald-500 bg-emerald-50 text-emerald-950 dark:border-emerald-500 dark:bg-emerald-950/60 dark:text-emerald-100';
              } else if (isPicked) {
                cls =
                  'border-rose-500 bg-rose-50 text-rose-950 dark:border-rose-500 dark:bg-rose-950/60 dark:text-rose-100';
              } else {
                cls = 'border-slate-200 bg-white opacity-50 dark:border-slate-800 dark:bg-slate-900';
              }
            }
            const showOptFurigana = showFurigana && q.type === 'm2k' && opt.reading;
            return (
              <button
                key={idx}
                type="button"
                disabled={locked}
                onClick={() => handleAnswer(opt, idx)}
                className={`flex min-h-[58px] items-center gap-3 rounded-xl border px-4 py-3 text-left text-sm font-semibold transition ${cls}`}
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-100 font-mono text-xs font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  {String.fromCharCode(65 + idx)}
                </span>
                <Jp className="min-w-0 flex-1 text-base leading-snug">
                  {showOptFurigana ? (
                    <ruby>
                      {opt.label}
                      <rt className="text-[11px] font-normal text-sky-600 dark:text-sky-400">
                        {opt.reading}
                      </rt>
                    </ruby>
                  ) : (
                    opt.label
                  )}
                </Jp>
              </button>
            );
          })}
        </div>

        {/* Wrong Answer Pause Feedback Card (exact kanji-n4-plus-plus UX) */}
        {wrongFeedback && (
          <div className="space-y-3 rounded-2xl border border-rose-300 bg-rose-50 p-4 dark:border-rose-700/70 dark:bg-rose-950/40">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-bold text-rose-800 dark:text-rose-200">
                <XCircle className="h-4 w-4 shrink-0" />
                <span>Belum tepat — pelajari jawaban benarnya dulu</span>
              </div>
              <button
                type="button"
                onClick={() => speakJapanese(q.item.r || q.item.k)}
                className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 shadow-2xs dark:bg-slate-800 dark:text-slate-200"
              >
                <Volume2 className="h-3.5 w-3.5" />
                <span>Dengarkan</span>
              </button>
            </div>
            <div className="rounded-xl bg-white/90 p-3 text-xs dark:bg-slate-900/90">
              <div className="flex flex-wrap items-baseline gap-2">
                <Jp className="text-lg font-extrabold text-slate-900 dark:text-white">
                  {q.item.k}
                </Jp>
                {q.item.r && (
                  <Jp className="font-semibold text-sky-700 dark:text-sky-400">{q.item.r}</Jp>
                )}
                <span className="font-bold text-emerald-700 dark:text-emerald-400">
                  = {q.item.m}
                </span>
              </div>
              {(q.item.exRuby || q.item.ex) && (
                <p className="mt-1.5 text-slate-700 dark:text-slate-300">
                  {q.item.exRuby ? (
                    <RubyText html={q.item.exRuby} showFurigana={state.furigana.examples} />
                  ) : (
                    <Jp>{q.item.ex}</Jp>
                  )}{' '}
                  <span className="text-slate-500">({q.item.exi})</span>
                </p>
              )}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => onMarkHard(q.item.id, activeMeta.dataset)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-900 hover:bg-amber-100 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-200"
              >
                <AlertTriangle className="h-3.5 w-3.5" />
                <span>Tandai Sulit (SRS)</span>
              </button>
              <button
                type="button"
                onClick={advanceAfterWrong}
                className="rounded-xl bg-slate-900 px-5 py-2 text-xs font-bold text-white hover:bg-slate-800 dark:bg-sky-600 dark:hover:bg-sky-500"
              >
                {pos + 1 >= questions.length ? 'Lihat Hasil (Spasi)' : 'Lanjut Soal Berikutnya (Spasi) →'}
              </button>
            </div>
          </div>
        )}

        <p className="text-center text-[11px] text-slate-400">
          Pintasan: tekan <strong>1–4</strong> atau <strong>A–D</strong> untuk menjawab ·{' '}
          <strong>Spasi/Enter</strong> lanjut setelah salah
        </p>
      </div>
    );
  }

  /* ==================== STAGE 3: RESULT (Tk parity) ==================== */
  const rightList = answersLog.filter((a) => a.isCorrect);
  const wrongList = answersLog.filter((a) => !a.isCorrect);
  const scorePct = answersLog.length > 0 ? Math.round((rightList.length / answersLog.length) * 100) : 0;

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center dark:border-slate-800 dark:bg-slate-900">
        <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
          Hasil Kuis · {getChoiceLabel(activeMeta.mode)}
        </div>
        <div className="mt-2 text-4xl font-extrabold text-sky-600 tabular dark:text-sky-400">
          {scorePct}%
        </div>
        <p className="mt-1 text-sm font-medium text-slate-600 tabular dark:text-slate-300">
          {rightList.length} benar · {wrongList.length} salah dari {answersLog.length} soal
        </p>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
          {wrongList.length > 0 && (
            <button
              type="button"
              onClick={() => {
                const wrongIds = new Set(wrongList.map((w) => w.itemId));
                const wrongItems = pool.filter((p) => wrongIds.has(p.id));
                // Include distractors from full pool if fewer than 4 wrong items
                if (wrongItems.length >= 4) {
                  startQuiz(wrongItems.length, wrongItems);
                } else {
                  startQuiz(Math.min(10, totalBank));
                }
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2.5 text-xs font-bold text-white hover:bg-amber-600"
            >
              <RotateCcw className="h-4 w-4" />
              <span>Latih Ulang ({wrongList.length} Salah)</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setStage('setup')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-sky-700"
          >
            <span>Main Kuis Baru</span>
          </button>
        </div>
      </div>

      {/* Wrong Answers Breakdown */}
      {wrongList.length > 0 && (
        <div className="space-y-2.5 rounded-2xl border border-rose-200 bg-white p-5 dark:border-rose-900/60 dark:bg-slate-900">
          <h3 className="flex items-center gap-2 text-sm font-bold text-rose-700 dark:text-rose-400">
            <XCircle className="h-4 w-4" />
            <span>Perlu Diulang ({wrongList.length} Soal Salah)</span>
          </h3>
          <div className="space-y-2">
            {wrongList.map((w) => (
              <div
                key={`${w.no}_${w.itemId}`}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-100 bg-rose-50/40 p-3 text-xs dark:border-rose-900/50 dark:bg-rose-950/20"
              >
                <div>
                  <Jp className="text-base font-bold text-slate-900 dark:text-white">{w.k}</Jp>
                  {w.r && <Jp className="ml-1.5 text-sky-700 dark:text-sky-400">{w.r}</Jp>}
                  <span className="ml-1.5 font-medium text-slate-700 dark:text-slate-300">
                    — {w.m}
                  </span>
                  <div className="mt-1 text-[11px] text-slate-500">
                    Benar: <Jp as="strong" className="text-emerald-700 dark:text-emerald-400">{w.correctLabel}</Jp> ·
                    Pilihanmu: <Jp as="strong" className="text-rose-700 dark:text-rose-400">{w.chosenLabel}</Jp>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => speakJapanese(w.r || w.k)}
                    className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                    aria-label={`Putar audio ${w.k}`}
                  >
                    <Volume2 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onMarkHard(w.itemId, activeMeta.dataset)}
                    className="rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-900 hover:bg-amber-100 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-200"
                  >
                    ⚠ Tandai Sulit
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Right Answers Summary */}
      {rightList.length > 0 && (
        <div className="space-y-2 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="flex items-center gap-2 text-sm font-bold text-emerald-700 dark:text-emerald-400">
            <CheckCircle2 className="h-4 w-4" />
            <span>Jawaban Benar ({rightList.length})</span>
          </h3>
          <div className="flex flex-wrap gap-1.5">
            {rightList.map((r) => (
              <button lang="ja"
                key={`${r.no}_${r.itemId}`}
                type="button"
                onClick={() => speakJapanese(r.r || r.k)}
                title={`${r.k} (${r.r}) = ${r.m}`}
                className="jp inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50/70 px-2.5 py-1 text-xs font-semibold text-emerald-900 hover:bg-emerald-100 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200"
              >
                <span>{r.k}</span>
                <span className="text-[10px] opacity-70">{r.m.split(/[,/]/)[0]}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {performancePanel}
      {historyModal}
    </div>
  );
}
