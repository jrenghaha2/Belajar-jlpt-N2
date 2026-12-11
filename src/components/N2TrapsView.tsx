import {useMemo, useState} from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  GitMerge,
  Play,
  RotateCcw,
  Volume2,
  XCircle,
} from 'lucide-react';
import {COMPOUND_VERBS, CONFUSABLE_KANJI} from '../data/n2Traps';
import type {AppState} from '../types';
import type {MistakeInput} from '../utils/mistakes';
import {shuffleArray, shuffleOptions} from '../utils/shuffle';
import {speakJapanese} from '../utils/tts';
import {RubyText} from './ShellComponents';
import {Jp} from './Jp';

type TrapMode = 'compound' | 'confusable';

export function N2TrapsView({
  state,
  onAddMistakes,
  onRecordQuiz,
}: {
  state: AppState;
  onAddMistakes: (items: MistakeInput[]) => void;
  onRecordQuiz: (category: 'kanji' | 'kotoba', correct: number, total: number) => void;
}) {
  const [mode, setMode] = useState<TrapMode>('compound');
  const [suffixFilter, setSuffixFilter] = useState<string>('ALL');
  const [search, setSearch] = useState('');

  // Quick Quiz state for Compound Verbs
  const [cvQuizActive, setCvQuizActive] = useState(false);
  const [cvQuizSeed, setCvQuizSeed] = useState(1);
  const [cvQuizAns, setCvQuizAns] = useState<Record<string, number>>({});

  // Inline / Full Quiz state for Confusable Kanji
  const [ckAns, setCkAns] = useState<Record<string, number>>({});
  const [ckSeed, setCkSeed] = useState(1);

  const suffixGroups = useMemo(() => {
    const map = new Map<string, {suffix: string; meaning: string; count: number}>();
    for (const v of COMPOUND_VERBS) {
      const existing = map.get(v.suffix);
      if (existing) existing.count += 1;
      else map.set(v.suffix, {suffix: v.suffix, meaning: v.suffixMeaning, count: 1});
    }
    return Array.from(map.values());
  }, []);

  const filteredCompounds = useMemo(() => {
    const q = search.trim().toLowerCase();
    return COMPOUND_VERBS.filter((v) => {
      if (suffixFilter !== 'ALL' && v.suffix !== suffixFilter) return false;
      if (!q) return true;
      return (
        v.word.toLowerCase().includes(q) ||
        v.reading.toLowerCase().includes(q) ||
        v.meaning.toLowerCase().includes(q) ||
        v.suffix.toLowerCase().includes(q)
      );
    });
  }, [suffixFilter, search]);

  const cvQuizItems = useMemo(() => {
    void cvQuizSeed;
    const pool = shuffleArray(COMPOUND_VERBS).slice(0, 10);
    return pool.map((item, idx) => {
      const distractors = shuffleArray(COMPOUND_VERBS.filter((x) => x.id !== item.id))
        .slice(0, 3)
        .map((x) => x.meaning);
      const shuffled = shuffleOptions([item.meaning, ...distractors], 0, `cvq_${cvQuizSeed}_${idx}`);
      return {item, shuffled};
    });
  }, [cvQuizSeed]);

  const filteredConfusables = useMemo(() => {
    const q = search.trim().toLowerCase();
    return CONFUSABLE_KANJI.filter((pair) => {
      if (!q) return true;
      return (
        pair.title.toLowerCase().includes(q) ||
        pair.diffHint.toLowerCase().includes(q) ||
        pair.chars.some(
          (c) =>
            c.kanji.includes(q) ||
            c.reading.toLowerCase().includes(q) ||
            c.meaning.toLowerCase().includes(q) ||
            c.exampleWord.includes(q)
        )
      );
    }).map((pair) => ({
      ...pair,
      shuffledQuiz: shuffleOptions(pair.quiz.opts, pair.quiz.a, `ck_${pair.id}_${ckSeed}`),
    }));
  }, [search, ckSeed]);

  const answerCvQuiz = (
    qItem: (typeof cvQuizItems)[number],
    optIdx: number
  ) => {
    if (cvQuizAns[qItem.item.id] !== undefined) return;
    const next = {...cvQuizAns, [qItem.item.id]: optIdx};
    setCvQuizAns(next);
    const ok = optIdx === qItem.shuffled.correctIndex;
    if (!ok) {
      onAddMistakes([
        {
          id: `trap_cv_${qItem.item.id}`,
          source: 'traps',
          categoryLabel: `複合動詞 · ${qItem.item.suffix}`,
          prompt: `Arti kata kerja majemuk 「${qItem.item.word}（${qItem.item.reading}）」 adalah...`,
          options: qItem.shuffled.options,
          correctIndex: qItem.shuffled.correctIndex,
          lastPickedIndex: optIdx,
          explanation: `${qItem.item.word} (${qItem.item.reading}) = ${qItem.item.meaning}. Contoh: ${qItem.item.ex} (${qItem.item.exi})`,
        },
      ]);
    }
    if (Object.keys(next).length === cvQuizItems.length) {
      const correct = cvQuizItems.filter(
        (x) => next[x.item.id] === x.shuffled.correctIndex
      ).length;
      onRecordQuiz('kotoba', correct, cvQuizItems.length);
    }
  };

  const answerConfusable = (
    pair: (typeof filteredConfusables)[number],
    optIdx: number
  ) => {
    if (ckAns[pair.id] !== undefined) return;
    setCkAns((prev) => ({...prev, [pair.id]: optIdx}));
    const ok = optIdx === pair.shuffledQuiz.correctIndex;
    onRecordQuiz('kanji', ok ? 1 : 0, 1);
    if (!ok) {
      onAddMistakes([
        {
          id: `trap_ck_${pair.id}`,
          source: 'traps',
          categoryLabel: `似てる漢字 · ${pair.title}`,
          prompt: pair.quiz.q,
          options: pair.shuffledQuiz.options,
          correctIndex: pair.shuffledQuiz.correctIndex,
          lastPickedIndex: optIdx,
          explanation: `${pair.quiz.d} Tips: ${pair.diffHint}`,
        },
      ]);
    }
  };

  return (
    <div className="space-y-4">
      {/* Mode Switcher & Search */}
      <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold tracking-wider text-amber-600 uppercase dark:text-amber-400">
              Materi Jebakan Khusus JLPT N2
            </p>
            <h2 className="mt-0.5 text-base font-bold text-slate-900 dark:text-white">
              複合動詞 (Kata Kerja Majemuk) &amp; 似てる漢字 (Kanji Mirip)
            </h2>
            <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
              Dua sumber jebakan terbesar di soal 文字・語彙 N2. Jawaban salah di kuis langsung tercatat ke <strong>Bank Salah</strong>.
            </p>
          </div>

          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari kata, kanji, akhiran, arti..."
            className="w-56 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
          <div className="flex flex-wrap gap-2" role="tablist" aria-label="Pilih kategori jebakan N2">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'compound'}
              onClick={() => setMode('compound')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition ${
                mode === 'compound'
                  ? 'bg-sky-600 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              <GitMerge className="h-3.5 w-3.5" />
              <span>複合動詞 ({COMPOUND_VERBS.length} Kata · 12 Akhiran)</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'confusable'}
              onClick={() => setMode('confusable')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition ${
                mode === 'confusable'
                  ? 'bg-amber-600 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              <Eye className="h-3.5 w-3.5" />
              <span>似てる漢字 ({CONFUSABLE_KANJI.length} Pasangan Jebakan)</span>
            </button>
          </div>

          {mode === 'compound' ? (
            <button
              type="button"
              onClick={() => {
                setCvQuizActive((v) => !v);
                setCvQuizAns({});
                setCvQuizSeed((s) => s + 1);
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                cvQuizActive
                  ? 'border border-slate-300 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                  : 'bg-slate-900 text-white hover:bg-slate-800 dark:bg-sky-600'
              }`}
            >
              <Play className="h-3.5 w-3.5" />
              <span>{cvQuizActive ? 'Kembali ke Daftar' : 'Kuis Cepat 複合動詞 (10 Soal)'}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setCkAns({});
                setCkSeed((s) => s + 1);
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset &amp; Acak Kuis Kanji</span>
            </button>
          )}
        </div>
      </div>

      {/* MODE 1: COMPOUND VERBS (複合動詞) */}
      {mode === 'compound' && !cvQuizActive && (
        <div className="space-y-4">
          {/* 12 Suffix Filter Buttons */}
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setSuffixFilter('ALL')}
              className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                suffixFilter === 'ALL'
                  ? 'border-sky-500 bg-sky-50 text-sky-900 dark:border-sky-500 dark:bg-sky-950/60 dark:text-sky-200'
                  : 'border-slate-200 bg-white text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
              }`}
            >
              Semua Akhiran ({COMPOUND_VERBS.length})
            </button>
            {suffixGroups.map((g) => (
              <button lang="ja"
                key={g.suffix}
                type="button"
                onClick={() => setSuffixFilter(g.suffix)}
                className={`jp rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                  suffixFilter === g.suffix
                    ? 'border-sky-500 bg-sky-50 text-sky-900 dark:border-sky-500 dark:bg-sky-950/60 dark:text-sky-200'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
                }`}
              >
                {g.suffix.split('（')[0]} ({g.count})
              </button>
            ))}
          </div>

          {suffixFilter !== 'ALL' && (
            <div className="rounded-xl border border-sky-200 bg-sky-50/70 px-4 py-2.5 text-xs text-sky-900 dark:border-sky-800 dark:bg-sky-950/40 dark:text-sky-200">
              <Jp as="strong">{suffixFilter}:</Jp>{' '}
              {suffixGroups.find((g) => g.suffix === suffixFilter)?.meaning}
            </div>
          )}

          <div className="grid gap-3 md:grid-cols-2">
            {filteredCompounds.map((v) => (
              <div
                key={v.id}
                className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-baseline gap-2">
                      <Jp className="text-lg font-extrabold text-slate-900 dark:text-white">
                        {v.word}
                      </Jp>
                      <Jp className="text-xs font-semibold text-sky-700 dark:text-sky-400">
                        {v.reading}
                      </Jp>
                      <Jp className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                        {v.suffix.split('（')[0]}
                      </Jp>
                    </div>
                    <p className="mt-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                      {v.meaning}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => speakJapanese(v.reading || v.word)}
                    aria-label={`Putar suara ${v.word}`}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-sky-50 text-sky-700 hover:bg-sky-100 dark:bg-sky-950/60 dark:text-sky-300"
                  >
                    <Volume2 className="h-4 w-4" />
                  </button>
                </div>

                <div className="mt-2.5 rounded-lg bg-slate-50 p-2.5 text-xs dark:bg-slate-800/60">
                  <RubyText
                    html={v.exRuby}
                    showFurigana={state.furigana.examples}
                    className="text-sm text-slate-900 dark:text-slate-100"
                  />
                  <div className="mt-1 text-slate-500 dark:text-slate-400">{v.exi}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* MODE 1B: COMPOUND VERBS QUICK QUIZ */}
      {mode === 'compound' && cvQuizActive && (
        <div className="space-y-3">
          <div className="flex items-center justify-between rounded-xl border border-sky-200 bg-sky-50/70 px-4 py-3 text-xs dark:border-sky-800 dark:bg-sky-950/40">
            <span className="font-bold text-sky-900 dark:text-sky-200">
              Kuis Cepat 複合動詞 · Terjawab {Object.keys(cvQuizAns).length}/{cvQuizItems.length}
            </span>
            <button
              type="button"
              onClick={() => {
                setCvQuizAns({});
                setCvQuizSeed((s) => s + 1);
              }}
              className="font-bold text-sky-700 hover:underline dark:text-sky-300"
            >
              Buat 10 Soal Baru
            </button>
          </div>

          {cvQuizItems.map((qItem, idx) => {
            const picked = cvQuizAns[qItem.item.id];
            const revealed = picked !== undefined;
            return (
              <div
                key={qItem.item.id}
                className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex items-center justify-between">
                  <div className="text-xs font-medium text-slate-500">
                    Soal {idx + 1} · Akhiran <Jp className="font-bold">{qItem.item.suffix.split('（')[0]}</Jp>
                  </div>
                  <button
                    type="button"
                    onClick={() => speakJapanese(qItem.item.reading)}
                    className="rounded p-1 text-sky-600 hover:bg-sky-50 dark:hover:bg-slate-800"
                    aria-label={`Dengarkan ${qItem.item.word}`}
                  >
                    <Volume2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                <Jp as="div" className="mt-1 text-xl font-extrabold text-slate-900 dark:text-white">
                  {qItem.item.word}{' '}
                  <span className="text-sm font-medium text-sky-700 dark:text-sky-400">
                    （{qItem.item.reading}）
                  </span>
                </Jp>
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  {qItem.shuffled.options.map((opt, oIdx) => {
                    const isCorrect = oIdx === qItem.shuffled.correctIndex;
                    const isPicked = picked === oIdx;
                    let cls =
                      'border-slate-200 bg-white text-slate-800 hover:border-sky-400 hover:bg-sky-50/40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200';
                    if (revealed) {
                      if (isCorrect)
                        cls =
                          'border-emerald-500 bg-emerald-50 text-emerald-900 dark:bg-emerald-500/15 dark:text-emerald-200';
                      else if (isPicked)
                        cls =
                          'border-rose-500 bg-rose-50 text-rose-900 dark:bg-rose-500/15 dark:text-rose-200';
                      else cls = 'border-slate-200 opacity-50 dark:border-slate-800';
                    }
                    return (
                      <button
                        key={oIdx}
                        type="button"
                        disabled={revealed}
                        onClick={() => answerCvQuiz(qItem, oIdx)}
                        className={`rounded-lg border px-3 py-2 text-left text-xs font-semibold transition ${cls}`}
                      >
                        {String.fromCharCode(65 + oIdx)}. {opt}
                      </button>
                    );
                  })}
                </div>
                {revealed && (
                  <p className="mt-2.5 text-xs text-slate-600 dark:text-slate-400">
                    <RubyText
                      html={qItem.item.exRuby}
                      showFurigana={state.furigana.examples}
                      className="font-semibold text-slate-900 dark:text-white"
                    />{' '}
                    — {qItem.item.exi}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* MODE 2: CONFUSABLE KANJI (似てる漢字) */}
      {mode === 'confusable' && (
        <div className="grid gap-4 lg:grid-cols-2">
          {filteredConfusables.map((pair) => {
            const picked = ckAns[pair.id];
            const revealed = picked !== undefined;
            return (
              <div
                key={pair.id}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <Jp as="h3" className="text-lg font-extrabold text-slate-900 dark:text-white">
                      {pair.title}
                    </Jp>
                    <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                      <AlertTriangle className="h-3 w-3" />
                      <span>Jebakan Visual</span>
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-amber-900 dark:text-amber-300">
                    {pair.diffHint}
                  </p>

                  <div
                    className={`mt-3 grid gap-2 ${
                      pair.chars.length >= 3 ? 'grid-cols-3' : 'grid-cols-2'
                    }`}
                  >
                    {pair.chars.map((c) => (
                      <div
                        key={c.kanji}
                        className="rounded-lg border border-slate-200 bg-slate-50/70 p-2.5 dark:border-slate-800 dark:bg-slate-800/50"
                      >
                        <div className="flex items-baseline justify-between gap-1">
                          <Jp className="text-2xl font-extrabold text-slate-900 dark:text-white">
                            {c.kanji}
                          </Jp>
                          <Jp className="text-[10px] font-semibold text-sky-700 dark:text-sky-400">
                            {c.reading}
                          </Jp>
                        </div>
                        <div className="mt-1 text-xs font-bold text-emerald-700 dark:text-emerald-400">
                          {c.meaning}
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                          {c.radicalHint}
                        </div>
                        <Jp as="div" className="mt-1.5 border-t border-slate-200/70 pt-1.5 text-[11px] text-slate-700 dark:border-slate-700 dark:text-slate-300">
                          <strong>{c.exampleWord}</strong>（{c.exampleReading}）· {c.exampleMeaning}
                        </Jp>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Mini Trap Quiz inside card */}
                <div className="mt-4 border-t border-slate-100 pt-3 dark:border-slate-800">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Tes Cepat Jebakan
                  </div>
                  <Jp as="p" className="mt-1 text-xs font-bold text-slate-900 dark:text-white">
                    <RubyText html={pair.quiz.q} showFurigana={state.furigana.quiz} />
                  </Jp>
                  <div className="mt-2 grid grid-cols-4 gap-1.5">
                    {pair.shuffledQuiz.options.map((opt, oIdx) => {
                      const isCorrect = oIdx === pair.shuffledQuiz.correctIndex;
                      const isPicked = picked === oIdx;
                      let cls =
                        'border-slate-200 bg-white text-slate-900 hover:border-amber-400 hover:bg-amber-50/40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100';
                      if (revealed) {
                        if (isCorrect)
                          cls =
                            'border-emerald-500 bg-emerald-50 text-emerald-900 dark:bg-emerald-500/15 dark:text-emerald-200';
                        else if (isPicked)
                          cls =
                            'border-rose-500 bg-rose-50 text-rose-900 dark:bg-rose-500/15 dark:text-rose-200';
                        else cls = 'border-slate-200 opacity-45 dark:border-slate-800';
                      }
                      return (
                        <button lang="ja"
                          key={oIdx}
                          type="button"
                          disabled={revealed}
                          onClick={() => answerConfusable(pair, oIdx)}
                          className={`jp rounded-lg border px-2 py-1.5 text-center text-xs font-bold transition ${cls}`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                  {revealed && (
                    <div className="mt-2 flex items-start gap-1.5 text-[11px] text-slate-600 dark:text-slate-400">
                      {picked === pair.shuffledQuiz.correctIndex ? (
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                      ) : (
                        <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-600" />
                      )}
                      <RubyText html={pair.quiz.d} showFurigana={state.furigana.quiz} />
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
