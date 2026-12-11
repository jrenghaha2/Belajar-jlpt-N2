import {useMemo, useState} from 'react';
import {
  CheckCircle2,
  FileText,
  Layers,
  MessageSquareQuote,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Volume2,
  XCircle,
} from 'lucide-react';
import {
  N2_CLOZE_PASSAGES,
  N2_GOKEISEI_LIST,
  N2_PARAPHRASE_LIST,
  N2_USAGE_LIST,
} from '../data/n2ExamDrills';
import type {AppState} from '../types';
import type {MistakeInput} from '../utils/mistakes';
import {shuffleOptions} from '../utils/shuffle';
import {stripRubyHtml} from '../utils/ruby';
import {speakJapanese} from '../utils/tts';
import {RubyText} from './ShellComponents';
import {Jp} from './Jp';

type DrillFormat = 'gokeisei' | 'cloze' | 'usage' | 'paraphrase';

export function N2FormatDrillsView({
  state,
  onAddMistakes,
  onRecordResult,
}: {
  state: AppState;
  onAddMistakes: (items: MistakeInput[]) => void;
  onRecordResult: (category: 'kanji' | 'kotoba' | 'bunpou', correct: number, total: number) => void;
}) {
  const [format, setFormat] = useState<DrillFormat>('gokeisei');
  const [seed, setSeed] = useState(1);

  // Per-format answer tracking
  const [gokeiseiAns, setGokeiseiAns] = useState<Record<string, number>>({});
  const [usageAns, setUsageAns] = useState<Record<string, number>>({});
  const [paraphraseAns, setParaphraseAns] = useState<Record<string, number>>({});

  // Cloze passage state
  const [clozeIdx, setClozeIdx] = useState(0);
  const [clozeAns, setClozeAns] = useState<Record<string, number>>({});

  // Pagination for 20-24 item sets (show 8 per page for clean reading)
  const [page, setPage] = useState(1);
  const pageSize = 8;

  const shuffledGokeisei = useMemo(
    () =>
      N2_GOKEISEI_LIST.map((item) => ({
        ...item,
        shuffled: shuffleOptions(item.opts, item.a, `gk_${item.id}_${seed}`),
      })),
    [seed]
  );

  const shuffledUsage = useMemo(
    () =>
      N2_USAGE_LIST.map((item) => ({
        ...item,
        shuffled: shuffleOptions(item.opts, item.a, `usg_${item.id}_${seed}`),
      })),
    [seed]
  );

  const shuffledParaphrase = useMemo(
    () =>
      N2_PARAPHRASE_LIST.map((item) => ({
        ...item,
        shuffled: shuffleOptions(item.opts, item.a, `par_${item.id}_${seed}`),
      })),
    [seed]
  );

  const activeCloze = N2_CLOZE_PASSAGES[clozeIdx] || N2_CLOZE_PASSAGES[0];
  const shuffledClozeBlanks = useMemo(
    () =>
      activeCloze.blanks.map((b) => ({
        ...b,
        shuffled: shuffleOptions(b.opts, b.a, `clz_${activeCloze.id}_${b.num}_${seed}`),
      })),
    [activeCloze, seed]
  );

  const switchFormat = (next: DrillFormat) => {
    setFormat(next);
    setPage(1);
  };

  const resetCurrentFormat = () => {
    setSeed((s) => s + 1);
    if (format === 'gokeisei') setGokeiseiAns({});
    else if (format === 'usage') setUsageAns({});
    else if (format === 'paraphrase') setParaphraseAns({});
    else setClozeAns({});
  };

  const pickGokeisei = (
    item: (typeof shuffledGokeisei)[number],
    optIdx: number
  ) => {
    if (gokeiseiAns[item.id] !== undefined) return;
    setGokeiseiAns((prev) => ({...prev, [item.id]: optIdx}));
    const ok = optIdx === item.shuffled.correctIndex;
    onRecordResult('kotoba', ok ? 1 : 0, 1);
    if (!ok) {
      onAddMistakes([
        {
          id: `n2gk_${item.id}`,
          source: 'n2-gokeisei',
          categoryLabel: `語形成 · ${item.affix}`,
          prompt: item.sentence,
          options: item.shuffled.options,
          correctIndex: item.shuffled.correctIndex,
          lastPickedIndex: optIdx,
          explanation: item.d,
        },
      ]);
    }
  };

  const pickUsage = (
    item: (typeof shuffledUsage)[number],
    optIdx: number
  ) => {
    if (usageAns[item.id] !== undefined) return;
    setUsageAns((prev) => ({...prev, [item.id]: optIdx}));
    const ok = optIdx === item.shuffled.correctIndex;
    onRecordResult('kotoba', ok ? 1 : 0, 1);
    if (!ok) {
      onAddMistakes([
        {
          id: `n2usg_${item.id}`,
          source: 'n2-usage',
          categoryLabel: `用法 · ${item.word}`,
          prompt: `Pilih kalimat yang paling tepat memakai kata 「${item.word}（${item.reading}）」`,
          options: item.shuffled.options,
          correctIndex: item.shuffled.correctIndex,
          lastPickedIndex: optIdx,
          explanation: item.d,
        },
      ]);
    }
  };

  const pickParaphrase = (
    item: (typeof shuffledParaphrase)[number],
    optIdx: number
  ) => {
    if (paraphraseAns[item.id] !== undefined) return;
    setParaphraseAns((prev) => ({...prev, [item.id]: optIdx}));
    const ok = optIdx === item.shuffled.correctIndex;
    onRecordResult('kotoba', ok ? 1 : 0, 1);
    if (!ok) {
      onAddMistakes([
        {
          id: `n2par_${item.id}`,
          source: 'n2-paraphrase',
          categoryLabel: `言い換え · ${item.target}`,
          prompt: item.sentence,
          options: item.shuffled.options,
          correctIndex: item.shuffled.correctIndex,
          lastPickedIndex: optIdx,
          explanation: item.d,
        },
      ]);
    }
  };

  const pickCloze = (
    blank: (typeof shuffledClozeBlanks)[number],
    optIdx: number
  ) => {
    const key = `${activeCloze.id}_${blank.num}`;
    if (clozeAns[key] !== undefined) return;
    setClozeAns((prev) => ({...prev, [key]: optIdx}));
    const ok = optIdx === blank.shuffled.correctIndex;
    onRecordResult('bunpou', ok ? 1 : 0, 1);
    if (!ok) {
      onAddMistakes([
        {
          id: `n2clz_${key}`,
          source: 'n2-cloze',
          categoryLabel: `文章の文法 · ${activeCloze.title}`,
          prompt: `${stripRubyHtml(activeCloze.body).slice(0, 260)}... (Isian [${blank.num}])`,
          options: blank.shuffled.options,
          correctIndex: blank.shuffled.correctIndex,
          lastPickedIndex: optIdx,
          explanation: blank.d,
        },
      ]);
    }
  };

  const activeStats = useMemo(() => {
    if (format === 'gokeisei') {
      const answered = Object.keys(gokeiseiAns).length;
      const correct = shuffledGokeisei.filter((x) => gokeiseiAns[x.id] === x.shuffled.correctIndex).length;
      return {answered, correct, total: shuffledGokeisei.length};
    }
    if (format === 'usage') {
      const answered = Object.keys(usageAns).length;
      const correct = shuffledUsage.filter((x) => usageAns[x.id] === x.shuffled.correctIndex).length;
      return {answered, correct, total: shuffledUsage.length};
    }
    if (format === 'paraphrase') {
      const answered = Object.keys(paraphraseAns).length;
      const correct = shuffledParaphrase.filter(
        (x) => paraphraseAns[x.id] === x.shuffled.correctIndex
      ).length;
      return {answered, correct, total: shuffledParaphrase.length};
    }
    const answered = shuffledClozeBlanks.filter(
      (b) => clozeAns[`${activeCloze.id}_${b.num}`] !== undefined
    ).length;
    const correct = shuffledClozeBlanks.filter(
      (b) => clozeAns[`${activeCloze.id}_${b.num}`] === b.shuffled.correctIndex
    ).length;
    return {answered, correct, total: shuffledClozeBlanks.length};
  }, [
    format,
    gokeiseiAns,
    usageAns,
    paraphraseAns,
    clozeAns,
    shuffledGokeisei,
    shuffledUsage,
    shuffledParaphrase,
    shuffledClozeBlanks,
    activeCloze.id,
  ]);

  const totalListLength =
    format === 'gokeisei'
      ? shuffledGokeisei.length
      : format === 'usage'
        ? shuffledUsage.length
        : format === 'paraphrase'
          ? shuffledParaphrase.length
          : 0;
  const totalPages = Math.max(1, Math.ceil(totalListLength / pageSize));

  // Render passage body splitting on [1], [2], etc.
  const clozeBodyParts = useMemo(() => {
    return activeCloze.body.split(/(\[\d+\])/g);
  }, [activeCloze.body]);

  return (
    <div className="space-y-4">
      {/* Header & 4 Official Format Tabs */}
      <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold tracking-wider text-sky-600 uppercase dark:text-sky-400">
              Format Soal Resmi JLPT N2 (Mondai 3, 5, 6 &amp; 9)
            </p>
            <h2 className="mt-0.5 text-base font-bold text-slate-900 dark:text-white">
              Latihan 4 Format Khas Ujian N2
            </h2>
            <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
              Semua jawaban salah otomatis masuk ke tab <strong>Bank Salah</strong> untuk diulang sampai tuntas.
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs tabular">
            <span className="rounded-lg bg-slate-100 px-2.5 py-1.5 font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
              Benar: {activeStats.correct}/{activeStats.answered} (Total {activeStats.total})
            </span>
            <button
              type="button"
              onClick={resetCurrentFormat}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Acak Ulang</span>
            </button>
          </div>
        </div>

        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4" role="tablist" aria-label="Pilih format soal JLPT N2">
          {(
            [
              {
                id: 'gokeisei' as const,
                icon: Layers,
                jp: '語形成',
                label: 'Awalan & Akhiran',
                count: `${N2_GOKEISEI_LIST.length} soal`,
              },
              {
                id: 'cloze' as const,
                icon: FileText,
                jp: '文章の文法',
                label: 'Cloze Teks',
                count: `${N2_CLOZE_PASSAGES.length} bacaan`,
              },
              {
                id: 'usage' as const,
                icon: MessageSquareQuote,
                jp: '用法',
                label: 'Pemakaian Kata',
                count: `${N2_USAGE_LIST.length} soal`,
              },
              {
                id: 'paraphrase' as const,
                icon: RefreshCw,
                jp: '言い換え類義',
                label: 'Sinonim / Parafrase',
                count: `${N2_PARAPHRASE_LIST.length} soal`,
              },
            ]
          ).map((tab) => {
            const Icon = tab.icon;
            const active = format === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => switchFormat(tab.id)}
                className={`flex items-start gap-2.5 rounded-xl border p-3 text-left transition ${
                  active
                    ? 'border-sky-500 bg-sky-50 text-sky-950 dark:border-sky-500 dark:bg-sky-950/50 dark:text-sky-100'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${active ? 'text-sky-600 dark:text-sky-400' : 'text-slate-400'}`} />
                <div className="min-w-0">
                  <Jp as="div" className="text-sm font-bold">{tab.jp}</Jp>
                  <div className="text-[11px] opacity-80">
                    {tab.label} · {tab.count}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* FORMAT 1: 語形成 (Word Formation) */}
      {format === 'gokeisei' && (
        <div className="space-y-3">
          {shuffledGokeisei
            .slice((page - 1) * pageSize, page * pageSize)
            .map((item, idx) => {
              const num = (page - 1) * pageSize + idx + 1;
              const picked = gokeiseiAns[item.id];
              const revealed = picked !== undefined;
              return (
                <div
                  key={item.id}
                  className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-semibold">
                      Soal {num} · 語形成 (Mondai 3)
                    </span>
                    <button
                      type="button"
                      onClick={() => speakJapanese(item.sentence.replace(/（　　）/g, item.opts[item.a]))}
                      className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold text-sky-700 hover:bg-sky-50 dark:text-sky-400 dark:hover:bg-slate-800"
                      aria-label={`Putar audio soal ${num}`}
                    >
                      <Volume2 className="h-3.5 w-3.5" />
                      <span>Dengar</span>
                    </button>
                  </div>
                  <p className="mt-2 text-base font-bold leading-relaxed text-slate-900 dark:text-white">
                    <RubyText html={item.sentenceRuby} showFurigana={state.furigana.quiz} />
                  </p>
                  <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {item.shuffled.options.map((opt, oIdx) => {
                      const isCorrect = oIdx === item.shuffled.correctIndex;
                      const isPicked = picked === oIdx;
                      let cls =
                        'border-slate-200 bg-white text-slate-900 hover:border-sky-400 hover:bg-sky-50/40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100';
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
                        <button lang="ja"
                          key={oIdx}
                          type="button"
                          disabled={revealed}
                          onClick={() => pickGokeisei(item, oIdx)}
                          className={`jp flex items-center gap-2 rounded-lg border px-3 py-2 text-left text-sm font-bold transition ${cls}`}
                        >
                          <span className="font-mono text-xs opacity-65">
                            {String.fromCharCode(65 + oIdx)}.
                          </span>
                          <span>{opt}</span>
                        </button>
                      );
                    })}
                  </div>
                  {revealed && (
                    <div className="mt-3 rounded-lg bg-slate-50 p-3 text-xs leading-relaxed text-slate-700 dark:bg-slate-800/70 dark:text-slate-300">
                      <div className="mb-1 flex items-center gap-1.5 font-bold">
                        {picked === item.shuffled.correctIndex ? (
                          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                        ) : (
                          <XCircle className="h-4 w-4 text-rose-600" />
                        )}
                        <Jp className="text-slate-900 dark:text-white">
                          Afiks: {item.affix} — {item.affixMeaning}
                        </Jp>
                      </div>
                      <p>{item.d}</p>
                    </div>
                  )}
                </div>
              );
            })}
        </div>
      )}

      {/* FORMAT 2: 文章の文法 (Passage Cloze) */}
      {format === 'cloze' && (
        <div className="grid gap-4 lg:grid-cols-12">
          <div className="rounded-xl border border-slate-200 bg-white p-3 lg:col-span-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-2 px-1 text-xs font-bold tracking-wider text-slate-500 uppercase dark:text-slate-400">
              Pilih Bacaan ({N2_CLOZE_PASSAGES.length})
            </div>
            <div className="space-y-1.5">
              {N2_CLOZE_PASSAGES.map((p, idx) => {
                const answeredInP = p.blanks.filter(
                  (b) => clozeAns[`${p.id}_${b.num}`] !== undefined
                ).length;
                const active = idx === clozeIdx;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setClozeIdx(idx)}
                    className={`flex w-full items-start justify-between gap-2 rounded-lg border p-2.5 text-left transition ${
                      active
                        ? 'border-sky-500 bg-sky-50/70 dark:border-sky-400 dark:bg-sky-500/10'
                        : 'border-slate-200 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <div className="min-w-0">
                      <Jp as="div" className="truncate text-xs font-bold text-slate-900 dark:text-white">
                        {idx + 1}. {p.title}
                      </Jp>
                      <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                        {p.topic} · {answeredInP}/{p.blanks.length} terjawab
                      </div>
                    </div>
                    {answeredInP === p.blanks.length && (
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-4 lg:col-span-8">
            <article className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
                <div>
                  <div className="text-xs font-medium text-sky-700 dark:text-sky-400">
                    文章の文法 (Mondai 9) · {activeCloze.topic}
                  </div>
                  <Jp as="h3" className="mt-0.5 text-base font-bold text-slate-900 dark:text-white">
                    {activeCloze.title}
                  </Jp>
                </div>
                <span className="text-xs font-medium text-slate-500 tabular dark:text-slate-400">
                  {activeCloze.blanks.length} isian rumpang
                </span>
              </div>

              <Jp as="p" className="mt-4 text-sm leading-8 text-slate-900 dark:text-slate-100">
                {clozeBodyParts.map((part, pIdx) => {
                  const match = /^\[(\d+)\]$/.exec(part);
                  if (!match) {
                    return (
                      <RubyText
                        key={pIdx}
                        html={part}
                        showFurigana={state.furigana.quiz}
                      />
                    );
                  }
                  const blankNum = Number(match[1]);
                  const blankObj = shuffledClozeBlanks.find((b) => b.num === blankNum);
                  const picked = clozeAns[`${activeCloze.id}_${blankNum}`];
                  const answered = picked !== undefined && blankObj;
                  const isOk = answered && picked === blankObj.shuffled.correctIndex;
                  return (
                    <span
                      key={pIdx}
                      className={`mx-1 inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-bold align-baseline ${
                        !answered
                          ? 'border-sky-400 bg-sky-50 text-sky-800 dark:border-sky-600 dark:bg-sky-950/60 dark:text-sky-200'
                          : isOk
                            ? 'border-emerald-500 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200'
                            : 'border-rose-500 bg-rose-50 text-rose-800 dark:bg-rose-950/60 dark:text-rose-200'
                      }`}
                    >
                      [{blankNum}] {answered ? blankObj.shuffled.options[blankObj.shuffled.correctIndex] : '＿＿'}
                    </span>
                  );
                })}
              </Jp>
            </article>

            <div className="space-y-3">
              {shuffledClozeBlanks.map((blank) => {
                const key = `${activeCloze.id}_${blank.num}`;
                const picked = clozeAns[key];
                const revealed = picked !== undefined;
                return (
                  <div
                    key={key}
                    className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div className="text-xs font-bold text-slate-800 dark:text-slate-200">
                      Isian [{blank.num}] — Pilih ungkapan paling alami dalam konteks paragraf:
                    </div>
                    <div className="mt-2.5 grid grid-cols-2 gap-2">
                      {blank.shuffled.options.map((opt, oIdx) => {
                        const isCorrect = oIdx === blank.shuffled.correctIndex;
                        const isPicked = picked === oIdx;
                        let cls =
                          'border-slate-200 bg-white text-slate-900 hover:border-sky-400 hover:bg-sky-50/40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100';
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
                          <button lang="ja"
                            key={oIdx}
                            type="button"
                            disabled={revealed}
                            onClick={() => pickCloze(blank, oIdx)}
                            className={`jp flex items-center gap-2 rounded-lg border px-3 py-2 text-left text-xs font-semibold transition sm:text-sm ${cls}`}
                          >
                            <span className="font-mono text-xs opacity-65">
                              {String.fromCharCode(65 + oIdx)}.
                            </span>
                            <span>{opt}</span>
                          </button>
                        );
                      })}
                    </div>
                    {revealed && (
                      <p className="mt-2.5 rounded-lg bg-slate-50 p-2.5 text-xs text-slate-700 dark:bg-slate-800/70 dark:text-slate-300">
                        <strong className="text-slate-900 dark:text-white">Pembahasan: </strong>
                        {blank.d}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* FORMAT 3: 用法 (Word Usage in Context) */}
      {format === 'usage' && (
        <div className="space-y-3">
          {shuffledUsage
            .slice((page - 1) * pageSize, page * pageSize)
            .map((item, idx) => {
              const num = (page - 1) * pageSize + idx + 1;
              const picked = usageAns[item.id];
              const revealed = picked !== undefined;
              return (
                <div
                  key={item.id}
                  className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-slate-500">
                        Soal {num} · 用法 (Mondai 6)
                      </span>
                      <Jp className="rounded-md bg-sky-50 px-2.5 py-0.5 text-base font-extrabold text-sky-900 dark:bg-sky-950/70 dark:text-sky-200">
                        {item.word}
                      </Jp>
                      {state.furigana.quiz && (
                        <Jp className="text-xs font-medium text-slate-500 dark:text-slate-400">
                          ({item.reading})
                        </Jp>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => speakJapanese(item.reading || item.word)}
                      className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold text-sky-700 hover:bg-sky-50 dark:text-sky-400 dark:hover:bg-slate-800"
                      aria-label={`Putar suara ${item.word}`}
                    >
                      <Volume2 className="h-3.5 w-3.5" />
                      <span>Suara</span>
                    </button>
                  </div>
                  <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                    Pilih 1 kalimat yang menggunakan kata target secara paling tepat dan alami:
                  </p>
                  <div className="mt-3 space-y-2">
                    {item.shuffled.options.map((opt, oIdx) => {
                      const isCorrect = oIdx === item.shuffled.correctIndex;
                      const isPicked = picked === oIdx;
                      let cls =
                        'border-slate-200 bg-white text-slate-900 hover:border-sky-400 hover:bg-sky-50/40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100';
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
                        <button lang="ja"
                          key={oIdx}
                          type="button"
                          disabled={revealed}
                          onClick={() => pickUsage(item, oIdx)}
                          className={`jp flex w-full items-start gap-2.5 rounded-lg border px-3.5 py-2.5 text-left text-xs font-medium transition sm:text-sm ${cls}`}
                        >
                          <span className="font-mono font-bold opacity-70">
                            {String.fromCharCode(65 + oIdx)}.
                          </span>
                          <RubyText html={opt} showFurigana={state.furigana.quiz} />
                        </button>
                      );
                    })}
                  </div>
                  {revealed && (
                    <div className="mt-3 rounded-lg bg-slate-50 p-3 text-xs leading-relaxed text-slate-700 dark:bg-slate-800/70 dark:text-slate-300">
                      <div className="mb-1 font-bold text-slate-900 dark:text-white">
                        {item.word}（{item.reading}）= {item.meaning}
                      </div>
                      <p>{item.d}</p>
                    </div>
                  )}
                </div>
              );
            })}
        </div>
      )}

      {/* FORMAT 4: 言い換え類義 (Paraphrase / Synonyms) */}
      {format === 'paraphrase' && (
        <div className="space-y-3">
          {shuffledParaphrase
            .slice((page - 1) * pageSize, page * pageSize)
            .map((item, idx) => {
              const num = (page - 1) * pageSize + idx + 1;
              const picked = paraphraseAns[item.id];
              const revealed = picked !== undefined;
              return (
                <div
                  key={item.id}
                  className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span className="flex items-center gap-1.5 font-semibold">
                      <Sparkles className="h-3.5 w-3.5 text-sky-600" />
                      Soal {num} · 言い換え類義 (Mondai 5) — Cari sinonim kata dalam tanda 【　】
                    </span>
                    <button
                      type="button"
                      onClick={() => speakJapanese(item.sentence.replace(/[【】]/g, ''))}
                      className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold text-sky-700 hover:bg-sky-50 dark:text-sky-400 dark:hover:bg-slate-800"
                    >
                      <Volume2 className="h-3.5 w-3.5" />
                      <span>Dengar</span>
                    </button>
                  </div>
                  <p className="mt-2 text-base font-bold leading-relaxed text-slate-900 dark:text-white">
                    <RubyText html={item.sentenceRuby} showFurigana={state.furigana.quiz} />
                  </p>
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    {item.shuffled.options.map((opt, oIdx) => {
                      const isCorrect = oIdx === item.shuffled.correctIndex;
                      const isPicked = picked === oIdx;
                      let cls =
                        'border-slate-200 bg-white text-slate-900 hover:border-sky-400 hover:bg-sky-50/40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100';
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
                        <button lang="ja"
                          key={oIdx}
                          type="button"
                          disabled={revealed}
                          onClick={() => pickParaphrase(item, oIdx)}
                          className={`jp flex items-center gap-2 rounded-lg border px-3 py-2 text-left text-xs font-semibold transition sm:text-sm ${cls}`}
                        >
                          <span className="font-mono text-xs opacity-65">
                            {String.fromCharCode(65 + oIdx)}.
                          </span>
                          <RubyText html={opt} showFurigana={state.furigana.quiz} />
                        </button>
                      );
                    })}
                  </div>
                  {revealed && (
                    <div className="mt-3 rounded-lg bg-slate-50 p-3 text-xs text-slate-700 dark:bg-slate-800/70 dark:text-slate-300">
                      <strong className="text-slate-900 dark:text-white">Pembahasan: </strong>
                      {item.d}
                    </div>
                  )}
                </div>
              );
            })}
        </div>
      )}

      {/* Pagination for non-cloze lists */}
      {format !== 'cloze' && totalPages > 1 && (
        <div className="flex items-center justify-between text-xs text-slate-600 tabular dark:text-slate-400">
          <span>
            Halaman {page} dari {totalPages} ({totalListLength} soal)
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="rounded-lg border border-slate-200 px-3 py-1.5 font-medium disabled:opacity-40 dark:border-slate-700"
            >
              Sebelumnya
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="rounded-lg border border-slate-200 px-3 py-1.5 font-medium disabled:opacity-40 dark:border-slate-700"
            >
              Berikutnya
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
