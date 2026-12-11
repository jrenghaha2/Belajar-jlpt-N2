import {useCallback, useMemo, useState} from 'react';
import {
  AlertTriangle,
  BookOpen,
  Check,
  CheckCircle2,
  Circle,
  Filter,
  HelpCircle,
  RotateCcw,
  Shuffle,
  Sparkles,
  Volume2,
} from 'lucide-react';
import {ONOMATOPOEIA_LIST} from '../data/onomatopoeia';
import type {AppState, JlptLevel, OnomatopoeiaCategory, OnomatopoeiaItem} from '../types';
import {shuffleArray} from '../utils/shuffle';
import {speakJapanese} from '../utils/tts';
import {RubyText} from './ShellComponents';
import {Jp} from './Jp';

type ListStatusKey = 'unmarked' | 'mastered' | 'hard';

const CATEGORY_META: Record<
  OnomatopoeiaCategory,
  {label: string; jp: string; desc: string; badgeClass: string}
> = {
  gitaigo: {
    label: 'Keadaan & Cara',
    jp: '擬態語',
    desc: 'Tekstur, gerakan, kondisi benda atau cara melakukan sesuatu',
    badgeClass:
      'bg-sky-50 text-sky-800 border-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/30',
  },
  gijougo: {
    label: 'Emosi & Fisik',
    jp: '擬情語',
    desc: 'Perasaan hati, kondisi psikologis, dan sensasi tubuh',
    badgeClass:
      'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30',
  },
  giongo: {
    label: 'Bunyi & Suara',
    jp: '擬音語',
    desc: 'Tiruan bunyi alam, suara orang, maupun benturan benda',
    badgeClass:
      'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30',
  },
};

interface QuizQuestion {
  item: OnomatopoeiaItem;
  blankSentence: string;
  options: OnomatopoeiaItem[];
  correctIndex: number;
}

function buildOnomatopoeiaQuiz(pool: OnomatopoeiaItem[], count = 10): QuizQuestion[] {
  const usable = pool.filter((it) => it.ex.includes(it.word));
  const selected = shuffleArray(usable).slice(0, Math.min(count, usable.length));
  return selected.map((item) => {
    const sameCat = usable.filter((x) => x.id !== item.id && x.category === item.category);
    const otherCat = usable.filter((x) => x.id !== item.id && x.category !== item.category);
    const distractors = [
      ...shuffleArray(sameCat).slice(0, 2),
      ...shuffleArray(otherCat).slice(0, 1),
    ];
    while (distractors.length < 3) {
      const candidate = usable.find(
        (x) => x.id !== item.id && !distractors.some((d) => d.id === x.id)
      );
      if (!candidate) break;
      distractors.push(candidate);
    }
    const options = shuffleArray([item, ...distractors.slice(0, 3)]);
    const correctIndex = options.findIndex((o) => o.id === item.id);
    const blankSentence = item.ex.replace(item.word, '（　　　）');
    return {item, blankSentence, options, correctIndex};
  });
}

