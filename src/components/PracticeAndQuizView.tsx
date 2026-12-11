import React, {useMemo, useState} from 'react';
import {CheckCircle2, RotateCcw, XCircle} from 'lucide-react';
import {BUNPOU_LIST} from '../data/bunpou';
import {DIAGNOSTIC_BANK} from '../data/diagnostic';
import {PRACTICE_QUESTIONS} from '../data/practice';
import {KANJI_VOCAB, KOTOBA_LIST} from '../data/vocab';
import type {AppState, DiagnosticQuestion, DiagnosticResult, PracticeQuestionKind} from '../types';
import type {MistakeInput} from '../utils/mistakes';
import {checkSentenceOrder, isProductionAnswerCorrect} from '../utils/productionMatch';
import {shuffleArray, shuffleOptions} from '../utils/shuffle';
import {RubyText} from './ShellComponents';
import {Jp} from './Jp';

/* ==================== 1. AUTO QUIZ ENGINE ==================== */
export function QuizEngineView({
  onFinish,
}: {
  onFinish: (cat: 'kanji' | 'kotoba' | 'bunpou', correct: number, total: number) => void;
}) {
  const [mode, setMode] = useState<'kanji-read' | 'kanji-mean' | 'kotoba-mean' | 'bunpou'>('kanji-read');
  const [seed, setSeed] = useState(1);
  const [qIdx, setQIdx] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [done, setDone] = useState(false);

  const questions = useMemo(() => {
    const count = 10;
    if (mode === 'kanji-read' || mode === 'kanji-mean') {
      const pool = shuffleArray(KANJI_VOCAB).slice(0, count);
      return pool.map((item, i) => {
        const distractors = shuffleArray(KANJI_VOCAB.filter((x) => x.id !== item.id))
          .slice(0, 3)
          .map((d) => (mode === 'kanji-read' ? d.r : d.m));
        const rawOpts = [mode === 'kanji-read' ? item.r : item.m, ...distractors];
        const sh = shuffleOptions(rawOpts, 0, `qz_${mode}_${seed}_${i}`);
        return {
          prompt:
            mode === 'kanji-read'
              ? `Cara baca untuk 「${item.k}」 adalah...`
              : `Arti kata 「${item.k}（${item.r}）」 adalah...`,
          opts: sh.options,
          correctIndex: sh.correctIndex,
          explain: `${item.k}（${item.r}）= ${item.m}. Contoh: ${item.ex} (${item.exi})`,
        };
      });
    }
    if (mode === 'kotoba-mean') {
      const pool = shuffleArray(KOTOBA_LIST).slice(0, count);
      return pool.map((item, i) => {
        const distractors = shuffleArray(KOTOBA_LIST.filter((x) => x.id !== item.id))
          .slice(0, 3)
          .map((d) => d.m);
        const sh = shuffleOptions([item.m, ...distractors], 0, `qz_kt_${seed}_${i}`);
        return {
          prompt: `Arti Kotoba 「${item.k}（${item.r}）」 adalah...`,
          opts: sh.options,
          correctIndex: sh.correctIndex,
          explain: `${item.k}（${item.r}）= ${item.m}. (${item.dif})`,
        };
      });
    }
    const pool = shuffleArray(BUNPOU_LIST).slice(0, count);
    return pool.map((item, i) => {
      const distractors = shuffleArray(BUNPOU_LIST.filter((x) => x.id !== item.id))
        .slice(0, 3)
        .map((d) => d.m);
      const sh = shuffleOptions([item.m, ...distractors], 0, `qz_bp_${seed}_${i}`);
      return {
        prompt: `Makna pola Bunpou 「${item.p}」 adalah...`,
        opts: sh.options,
        correctIndex: sh.correctIndex,
        explain: `${item.p} = ${item.m}. ${item.d}`,
      };
    });
  }, [mode, seed]);

  const current = questions[qIdx];

  const restart = (nextMode = mode) => {
    setMode(nextMode);
    setSeed((s) => s + 1);
    setQIdx(0);
    setPicked(null);
    setScore(0);
    setDone(false);
  };

  const choose = (optIdx: number) => {
    if (picked !== null) return;
    setPicked(optIdx);
    const isRight = optIdx === current.correctIndex;
    const nextScore = isRight ? score + 1 : score;
    if (isRight) setScore(nextScore);

    if (qIdx + 1 === questions.length) {
      const cat = mode === 'bunpou' ? 'bunpou' : mode === 'kotoba-mean' ? 'kotoba' : 'kanji';
      onFinish(cat, nextScore, questions.length);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div className="flex flex-wrap gap-1.5 rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
        {(
          [
            ['kanji-read', 'Bacaan Kanji'],
            ['kanji-mean', 'Arti Kanji'],
            ['kotoba-mean', 'Arti Kotoba'],
            ['bunpou', 'Pola Bunpou'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => restart(id)}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
              mode === id
                ? 'bg-sky-600 text-white'
                : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {done ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
          <div className="text-3xl font-extrabold text-sky-600 tabular">
            {score} / {questions.length}
          </div>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
            Akurasi {Math.round((score / questions.length) * 100)}% — hasil tercatat ke Analitik.
          </p>
          <button
            type="button"
            onClick={() => restart()}
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-700"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Kuis Baru (10 Soal)</span>
          </button>
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs text-slate-500 tabular dark:text-slate-400">
            <span>
              Soal {qIdx + 1} / {questions.length}
            </span>
            <span>Skor: {score}</span>
          </div>
          <Jp as="h3" className="mt-3 text-lg font-bold text-slate-900 dark:text-white">
            {current.prompt}
          </Jp>
          <div className="mt-4 space-y-2">
            {current.opts.map((opt, idx) => {
              const isCorrect = idx === current.correctIndex;
              const isPicked = picked === idx;
              let cls =
                'border-slate-200 bg-white text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200';
              if (picked !== null) {
                if (isCorrect) cls = 'border-emerald-500 bg-emerald-50 text-emerald-900 dark:bg-emerald-500/15 dark:text-emerald-200';
                else if (isPicked) cls = 'border-rose-500 bg-rose-50 text-rose-900 dark:bg-rose-500/15 dark:text-rose-200';
              }
              return (
                <button lang="ja"
                  key={idx}
                  type="button"
                  disabled={picked !== null}
                  onClick={() => choose(idx)}
                  className={`jp flex w-full items-center gap-2.5 rounded-lg border px-3.5 py-2.5 text-left text-sm font-medium ${cls}`}
                >
                  <span className="font-mono font-bold">{String.fromCharCode(65 + idx)}.</span>
                  <span>{opt}</span>
                </button>
              );
            })}
          </div>
          {picked !== null && (
            <div className="mt-4 space-y-3">
              <Jp as="div" className="rounded-lg bg-slate-50 p-3 text-xs text-slate-700 dark:bg-slate-800/70 dark:text-slate-300">
                {current.explain}
              </Jp>
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    if (qIdx + 1 >= questions.length) setDone(true);
                    else {
                      setQIdx((i) => i + 1);
                      setPicked(null);
                    }
                  }}
                  className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white dark:bg-sky-600"
                >
                  {qIdx + 1 >= questions.length ? 'Lihat Hasil' : 'Lanjut →'}
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* ==================== 2. PRODUCTION DRILLS (Tolerant Fill & ★ Ordering) ==================== */
export function ProductionDrillsView({
  onRecordResult,
  showFurigana = true,
}: {
  onRecordResult: (correct: boolean) => void;
  showFurigana?: boolean;
}) {
  const [kindFilter, setKindFilter] = useState<'ALL' | PracticeQuestionKind>('fill');
  const [idx, setIdx] = useState(0);
  const [fillInput, setFillInput] = useState('');
  const [orderSelection, setOrderSelection] = useState<number[]>([]);
  const [pickedMcq, setPickedMcq] = useState<number | null>(null);
  const [checked, setChecked] = useState<null | boolean>(null);

  const list = useMemo(
    () =>
      kindFilter === 'ALL'
        ? PRACTICE_QUESTIONS
        : PRACTICE_QUESTIONS.filter((q) => q.kind === kindFilter),
    [kindFilter]
  );

  const item = list[Math.min(idx, Math.max(0, list.length - 1))] || PRACTICE_QUESTIONS[0];

  const shuffledMcq = useMemo(() => {
    if (item.kind !== 'mcq' || !item.opts) return null;
    return shuffleOptions(item.opts, item.a ?? 0, `drill_${item.id}`);
  }, [item]);

  const reset = () => {
    setFillInput('');
    setOrderSelection([]);
    setPickedMcq(null);
    setChecked(null);
  };

  const checkFill = (e: React.FormEvent) => {
    e.preventDefault();
    if (checked !== null || !item.acceptedAnswers) return;
    const ok = isProductionAnswerCorrect(fillInput, item.acceptedAnswers);
    setChecked(ok);
    onRecordResult(ok);
  };

  const toggleOrderFragment = (fragIdx: number) => {
    if (checked !== null) return;
    setOrderSelection((prev) =>
      prev.includes(fragIdx) ? prev.filter((x) => x !== fragIdx) : [...prev, fragIdx]
    );
  };

  const checkOrder = () => {
    if (checked !== null || !item.correctOrder) return;
    const ok = checkSentenceOrder(orderSelection, item.correctOrder);
    setChecked(ok);
    onRecordResult(ok);
  };

  const pickMcq = (optIdx: number) => {
    if (checked !== null || !shuffledMcq) return;
    setPickedMcq(optIdx);
    const ok = optIdx === shuffledMcq.correctIndex;
    setChecked(ok);
    onRecordResult(ok);
  };

  const fillCount = PRACTICE_QUESTIONS.filter((q) => q.kind === 'fill').length;
  const orderCount = PRACTICE_QUESTIONS.filter((q) => q.kind === 'order').length;
  const mcqCount = PRACTICE_QUESTIONS.filter((q) => q.kind === 'mcq').length;

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div className="flex flex-wrap gap-1.5 rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
        {(
          [
            ['fill', `Isian Produksi (${fillCount})`],
            ['order', `Susun Kalimat ★ (${orderCount})`],
            ['mcq', `Pilihan Ganda (${mcqCount})`],
            ['ALL', `Semua (${PRACTICE_QUESTIONS.length})`],
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            type="button"
            onClick={() => {
              setKindFilter(k);
              setIdx(0);
              reset();
            }}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
              kindFilter === k
                ? 'bg-sky-600 text-white'
                : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between text-xs text-slate-500 tabular dark:text-slate-400">
          <span>
            {item.type} · {item.lv}
          </span>
          <span>
            {idx + 1} / {list.length}
          </span>
        </div>

        <p className="mt-3 text-lg font-bold leading-relaxed text-slate-900 dark:text-white">
          <RubyText html={item.q} showFurigana={showFurigana} />
        </p>

        {/* Fill-in-the-blank (Tolerant Kana/Kanji matching) */}
        {item.kind === 'fill' && (
          <form onSubmit={checkFill} className="mt-4 space-y-3">
            {item.hint && (
              <p className="text-xs text-slate-500 dark:text-slate-400">Petunjuk: {item.hint}</p>
            )}
            <div className="flex gap-2">
              <input lang="ja"
                type="text"
                value={fillInput}
                disabled={checked !== null}
                onChange={(e) => setFillInput(e.target.value)}
                placeholder="Ketik jawaban dalam kanji atau hiragana/katakana..."
                className="jp flex-1 rounded-lg border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
              <button
                type="submit"
                disabled={checked !== null || !fillInput.trim()}
                className="rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-700 disabled:opacity-45"
              >
                Periksa
              </button>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Pencocokan toleran: menerima variasi kanji &amp; kana serta mengabaikan spasi/tanda baca.
            </p>
          </form>
        )}

        {/* Interactive Sentence Ordering (★ JLPT) */}
        {item.kind === 'order' && item.fragments && (
          <div className="mt-4 space-y-4">
            <div className="grid grid-cols-4 gap-2">
              {[0, 1, 2, 3].map((slot) => {
                const fragIdx = orderSelection[slot];
                const text = fragIdx !== undefined ? item.fragments![fragIdx] : '';
                const isStar = slot === item.starPosition;
                return (
                  <button lang="ja"
                    key={slot}
                    type="button"
                    disabled={checked !== null || fragIdx === undefined}
                    onClick={() => fragIdx !== undefined && toggleOrderFragment(fragIdx)}
                    className={`jp min-h-[48px] rounded-lg border p-2 text-center text-xs font-semibold ${
                      isStar
                        ? 'border-amber-400 bg-amber-50/70 text-amber-900 dark:bg-amber-500/10 dark:text-amber-200'
                        : 'border-slate-200 bg-slate-50 text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white'
                    }`}
                  >
                    <div className="text-[10px] opacity-60">{isStar ? '★' : slot + 1}</div>
                    <div>{text || '___'}</div>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap gap-2">
              {item.fragments.map((frag, fIdx) => {
                const used = orderSelection.includes(fIdx);
                return (
                  <button lang="ja"
                    key={fIdx}
                    type="button"
                    disabled={checked !== null || used}
                    onClick={() => toggleOrderFragment(fIdx)}
                    className={`jp rounded-lg border px-3 py-2 text-xs font-semibold transition ${
                      used
                        ? 'border-slate-200 bg-slate-100 text-slate-400 line-through dark:border-slate-800 dark:bg-slate-800'
                        : 'border-sky-300 bg-white text-slate-900 hover:bg-sky-50 dark:border-sky-500/50 dark:bg-slate-900 dark:text-white'
                    }`}
                  >
                    {frag}
                  </button>
                );
              })}
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                disabled={checked !== null || orderSelection.length !== 4}
                onClick={checkOrder}
                className="rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-700 disabled:opacity-45"
              >
                Periksa Urutan
              </button>
              <button
                type="button"
                disabled={checked !== null || orderSelection.length === 0}
                onClick={() => setOrderSelection([])}
                className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 dark:border-slate-700 dark:text-slate-300"
              >
                Reset Slot
              </button>
            </div>
          </div>
        )}

        {/* MCQ Drill */}
        {item.kind === 'mcq' && shuffledMcq && (
          <div className="mt-4 space-y-2">
            {shuffledMcq.options.map((opt, optIdx) => {
              const isCorrect = optIdx === shuffledMcq.correctIndex;
              const isPicked = pickedMcq === optIdx;
              let cls =
                'border-slate-200 bg-white text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200';
              if (checked !== null) {
                if (isCorrect) cls = 'border-emerald-500 bg-emerald-50 text-emerald-900 dark:bg-emerald-500/15 dark:text-emerald-200';
                else if (isPicked) cls = 'border-rose-500 bg-rose-50 text-rose-900 dark:bg-rose-500/15 dark:text-rose-200';
              }
              return (
                <button lang="ja"
                  key={optIdx}
                  type="button"
                  disabled={checked !== null}
                  onClick={() => pickMcq(optIdx)}
                  className={`jp flex w-full items-center gap-2.5 rounded-lg border px-3.5 py-2.5 text-left text-sm font-medium ${cls}`}
                >
                  <span className="font-mono font-bold">{String.fromCharCode(65 + optIdx)}.</span>
                  <RubyText html={opt} showFurigana={showFurigana} />
                </button>
              );
            })}
          </div>
        )}

        {/* Feedback */}
        {checked !== null && (
          <div
            className={`mt-4 rounded-xl border p-3.5 text-xs ${
              checked
                ? 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-500/40 dark:bg-emerald-500/10 dark:text-emerald-200'
                : 'border-rose-300 bg-rose-50 text-rose-900 dark:border-rose-500/40 dark:bg-rose-500/10 dark:text-rose-200'
            }`}
          >
            <div className="flex items-center gap-1.5 font-bold">
              {checked ? <CheckCircle2 className="h-4 w-4" /> : <XCircle className="h-4 w-4" />}
              <span>{checked ? 'Benar!' : 'Belum tepat'}</span>
            </div>
            {item.kind === 'fill' && item.acceptedAnswers && (
              <Jp as="div" className="mt-1">
                Jawaban diterima: <strong>{item.acceptedAnswers.join(' / ')}</strong>
              </Jp>
            )}
            <p className="mt-1.5 leading-relaxed">
              <RubyText html={item.d} showFurigana={showFurigana} />
            </p>
          </div>
        )}

        <div className="mt-5 flex justify-between border-t border-slate-100 pt-4 dark:border-slate-800">
          <button
            type="button"
            disabled={idx <= 0}
            onClick={() => {
              setIdx((i) => Math.max(0, i - 1));
              reset();
            }}
            className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 disabled:opacity-40 dark:border-slate-700 dark:text-slate-300"
          >
            ← Sebelumnya
          </button>
          <button
            type="button"
            onClick={() => {
              setIdx((i) => (i + 1 < list.length ? i + 1 : 0));
              reset();
            }}
            className="rounded-lg bg-slate-900 px-4 py-1.5 text-xs font-semibold text-white dark:bg-sky-600"
          >
            Soal Berikutnya →
          </button>
        </div>
      </div>
    </div>
  );
}

/* ==================== 3. DIAGNOSTIC TEST (24 from 474 Bank) ==================== */
export function DiagnosticView({
  state,
  onComplete,
  onAddMistakes,
}: {
  state: AppState;
  onComplete: (res: DiagnosticResult) => void;
  onAddMistakes?: (items: MistakeInput[]) => void;
}) {
  const [running, setRunning] = useState(false);
  const [questions, setQuestions] = useState<
    (DiagnosticQuestion & {shuffled: ReturnType<typeof shuffleOptions>})[]
  >([]);
  const [idx, setIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [finished, setFinished] = useState<DiagnosticResult | null>(null);

  const startDiagnostic = () => {
    const cats: DiagnosticQuestion['cat'][] = ['n3k', 'n3v', 'n3g', 'n2k', 'n2v', 'n2g'];
    const picked: (DiagnosticQuestion & {shuffled: ReturnType<typeof shuffleOptions>})[] = [];
    for (const c of cats) {
      const pool = shuffleArray(DIAGNOSTIC_BANK.filter((q) => q.cat === c)).slice(0, 4);
      for (const q of pool) {
        picked.push({
          ...q,
          shuffled: shuffleOptions(q.opts, q.a, `diag_${q.id}_${Date.now()}`),
        });
      }
    }
    setQuestions(picked);
    setIdx(0);
    setAnswers({});
    setFinished(null);
    setRunning(true);
  };

  const selectAnswer = (optIdx: number) => {
    const next = {...answers, [idx]: optIdx};
    setAnswers(next);
    if (idx + 1 < questions.length) {
      setIdx(idx + 1);
    } else {
      const byCategory: DiagnosticResult['byCategory'] = {
        n3k: {correct: 0, total: 0},
        n3v: {correct: 0, total: 0},
        n3g: {correct: 0, total: 0},
        n2k: {correct: 0, total: 0},
        n2v: {correct: 0, total: 0},
        n2g: {correct: 0, total: 0},
      };
      let totalCorrect = 0;
      const weakTags = new Set<string>();
      const wrongMistakes: MistakeInput[] = [];
      questions.forEach((q, i) => {
        byCategory[q.cat].total += 1;
        if (next[i] === q.shuffled.correctIndex) {
          byCategory[q.cat].correct += 1;
          totalCorrect += 1;
        } else {
          if (q.tags) {
            q.tags.forEach((t) => weakTags.add(t));
          }
          wrongMistakes.push({
            id: `diag_${q.id}`,
            source: 'diagnostic',
            categoryLabel: `Diagnostik · ${q.type} (${q.lv})`,
            prompt: q.q,
            options: q.shuffled.options,
            correctIndex: q.shuffled.correctIndex,
            lastPickedIndex: next[i],
            explanation: q.d || `Jawaban benar: ${q.shuffled.options[q.shuffled.correctIndex]}`,
          });
        }
      });
      const result: DiagnosticResult = {
        date: new Date().toISOString().slice(0, 10),
        totalCorrect,
        totalQuestions: questions.length,
        byCategory,
        weakTags: Array.from(weakTags),
      };
      if (wrongMistakes.length > 0) {
        onAddMistakes?.(wrongMistakes);
      }
      setFinished(result);
      setRunning(false);
      onComplete(result);
    }
  };

  const catLabels: Record<keyof DiagnosticResult['byCategory'], string> = {
    n3k: 'Kanji N3',
    n3v: 'Kotoba N3',
    n3g: 'Bunpou N3',
    n2k: 'Kanji N2',
    n2v: 'Kotoba N2',
    n2g: 'Bunpou N2',
  };

  if (running && questions[idx]) {
    const q = questions[idx];
    return (
      <div className="mx-auto max-w-2xl rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between text-xs text-slate-500 tabular dark:text-slate-400">
          <span>
            Diagnostik · {catLabels[q.cat]} · {q.type}
          </span>
          <span>
            {idx + 1} / {questions.length}
          </span>
        </div>
        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
          <div
            className="h-full bg-sky-600 transition-all"
            style={{width: `${((idx + 1) / questions.length) * 100}%`}}
          />
        </div>
        <Jp as="h3" className="mt-4 text-lg font-bold text-slate-900 dark:text-white">
          <RubyText html={q.q} showFurigana={state.furigana.quiz} />
        </Jp>
        <div className="mt-4 space-y-2">
          {q.shuffled.options.map((opt, i) => (
            <button lang="ja"
              key={i}
              type="button"
              onClick={() => selectAnswer(i)}
              className="jp flex w-full items-center gap-2.5 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-left text-sm font-medium text-slate-800 transition hover:border-sky-400 hover:bg-sky-50/60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <span className="font-mono font-bold">{String.fromCharCode(65 + i)}.</span>
              <RubyText html={opt} showFurigana={state.furigana.quiz} />
            </button>
          ))}
        </div>
      </div>
    );
  }

  const displayResult = finished || state.lastDiagnostic;

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-base font-bold text-slate-900 dark:text-white">
          Tes Diagnostik JLPT N3 → N2 (Bank {DIAGNOSTIC_BANK.length} Soal)
        </h2>
        <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
          Mengambil 24 soal seimbang (4 soal per kategori: Kanji, Kotoba, Bunpou level N3 &amp; N2) dengan urutan opsi acak. Hasil langsung memperbarui Rencana Belajar Otomatis di Beranda.
        </p>
        <button
          type="button"
          onClick={startDiagnostic}
          className="mt-4 rounded-lg bg-sky-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-sky-700"
        >
          {displayResult ? 'Mulai Tes Diagnostik Baru' : 'Mulai Tes Diagnostik (24 Soal)'}
        </button>
      </div>

      {displayResult && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Hasil Diagnostik ({displayResult.date})
            </h3>
            <span className="text-sm font-extrabold text-sky-600 tabular">
              {displayResult.totalCorrect} / {displayResult.totalQuestions} (
              {Math.round((displayResult.totalCorrect / displayResult.totalQuestions) * 100)}%)
            </span>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            {(Object.keys(catLabels) as (keyof DiagnosticResult['byCategory'])[]).map((k) => {
              const row = displayResult.byCategory[k];
              const pct = row.total > 0 ? Math.round((row.correct / row.total) * 100) : 0;
              return (
                <div
                  key={k}
                  className="rounded-lg border border-slate-200 p-3 dark:border-slate-800"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      {catLabels[k]}
                    </span>
                    <span className="font-bold tabular text-slate-900 dark:text-white">
                      {row.correct}/{row.total} ({pct}%)
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className={`h-full rounded-full ${pct >= 75 ? 'bg-emerald-600' : pct >= 50 ? 'bg-amber-500' : 'bg-rose-600'}`}
                      style={{width: `${pct}%`}}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