export function OnomatopoeiaView({
  state,
  onMarkStatus,
  onRecordQuiz,
}: {
  state: AppState;
  onMarkStatus: (
    id: string,
    deck: 'kanji' | 'kotoba',
    status: 'mastered' | 'hard' | 'unmarked'
  ) => void;
  onRecordQuiz: (correct: number, total: number) => void;
}) {
  const [mode, setMode] = useState<'list' | 'quiz'>('list');
  const [cat, setCat] = useState<'ALL' | OnomatopoeiaCategory>('ALL');
  const [lv, setLv] = useState<'ALL' | JlptLevel>('ALL');
  const [search, setSearch] = useState('');
  const [selectedStatuses, setSelectedStatuses] = useState<ListStatusKey[]>([]);
  const [shuffleOn, setShuffleOn] = useState(false);
  const [shuffleSeed, setShuffleSeed] = useState(0);

  // Quiz state
  const [quizQuestions, setQuizQuestions] = useState<QuizQuestion[]>(() =>
    buildOnomatopoeiaQuiz(ONOMATOPOEIA_LIST, 10)
  );
  const [quizIndex, setQuizIndex] = useState(0);
  const [chosenOpt, setChosenOpt] = useState<number | null>(null);
  const [quizCorrect, setQuizCorrect] = useState(0);
  const [quizDone, setQuizDone] = useState(false);

  const masteredSet = useMemo(() => {
    const s = new Set<string>(state.masteredKotoba);
    for (const c of Object.values(state.srs)) {
      if (c.lastRating === 'good' || c.lastRating === 'easy') s.add(c.id);
    }
    return s;
  }, [state.masteredKotoba, state.srs]);

  const hardSet = useMemo(() => {
    const s = new Set<string>(state.hardKotoba);
    for (const c of Object.values(state.srs)) {
      if (c.lastRating === 'hard' || c.lastRating === 'again') s.add(c.id);
    }
    return s;
  }, [state.hardKotoba, state.srs]);

  const getStatus = useCallback(
    (id: string): ListStatusKey => {
      if (hardSet.has(id)) return 'hard';
      if (masteredSet.has(id)) return 'mastered';
      return 'unmarked';
    },
    [hardSet, masteredSet]
  );

  const categoryCounts = useMemo(() => {
    const counts: Record<OnomatopoeiaCategory, number> = {
      gitaigo: 0,
      gijougo: 0,
      giongo: 0,
    };
    for (const it of ONOMATOPOEIA_LIST) counts[it.category] += 1;
    return counts;
  }, []);

  const baseMatches = useMemo(() => {
    const q = search.trim().toLowerCase();
    return ONOMATOPOEIA_LIST.filter((it) => {
      if (cat !== 'ALL' && it.category !== cat) return false;
      if (lv !== 'ALL' && it.lv !== lv) return false;
      if (!q) return true;
      return (
        it.word.toLowerCase().includes(q) ||
        it.katakana.toLowerCase().includes(q) ||
        it.meaning.toLowerCase().includes(q) ||
        it.nuance.toLowerCase().includes(q) ||
        it.ex.toLowerCase().includes(q) ||
        it.exi.toLowerCase().includes(q) ||
        it.collocations.some(
          ([jp, idText]) => jp.toLowerCase().includes(q) || idText.toLowerCase().includes(q)
        )
      );
    });
  }, [cat, lv, search]);

  const statusCounts = useMemo(() => {
    let unmarked = 0;
    let mastered = 0;
    let hard = 0;
    for (const it of baseMatches) {
      const st = getStatus(it.id);
      if (st === 'mastered') mastered += 1;
      else if (st === 'hard') hard += 1;
      else unmarked += 1;
    }
    return {all: baseMatches.length, unmarked, mastered, hard};
  }, [baseMatches, getStatus]);

  const items = useMemo(() => {
    let filtered = baseMatches;
    if (selectedStatuses.length > 0) {
      const allow = new Set(selectedStatuses);
      filtered = filtered.filter((it) => allow.has(getStatus(it.id)));
    }
    if (shuffleOn) {
      void shuffleSeed;
      return shuffleArray(filtered);
    }
    return filtered;
  }, [baseMatches, selectedStatuses, getStatus, shuffleOn, shuffleSeed]);

  const toggleStatus = (key: ListStatusKey) => {
    setSelectedStatuses((prev) => {
      const next = prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key];
      return next.length === 3 ? [] : next;
    });
  };

  const startQuiz = (sourcePool?: OnomatopoeiaItem[]) => {
    const pool = sourcePool && sourcePool.length >= 4 ? sourcePool : ONOMATOPOEIA_LIST;
    setQuizQuestions(buildOnomatopoeiaQuiz(pool, 10));
    setQuizIndex(0);
    setChosenOpt(null);
    setQuizCorrect(0);
    setQuizDone(false);
    setMode('quiz');
  };

  const currentQ = quizQuestions[quizIndex];

  const handleAnswer = (optIdx: number) => {
    if (chosenOpt !== null || !currentQ) return;
    setChosenOpt(optIdx);
    const isRight = optIdx === currentQ.correctIndex;
    if (isRight) setQuizCorrect((c) => c + 1);
  };

  const handleNextQ = () => {
    if (quizIndex + 1 >= quizQuestions.length) {
      setQuizDone(true);
      onRecordQuiz(quizCorrect, quizQuestions.length);
    } else {
      setQuizIndex((i) => i + 1);
      setChosenOpt(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* Top Header & Mode Switch */}
      <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Daftar Khusus Onomatope (<Jp>オノマトペ</Jp> ·{' '}
              {ONOMATOPOEIA_LIST.length})
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              擬態語 (Keadaan), 擬情語 (Perasaan), dan 擬音語 (Bunyi) yang paling sering keluar di
              JLPT N2 &amp; N3.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMode('list')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                mode === 'list'
                  ? 'bg-sky-600 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              <BookOpen className="h-3.5 w-3.5" />
              <span>Daftar ({ONOMATOPOEIA_LIST.length})</span>
            </button>
            <button
              type="button"
              onClick={() => startQuiz(baseMatches.length >= 4 ? baseMatches : ONOMATOPOEIA_LIST)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                mode === 'quiz'
                  ? 'bg-sky-600 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              <HelpCircle className="h-3.5 w-3.5" />
              <span>Kuis Konteks</span>
            </button>
          </div>
        </div>

        {mode === 'list' && (
          <>
            {/* Category Tabs */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setCat('ALL')}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    cat === 'ALL'
                      ? 'bg-slate-900 text-white dark:bg-sky-600'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  Semua ({ONOMATOPOEIA_LIST.length})
                </button>
                {(['gitaigo', 'gijougo', 'giongo'] as OnomatopoeiaCategory[]).map((key) => {
                  const meta = CATEGORY_META[key];
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setCat(key)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                        cat === key
                          ? 'bg-slate-900 text-white dark:bg-sky-600'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      <Jp>{meta.jp}</Jp> · {meta.label} ({categoryCounts[key]})
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cari onomatope, arti, kolokasi..."
                  className="w-52 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
                <select
                  aria-label="Filter level onomatope"
                  value={lv}
                  onChange={(e) => setLv(e.target.value as 'ALL' | JlptLevel)}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <option value="ALL">Semua Level</option>
                  <option value="N2">N2</option>
                  <option value="N3">N3</option>
                </select>
                <button
                  type="button"
                  aria-pressed={shuffleOn}
                  onClick={() => {
                    setShuffleOn((s) => !s);
                    setShuffleSeed((n) => n + 1);
                  }}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${
                    shuffleOn
                      ? 'border-sky-400 bg-sky-50 text-sky-800 dark:border-sky-600 dark:bg-sky-950/60 dark:text-sky-200'
                      : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  <Shuffle className="h-3.5 w-3.5" />
                  <span>Acak: {shuffleOn ? 'nyala' : 'mati'}</span>
                </button>
                {shuffleOn && items.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setShuffleSeed((n) => n + 1)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Acak ulang</span>
                  </button>
                )}
              </div>
            </div>

            {/* Status Filter Row */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
              <div
                className="flex flex-wrap items-center gap-1.5"
                role="group"
                aria-label="Filter status onomatope"
              >
                <button
                  type="button"
                  aria-pressed={selectedStatuses.length === 0}
                  onClick={() => setSelectedStatuses([])}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold ${
                    selectedStatuses.length === 0
                      ? 'border-sky-400 bg-sky-50 text-sky-800 dark:border-sky-600 dark:bg-sky-950/60 dark:text-sky-200'
                      : 'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300'
                  }`}
                >
                  <Filter className="h-3 w-3" />
                  <span>Semua ({statusCounts.all})</span>
                </button>
                {(
                  [
                    {
                      key: 'unmarked' as const,
                      label: 'Belum ditandai',
                      count: statusCounts.unmarked,
                      icon: Circle,
                    },
                    {
                      key: 'mastered' as const,
                      label: 'Sudah hafal',
                      count: statusCounts.mastered,
                      icon: CheckCircle2,
                    },
                    {
                      key: 'hard' as const,
                      label: 'Sulit',
                      count: statusCounts.hard,
                      icon: AlertTriangle,
                    },
                  ] as const
                ).map(({key, label, count, icon: Icon}) => {
                  const active = selectedStatuses.includes(key);
                  return (
                    <button
                      key={key}
                      type="button"
                      aria-pressed={active}
                      onClick={() => toggleStatus(key)}
                      className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold ${
                        active
                          ? key === 'mastered'
                            ? 'border-emerald-400 bg-emerald-50 text-emerald-800 dark:border-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-200'
                            : key === 'hard'
                              ? 'border-amber-400 bg-amber-50 text-amber-800 dark:border-amber-600 dark:bg-amber-950/60 dark:text-amber-200'
                              : 'border-sky-400 bg-sky-50 text-sky-800 dark:border-sky-600 dark:bg-sky-950/60 dark:text-sky-200'
                          : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300'
                      }`}
                    >
                      <Icon className="h-3 w-3" />
                      <span>
                        {label} ({count})
                      </span>
                    </button>
                  );
                })}
              </div>
              <span className="text-xs text-slate-500 tabular dark:text-slate-400">
                Menampilkan {items.length} onomatope
              </span>
            </div>
          </>
        )}
      </div>

      {/* LIST MODE */}
      {mode === 'list' && (
        <>
          {items.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
              Tidak ada onomatope yang cocok dengan filter pencarianmu.
            </div>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {items.map((it) => {
                const st = getStatus(it.id);
                const meta = CATEGORY_META[it.category];
                return (
                  <div
                    key={it.id}
                    className={`flex flex-col justify-between rounded-xl border bg-white p-4 transition dark:bg-slate-900 ${
                      st === 'mastered'
                        ? 'border-emerald-200 dark:border-emerald-800/70'
                        : st === 'hard'
                          ? 'border-amber-200 dark:border-amber-800/70'
                          : 'border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-baseline gap-2">
                            <Jp className="text-xl font-bold text-slate-900 dark:text-white">
                              {it.word}
                            </Jp>
                            <Jp className="text-xs font-medium text-slate-400 dark:text-slate-500">
                              {it.katakana}
                            </Jp>
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-1.5">
                            <span
                              className={`inline-flex items-center rounded border px-1.5 py-0.5 text-[10px] font-semibold ${meta.badgeClass}`}
                            >
                              <Jp className="mr-1">{meta.jp}</Jp>
                              {meta.label}
                            </span>
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                              {it.lv}
                            </span>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => speakJapanese(it.word)}
                          className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                          aria-label={`Dengarkan ${it.word}`}
                        >
                          <Volume2 className="h-4 w-4 text-sky-600" />
                        </button>
                      </div>

                      <div className="mt-2.5 text-sm font-semibold text-slate-800 dark:text-slate-100">
                        {it.meaning}
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                        {it.nuance}
                      </p>

                      {/* Collocations */}
                      {it.collocations.length > 0 && (
                        <div className="mt-2.5 flex flex-wrap gap-1.5">
                          {it.collocations.map(([jp, idMeaning], cIdx) => (
                            <button
                              key={jp}
                              type="button"
                              onClick={() => speakJapanese(jp)}
                              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] text-slate-700 hover:border-sky-300 hover:bg-sky-50 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-200"
                              title="Klik untuk dengarkan frasa"
                            >
                              <RubyText
                                html={it.collocationsRuby?.[cIdx] ?? jp}
                                showFurigana={state.furigana.examples}
                                className="font-semibold"
                              />
                              <span className="text-slate-400">—</span>
                              <span className="text-slate-500 dark:text-slate-400">
                                {idMeaning}
                              </span>
                            </button>
                          ))}
                        </div>
                      )}

                      {/* Example */}
                      <div className="mt-3 rounded-lg bg-slate-50 p-2.5 dark:bg-slate-800/70">
                        <div className="flex items-start justify-between gap-2">
                          <div className="text-xs leading-relaxed text-slate-800 dark:text-slate-200">
                            <RubyText
                              html={it.exRuby}
                              showFurigana={state.furigana.examples}
                            />
                          </div>
                          <button
                            type="button"
                            onClick={() => speakJapanese(it.ex)}
                            className="shrink-0 rounded p-1 text-slate-500 hover:bg-slate-200/70 dark:hover:bg-slate-700"
                            aria-label="Putar contoh kalimat"
                          >
                            <Volume2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                          {it.exi}
                        </div>
                      </div>
                    </div>

                    {/* Quick Status Actions */}
                    <div className="mt-3 flex items-center justify-end gap-1.5 border-t border-slate-100 pt-2.5 dark:border-slate-800">
                      <button
                        type="button"
                        onClick={() =>
                          onMarkStatus(it.id, 'kotoba', st === 'mastered' ? 'unmarked' : 'mastered')
                        }
                        className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                          st === 'mastered'
                            ? 'bg-emerald-600 text-white'
                            : 'border border-slate-200 text-slate-600 hover:bg-emerald-50 hover:text-emerald-700 dark:border-slate-700 dark:text-slate-300'
                        }`}
                      >
                        <Check className="h-3 w-3" />
                        <span>Hafal</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onMarkStatus(it.id, 'kotoba', st === 'hard' ? 'unmarked' : 'hard')
                        }
                        className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                          st === 'hard'
                            ? 'bg-amber-600 text-white'
                            : 'border border-slate-200 text-slate-600 hover:bg-amber-50 hover:text-amber-700 dark:border-slate-700 dark:text-slate-300'
                        }`}
                      >
                        <AlertTriangle className="h-3 w-3" />
                        <span>Sulit</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* QUIZ MODE */}
      {mode === 'quiz' && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          {quizDone ? (
            <div className="space-y-4 py-6 text-center">
              <Sparkles className="mx-auto h-10 w-10 text-sky-600" />
              <div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                  Kuis Onomatope Selesai!
                </h3>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                  Skor kamu:{' '}
                  <strong className="text-sky-600 tabular">
                    {quizCorrect} / {quizQuestions.length}
                  </strong>{' '}
                  ({Math.round((quizCorrect / Math.max(1, quizQuestions.length)) * 100)}%)
                </p>
              </div>
              <div className="flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  onClick={() => startQuiz(ONOMATOPOEIA_LIST)}
                  className="rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-700"
                >
                  Latihan Lagi (10 Soal Baru)
                </button>
                <button
                  type="button"
                  onClick={() => setMode('list')}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                >
                  Kembali ke Daftar
                </button>
              </div>
            </div>
          ) : currentQ ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>
                  Soal {quizIndex + 1} / {quizQuestions.length} ·{' '}
                  <Jp className="font-semibold">
                    {CATEGORY_META[currentQ.item.category].jp}
                  </Jp>
                </span>
                <span className="tabular font-semibold text-emerald-600 dark:text-emerald-400">
                  Benar: {quizCorrect}
                </span>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800/70">
                <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Pilih onomatope yang paling tepat untuk melengkapi kalimat berikut:
                </p>
                <Jp as="p" className="mt-2 text-lg font-bold leading-relaxed text-slate-900 dark:text-white">
                  {currentQ.blankSentence}
                </Jp>
                <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                  Petunjuk arti: {currentQ.item.exi}
                </p>
              </div>

              <div className="grid gap-2.5 sm:grid-cols-2">
                {currentQ.options.map((opt, idx) => {
                  const isAnswered = chosenOpt !== null;
                  const isCorrect = idx === currentQ.correctIndex;
                  const isSelected = idx === chosenOpt;
                  let cls =
                    'border-slate-200 bg-white text-slate-800 hover:border-sky-400 hover:bg-sky-50/50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100';
                  if (isAnswered) {
                    if (isCorrect) {
                      cls =
                        'border-emerald-500 bg-emerald-50 text-emerald-900 dark:border-emerald-500 dark:bg-emerald-950/60 dark:text-emerald-200';
                    } else if (isSelected) {
                      cls =
                        'border-rose-500 bg-rose-50 text-rose-900 dark:border-rose-500 dark:bg-rose-950/60 dark:text-rose-200';
                    } else {
                      cls =
                        'border-slate-200 bg-slate-50 text-slate-400 opacity-70 dark:border-slate-800 dark:bg-slate-900/50';
                    }
                  }

                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={isAnswered}
                      onClick={() => handleAnswer(idx)}
                      className={`flex items-center justify-between rounded-xl border p-3.5 text-left transition ${cls}`}
                    >
                      <div>
                        <Jp className="text-base font-bold">{opt.word}</Jp>
                        <Jp className="ml-2 text-xs opacity-70">{opt.katakana}</Jp>
                        {isAnswered && (
                          <div className="mt-0.5 text-[11px] opacity-85">{opt.meaning}</div>
                        )}
                      </div>
                      <span className="text-xs font-bold opacity-50">
                        {String.fromCharCode(65 + idx)}
                      </span>
                    </button>
                  );
                })}
              </div>

              {chosenOpt !== null && (
                <div className="rounded-xl border border-sky-200 bg-sky-50/70 p-4 dark:border-sky-800 dark:bg-sky-950/40">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold text-slate-900 dark:text-white">
                        <Jp>{currentQ.item.word}</Jp> — {currentQ.item.meaning}
                      </div>
                      <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                        {currentQ.item.nuance}
                      </p>
                      <div className="mt-2 text-xs text-slate-800 dark:text-slate-200">
                        <RubyText
                          html={currentQ.item.exRuby}
                          showFurigana={true}
                        />
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => speakJapanese(currentQ.item.ex)}
                      className="shrink-0 rounded-lg border border-sky-200 bg-white p-2 text-sky-700 hover:bg-sky-50 dark:border-sky-800 dark:bg-slate-900 dark:text-sky-300"
                      aria-label="Putar kalimat lengkap"
                    >
                      <Volume2 className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="mt-3 flex justify-end">
                    <button
                      type="button"
                      onClick={handleNextQ}
                      className="rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-700"
                    >
                      {quizIndex + 1 >= quizQuestions.length ? 'Lihat Hasil' : 'Soal Berikutnya →'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
