import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Circle,
  Filter,
  Flame,
  PauseCircle,
  PlayCircle,
  RotateCcw,
  Shuffle,
  StickyNote,
  Trash2,
  Volume2,
} from 'lucide-react';
import type {AppState, Difficulty, JlptLevel, SrsCardState, SrsRating} from '../types';
import {BUNPOU_LIST} from '../data/bunpou';
import {KANJI_VOCAB, KOTOBA_LIST} from '../data/vocab';
import {buildDueQueue, isLeechCard, previewIntervals, toDateKey} from '../utils/srs';
import {shuffleArray} from '../utils/shuffle';
import {speakJapanese} from '../utils/tts';
import {RubyText} from './ShellComponents';
import {Jp} from './Jp';

type DeckSource = 'kanji' | 'kotoba' | 'bunpou' | string; // `custom:<id>`
type StatusFilterKey = 'unmarked' | 'mastered' | 'hard' | 'leech' | 'suspended';

interface UnifiedCard {
  id: string;
  deck: 'kanji' | 'kotoba' | 'bunpou' | 'custom';
  front: string;
  frontRuby?: string;
  reading: string;
  meaning: string;
  exampleRuby?: string;
  exampleId?: string;
  meta: string;
  extra?: string;
  lv?: JlptLevel;
  dif?: Difficulty;
}

export function SrsFlashcardView({
  state,
  onRate,
  onMarkStatus,
  onBulkClearStatus,
  onSetCardNote,
  onToggleSuspendCard,
  initialDeck = 'kanji',
  onSessionActiveChange,
}: {
  state: AppState;
  onRate: (id: string, deck: SrsCardState['deck'], rating: SrsRating) => void;
  onMarkStatus: (
    id: string,
    deck: 'kanji' | 'kotoba' | 'bunpou' | 'custom',
    status: 'mastered' | 'hard' | 'unmarked'
  ) => void;
  onBulkClearStatus: (
    ids: string[],
    deck: 'kanji' | 'kotoba' | 'bunpou',
    target: 'mastered' | 'hard'
  ) => void;
  onSetCardNote?: (id: string, note: string) => void;
  onToggleSuspendCard?: (id: string, deck: SrsCardState['deck']) => void;
  initialDeck?: DeckSource;
  onSessionActiveChange?: (active: boolean) => void;
}) {
  const [deckSource, setDeckSource] = useState<DeckSource>(initialDeck);
  const [studyMode, setStudyMode] = useState<'srs' | 'browse'>('srs');
  const [levelFilter, setLevelFilter] = useState<'ALL' | JlptLevel>('ALL');
  const [diffFilter, setDiffFilter] = useState<'ALL' | Difficulty>('ALL');
  const [selectedStatuses, setSelectedStatuses] = useState<StatusFilterKey[]>([]);
  const [shuffleOn, setShuffleOn] = useState(false);
  const [shuffleSeed, setShuffleSeed] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [index, setIndex] = useState(0);
  const [sessionDone, setSessionDone] = useState(false);
  const [sessionReviewed, setSessionReviewed] = useState(0);
  const [sessionNewMastered, setSessionNewMastered] = useState(0);
  const [sessionHardIds, setSessionHardIds] = useState<string[]>([]);
  const [repeatHardOnlyIds, setRepeatHardOnlyIds] = useState<string[] | null>(null);
  const [confirmResetMastered, setConfirmResetMastered] = useState(false);
  const [confirmResetHard, setConfirmResetHard] = useState(false);

  const pointerDownRef = useRef<{x: number; y: number} | null>(null);
  const noteTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    const busy = studyMode === 'srs' && !sessionDone && (flipped || sessionReviewed > 0);
    onSessionActiveChange?.(busy);
  }, [studyMode, sessionDone, flipped, sessionReviewed, onSessionActiveChange]);

  useEffect(() => {
    return () => {
      onSessionActiveChange?.(false);
    };
  }, [onSessionActiveChange]);

  useEffect(() => {
    if (!confirmResetMastered) return;
    const t = setTimeout(() => setConfirmResetMastered(false), 3000);
    return () => clearTimeout(t);
  }, [confirmResetMastered]);

  useEffect(() => {
    if (!confirmResetHard) return;
    const t = setTimeout(() => setConfirmResetHard(false), 3000);
    return () => clearTimeout(t);
  }, [confirmResetHard]);

  const todayKey = toDateKey();
  const todayAct = state.activity[todayKey] || {newCards: 0, reviews: 0};

  const n2Kanji = useMemo(() => KANJI_VOCAB.filter((k) => k.lv === 'N2').length, []);
  const n3Kanji = KANJI_VOCAB.length - n2Kanji;
  const n2Bunpou = useMemo(() => BUNPOU_LIST.filter((b) => b.lv === 'N2').length, []);
  const n3Bunpou = BUNPOU_LIST.length - n2Bunpou;

  const masteredSet = useMemo(() => {
    const s = new Set<string>([
      ...state.masteredKanji,
      ...state.masteredKotoba,
      ...state.learnedBunpou,
    ]);
    for (const c of Object.values(state.srs)) {
      if (c.lastRating === 'good' || c.lastRating === 'easy') s.add(c.id);
    }
    return s;
  }, [state.masteredKanji, state.masteredKotoba, state.learnedBunpou, state.srs]);

  const hardSet = useMemo(() => {
    const s = new Set<string>([...state.hardKanji, ...state.hardKotoba]);
    for (const c of Object.values(state.srs)) {
      if (c.lastRating === 'hard' || c.lastRating === 'again') s.add(c.id);
    }
    return s;
  }, [state.hardKanji, state.hardKotoba, state.srs]);

  const getCardStatus = useCallback(
    (id: string): 'unmarked' | 'mastered' | 'hard' => {
      if (hardSet.has(id)) return 'hard';
      if (masteredSet.has(id)) return 'mastered';
      return 'unmarked';
    },
    [hardSet, masteredSet]
  );

  const matchesStatusFilters = useCallback(
    (id: string, filters: StatusFilterKey[]): boolean => {
      if (filters.length === 0) return true;
      const st = getCardStatus(id);
      const srsCard = state.srs[id];
      return filters.some((f) => {
        if (f === 'leech') return isLeechCard(srsCard);
        if (f === 'suspended') return srsCard?.suspended === true;
        return st === f;
      });
    },
    [getCardStatus, state.srs]
  );

  const sourceCards: UnifiedCard[] = useMemo(() => {
    if (deckSource === 'kanji') {
      return KANJI_VOCAB.filter(
        (k) =>
          (levelFilter === 'ALL' || k.lv === levelFilter) &&
          (diffFilter === 'ALL' || k.dif === diffFilter)
      ).map((k) => ({
        id: k.id,
        deck: 'kanji',
        front: k.k,
        reading: k.r,
        meaning: k.m,
        exampleRuby: k.exRuby,
        exampleId: k.exi,
        meta: `Kosakata Kanji · ${k.lv} · ${k.dif}`,
        extra: k.breakdown?.c,
        lv: k.lv,
        dif: k.dif,
      }));
    }
    if (deckSource === 'kotoba') {
      return KOTOBA_LIST.filter(
        (w) =>
          (levelFilter === 'ALL' || w.lv === levelFilter) &&
          (diffFilter === 'ALL' || w.dif === diffFilter)
      ).map((w) => ({
        id: w.id,
        deck: 'kotoba',
        front: w.k,
        reading: w.r,
        meaning: w.m,
        exampleRuby: w.exRuby,
        exampleId: w.exi,
        meta: `Kotoba · ${w.lv} · ${w.dif}${w.reg ? ` · ${w.reg}` : ''}`,
        extra: w.syn ? `Sinonim: ${w.syn}` : undefined,
        lv: w.lv,
        dif: w.dif,
      }));
    }
    if (deckSource === 'bunpou') {
      return BUNPOU_LIST.filter((b) => levelFilter === 'ALL' || b.lv === levelFilter).map((b) => ({
        id: b.id,
        deck: 'bunpou',
        front: b.p,
        frontRuby: b.pRuby,
        reading: b.setsu || '',
        meaning: b.m,
        exampleRuby: b.ex,
        exampleId: b.exi,
        meta: `Bunpou · ${b.lv}`,
        extra: b.nua || b.d,
        lv: b.lv,
      }));
    }
    if (deckSource.startsWith('custom:')) {
      const deckId = deckSource.slice('custom:'.length);
      const found = state.customDecks.find((d) => d.id === deckId);
      if (!found) return [];
      return found.cards.map((c) => ({
        id: c.id,
        deck: 'custom',
        front: c.front,
        reading: c.reading,
        meaning: c.meaning,
        exampleRuby: c.example,
        meta: `Deck Sendiri · ${found.name}`,
      }));
    }
    return [];
  }, [deckSource, levelFilter, diffFilter, state.customDecks]);

  // Real-time status counts for the active scope (including Leech & Suspended)
  const statusCounts = useMemo(() => {
    let unmarked = 0;
    let mastered = 0;
    let hard = 0;
    let leech = 0;
    let suspended = 0;
    for (const c of sourceCards) {
      const st = getCardStatus(c.id);
      if (st === 'mastered') mastered += 1;
      else if (st === 'hard') hard += 1;
      else unmarked += 1;
      const srsCard = state.srs[c.id];
      if (isLeechCard(srsCard)) leech += 1;
      if (srsCard?.suspended) suspended += 1;
    }
    return {all: sourceCards.length, unmarked, mastered, hard, leech, suspended};
  }, [sourceCards, getCardStatus, state.srs]);

  // Base filtered cards (multi-select status filter + optional repeatHardOnlyIds)
  const filteredCards = useMemo(() => {
    let base = sourceCards;
    if (repeatHardOnlyIds) {
      const set = new Set(repeatHardOnlyIds);
      base = base.filter((c) => set.has(c.id));
    } else if (studyMode === 'browse') {
      if (selectedStatuses.length > 0) {
        base = base.filter((c) => matchesStatusFilters(c.id, selectedStatuses));
      }
    } else {
      // SRS due queue mode (automatically excludes suspended cards via buildDueQueue)
      const ids = base.map((c) => c.id);
      const dueRes = buildDueQueue(
        ids,
        state.srs,
        todayKey,
        state.examGoal.newCardsPerDay,
        todayAct.newCards
      );
      const map = new Map(base.map((c) => [c.id, c]));
      base = dueRes.queue.map((id) => map.get(id)!).filter(Boolean);
      if (selectedStatuses.length > 0) {
        base = base.filter((c) => matchesStatusFilters(c.id, selectedStatuses));
      }
    }
    return base;
  }, [
    sourceCards,
    repeatHardOnlyIds,
    studyMode,
    selectedStatuses,
    matchesStatusFilters,
    state.srs,
    todayKey,
    state.examGoal.newCardsPerDay,
    todayAct.newCards,
  ]);

  // Optional shuffle order
  const activeQueue = useMemo(() => {
    if (!shuffleOn) return filteredCards;
    // Use shuffleSeed to trigger explicit reshuffle
    void shuffleSeed;
    return shuffleArray(filteredCards);
  }, [filteredCards, shuffleOn, shuffleSeed]);

  const safeIdx = activeQueue.length > 0 ? Math.min(index, activeQueue.length - 1) : 0;
  const currentCard = sessionDone ? null : activeQueue[safeIdx] || null;
  const currentStatus = currentCard ? getCardStatus(currentCard.id) : 'unmarked';

  const intervals = useMemo(() => {
    if (!currentCard) return {again: 1, hard: 1, good: 1, easy: 4};
    return previewIntervals(state.srs[currentCard.id], currentCard.id, currentCard.deck, todayKey);
  }, [currentCard, state.srs, todayKey]);

  const resetSessionCounters = () => {
    setIndex(0);
    setFlipped(false);
    setSessionDone(false);
    setSessionReviewed(0);
    setSessionNewMastered(0);
    setSessionHardIds([]);
    setRepeatHardOnlyIds(null);
  };

  const toggleStatusFilter = (key: StatusFilterKey) => {
    setRepeatHardOnlyIds(null);
    setSessionDone(false);
    setIndex(0);
    setFlipped(false);
    setSelectedStatuses((prev) => {
      const next = prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key];
      return next.length === 5 ? [] : next;
    });
    // Switch to browse mode automatically if user picks a specific status filter while in SRS mode
    if (studyMode === 'srs') setStudyMode('browse');
  };

  const advanceCard = useCallback(() => {
    setFlipped(false);
    if (studyMode === 'srs' && !repeatHardOnlyIds) {
      if (activeQueue.length <= 1) {
        setSessionDone(true);
      } else {
        setIndex(0);
      }
    } else {
      if (safeIdx + 1 >= activeQueue.length) {
        setSessionDone(true);
      } else {
        setIndex(safeIdx + 1);
      }
    }
  }, [studyMode, repeatHardOnlyIds, activeQueue.length, safeIdx]);

  const handleRate = useCallback(
    (rating: SrsRating) => {
      if (!currentCard) return;
      const wasMastered = masteredSet.has(currentCard.id);
      onRate(currentCard.id, currentCard.deck, rating);
      setSessionReviewed((r) => r + 1);
      if ((rating === 'good' || rating === 'easy') && !wasMastered) {
        setSessionNewMastered((n) => n + 1);
      }
      if (rating === 'again' || rating === 'hard') {
        setSessionHardIds((prev) => (prev.includes(currentCard.id) ? prev : [...prev, currentCard.id]));
      }
      advanceCard();
    },
    [currentCard, masteredSet, onRate, advanceCard]
  );

  const handleQuickMark = useCallback(
    (status: 'mastered' | 'hard' | 'unmarked') => {
      if (!currentCard) return;
      const wasMastered = masteredSet.has(currentCard.id);
      onMarkStatus(currentCard.id, currentCard.deck, status);
      if (status !== 'unmarked') {
        setSessionReviewed((r) => r + 1);
        if (status === 'mastered' && !wasMastered) {
          setSessionNewMastered((n) => n + 1);
        }
        if (status === 'hard') {
          setSessionHardIds((prev) =>
            prev.includes(currentCard.id) ? prev : [...prev, currentCard.id]
          );
        }
        advanceCard();
      }
    },
    [currentCard, masteredSet, onMarkStatus, advanceCard]
  );

  // Text-selection safe flip (exact kanji-n4-plus-plus pointer threshold > 6px)
  const onCardPointerDown = (e: React.PointerEvent) => {
    pointerDownRef.current = {x: e.clientX, y: e.clientY};
  };

  const onCardClick = (e: React.MouseEvent) => {
    const start = pointerDownRef.current;
    pointerDownRef.current = null;
    if (start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 6) return;
    const sel = typeof window !== 'undefined' ? window.getSelection()?.toString() : '';
    if (sel && sel.trim().length > 0) return;
    setFlipped((f) => !f);
  };

  // Complete keyboard shortcuts (Space/Enter flip, ←/→ nav, H hafal, S sulit, A suara, 1-4 SM-2)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (!currentCard) return;

      if (e.code === 'Space') {
        e.preventDefault();
        setFlipped((f) => !f);
      } else if (e.key === 'ArrowLeft') {
        if (safeIdx > 0) {
          e.preventDefault();
          setIndex(safeIdx - 1);
          setFlipped(false);
        }
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        if (safeIdx + 1 < activeQueue.length) {
          setIndex(safeIdx + 1);
          setFlipped(false);
        } else {
          setSessionDone(true);
        }
      } else if (e.key.toLowerCase() === 'a') {
        e.preventDefault();
        speakJapanese(currentCard.reading || currentCard.front);
      } else if (e.key.toLowerCase() === 'h') {
        e.preventDefault();
        handleQuickMark('mastered');
      } else if (e.key.toLowerCase() === 's') {
        e.preventDefault();
        handleQuickMark('hard');
      } else if (flipped) {
        if (e.key === '1') handleRate('again');
        else if (e.key === '2') handleRate('hard');
        else if (e.key === '3') handleRate('good');
        else if (e.key === '4') handleRate('easy');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [flipped, currentCard, safeIdx, activeQueue.length, handleRate, handleQuickMark]);

  const progressPct =
    activeQueue.length === 0 || sessionDone ? 100 : Math.round(((safeIdx + 1) / activeQueue.length) * 100);

  const deckKeyForBulk =
    deckSource === 'kanji' || deckSource === 'kotoba' || deckSource === 'bunpou'
      ? deckSource
      : null;

  const frontLen = currentCard?.front.length ?? 0;

  return (
    <div className="space-y-4">
      {/* Top Bar: Deck, Mode, Level/Diff, Shuffle & Multi-Select Status Filter */}
      <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                ['kanji', `Kosakata Kanji (${KANJI_VOCAB.length})`],
                ['kotoba', `Kotoba (${KOTOBA_LIST.length})`],
                ['bunpou', `Bunpou (${BUNPOU_LIST.length})`],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setDeckSource(id);
                  resetSessionCounters();
                }}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  deckSource === id
                    ? 'bg-sky-600 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {label}
              </button>
            ))}
            {state.customDecks.map((d) => (
              <button
                key={d.id}
                type="button"
                onClick={() => {
                  setDeckSource(`custom:${d.id}`);
                  resetSessionCounters();
                }}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  deckSource === `custom:${d.id}`
                    ? 'bg-sky-600 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {d.name} ({d.cards.length})
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <select
              aria-label="Mode belajar flashcard"
              value={studyMode}
              onChange={(e) => {
                setStudyMode(e.target.value as 'srs' | 'browse');
                resetSessionCounters();
              }}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <option value="srs">Antrean SRS Jatuh Tempo</option>
              <option value="browse">Jelajah &amp; Filter Status ({sourceCards.length})</option>
            </select>

            {(deckSource === 'kanji' || deckSource === 'bunpou') && (
              <select
                aria-label="Filter level JLPT"
                value={levelFilter}
                onChange={(e) => {
                  setLevelFilter(e.target.value as 'ALL' | JlptLevel);
                  resetSessionCounters();
                }}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <option value="ALL">Level: Semua</option>
                <option value="N2">N2 ({deckSource === 'kanji' ? n2Kanji : n2Bunpou})</option>
                <option value="N3">N3 ({deckSource === 'kanji' ? n3Kanji : n3Bunpou})</option>
              </select>
            )}

            {(deckSource === 'kanji' || deckSource === 'kotoba') && (
              <select
                aria-label="Filter tingkat kesulitan"
                value={diffFilter}
                onChange={(e) => {
                  setDiffFilter(e.target.value as 'ALL' | Difficulty);
                  resetSessionCounters();
                }}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <option value="ALL">Kesulitan: Semua</option>
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
              </select>
            )}

            <button
              type="button"
              aria-pressed={shuffleOn}
              onClick={() => {
                setShuffleOn((s) => !s);
                setShuffleSeed((n) => n + 1);
                setIndex(0);
                setFlipped(false);
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 font-semibold transition ${
                shuffleOn
                  ? 'border-sky-400 bg-sky-50 text-sky-800 dark:border-sky-600 dark:bg-sky-950/60 dark:text-sky-200'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              <Shuffle className="h-3.5 w-3.5" />
              <span>Acak: {shuffleOn ? 'nyala' : 'mati'}</span>
            </button>

            {shuffleOn && activeQueue.length > 1 && (
              <button
                type="button"
                onClick={() => {
                  setShuffleSeed((n) => n + 1);
                  setIndex(0);
                  setFlipped(false);
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Acak ulang</span>
              </button>
            )}
          </div>
        </div>

        {/* Multi-select Status Filter Bar (exact kanji-n4-plus-plus UX) */}
        <div
          role="group"
          aria-label="Filter status hafalan kartu (bisa pilih lebih dari satu)"
          className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3 dark:border-slate-800"
        >
          <button
            type="button"
            aria-pressed={selectedStatuses.length === 0 && !repeatHardOnlyIds}
            onClick={() => {
              setSelectedStatuses([]);
              setRepeatHardOnlyIds(null);
              setSessionDone(false);
              setIndex(0);
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
              selectedStatuses.length === 0 && !repeatHardOnlyIds
                ? 'border-sky-400 bg-sky-50 text-sky-800 dark:border-sky-600 dark:bg-sky-950/60 dark:text-sky-200'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
            }`}
          >
            <Filter className="h-3.5 w-3.5" />
            <span>Semua</span>
            <span className="tabular opacity-80">({statusCounts.all})</span>
          </button>

          {(
            [
              {
                key: 'unmarked' as const,
                label: 'Belum ditandai',
                count: statusCounts.unmarked,
                icon: Circle,
                activeCls:
                  'border-sky-400 bg-sky-50 text-sky-900 dark:border-sky-600 dark:bg-sky-950/60 dark:text-sky-100',
                checkCls: 'bg-sky-600 text-white',
              },
              {
                key: 'mastered' as const,
                label: 'Sudah hafal',
                count: statusCounts.mastered,
                icon: CheckCircle2,
                activeCls:
                  'border-emerald-400 bg-emerald-50 text-emerald-900 dark:border-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-100',
                checkCls: 'bg-emerald-600 text-white',
              },
              {
                key: 'hard' as const,
                label: 'Sulit',
                count: statusCounts.hard,
                icon: AlertTriangle,
                activeCls:
                  'border-amber-400 bg-amber-50 text-amber-950 dark:border-amber-600 dark:bg-amber-950/60 dark:text-amber-100',
                checkCls: 'bg-amber-500 text-white',
              },
              {
                key: 'leech' as const,
                label: 'Leech',
                count: statusCounts.leech,
                icon: Flame,
                activeCls:
                  'border-rose-400 bg-rose-50 text-rose-950 dark:border-rose-600 dark:bg-rose-950/60 dark:text-rose-100',
                checkCls: 'bg-rose-600 text-white',
              },
              {
                key: 'suspended' as const,
                label: 'Ditunda',
                count: statusCounts.suspended,
                icon: PauseCircle,
                activeCls:
                  'border-slate-400 bg-slate-100 text-slate-900 dark:border-slate-500 dark:bg-slate-800 dark:text-slate-100',
                checkCls: 'bg-slate-600 text-white',
              },
            ]
          ).map((f) => {
            const active = selectedStatuses.includes(f.key);
            const Icon = f.icon;
            return (
              <button
                key={f.key}
                type="button"
                aria-pressed={active}
                onClick={() => toggleStatusFilter(f.key)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                  active
                    ? f.activeCls
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                }`}
              >
                {active ? (
                  <span
                    className={`inline-flex h-4 w-4 items-center justify-center rounded ${f.checkCls}`}
                  >
                    <Check className="h-3 w-3 stroke-[3]" />
                  </span>
                ) : (
                  <Icon className="h-3.5 w-3.5" />
                )}
                <span>{f.label}</span>
                <span className="tabular opacity-80">({f.count})</span>
              </button>
            );
          })}

          <span className="text-[11px] font-medium text-slate-400 select-none">
            · bisa pilih lebih dari 1
          </span>
        </div>

        {/* Progress Bar & Counter */}
        <div className="space-y-1.5 pt-1">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 tabular dark:text-slate-400">
            <span>
              {repeatHardOnlyIds
                ? `Mode Ulang Kartu Sulit (${activeQueue.length} kartu)`
                : deckSource === 'kanji'
                  ? `Kosakata Kanji (N3: ${n3Kanji} · N2: ${n2Kanji}) · Dilengkapi furigana (bisa diatur)`
                  : deckSource === 'kotoba'
                    ? 'Kotoba N2 (Easy / Medium / Hard) · Dilengkapi furigana (bisa diatur)'
                    : 'Spaced Repetition SM-2 + Filter Status'}
            </span>
            <span>
              Kartu{' '}
              <strong className="text-slate-900 dark:text-white">
                {activeQueue.length === 0 ? 0 : Math.min(safeIdx + 1, activeQueue.length)}
              </strong>{' '}
              / {activeQueue.length}
            </span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
            <div
              className="h-full rounded-full bg-sky-600 transition-all duration-300"
              style={{width: `${progressPct}%`}}
            />
          </div>
        </div>
      </div>

      {/* Main Stage: Session Complete / Empty OR Card + Desktop Side Panel */}
      {!currentCard ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
          <h3 className="text-lg font-bold text-slate-900 dark:text-white">
            {activeQueue.length === 0
              ? selectedStatuses.length > 0
                ? 'Belum ada kartu pada filter status ini'
                : 'Semua Kartu Jatuh Tempo Selesai!'
              : 'Sesi Selesai!'}
          </h3>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
            {activeQueue.length === 0
              ? selectedStatuses.length > 0
                ? 'Coba aktifkan filter lain atau tampilkan semua kartu.'
                : `Batas kartu baru harian (${state.examGoal.newCardsPerDay} kartu) dan review jatuh tempo tuntas.`
              : `${sessionReviewed} kartu diulas · ${sessionNewMastered} hafal baru · ${sessionHardIds.length} ditandai sulit`}
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            {sessionHardIds.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setRepeatHardOnlyIds(sessionHardIds);
                  setSessionDone(false);
                  setIndex(0);
                  setFlipped(false);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2.5 text-xs font-bold text-white hover:bg-amber-600"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Ulangi kartu sulit ({sessionHardIds.length})</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setSelectedStatuses([]);
                setStudyMode('browse');
                resetSessionCounters();
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-sky-700"
            >
              <span>{activeQueue.length === 0 ? 'Tampilkan Semua Kartu' : 'Mulai Sesi Baru'}</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
          {/* Left: 3D Flashcard + SM-2 4-button bar */}
          <div className="space-y-4">
            <div className="fc-scene">
              <div
                onPointerDown={onCardPointerDown}
                onClick={onCardClick}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') setFlipped((f) => !f);
                }}
                aria-label={`Balik kartu flashcard ${currentCard.front}`}
                className={`fc-card min-h-[310px] cursor-pointer rounded-2xl border border-slate-200 bg-white shadow-xs sm:min-h-[360px] dark:border-slate-800 dark:bg-slate-900 ${
                  flipped ? 'is-flipped' : ''
                }`}
              >
                {/* Front Face */}
                <div className="fc-face flex min-h-[310px] flex-col justify-between p-6 sm:min-h-[360px]">
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <div className="flex flex-wrap items-center gap-2">
                      <span>{currentCard.meta}</span>
                      {currentStatus === 'mastered' && (
                        <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                          · ✓ Hafal
                        </span>
                      )}
                      {currentStatus === 'hard' && (
                        <span className="font-semibold text-amber-600 dark:text-amber-400">
                          · ⚠ Sulit
                        </span>
                      )}
                      {isLeechCard(state.srs[currentCard.id]) && (
                        <span className="inline-flex items-center gap-1 rounded bg-rose-100 px-1.5 py-0.5 text-[11px] font-bold text-rose-700 dark:bg-rose-500/20 dark:text-rose-300">
                          <Flame className="h-3 w-3" />
                          Leech · Lupa {state.srs[currentCard.id]?.lapses}×
                        </span>
                      )}
                      {state.srs[currentCard.id]?.suspended && (
                        <span className="inline-flex items-center gap-1 rounded bg-slate-200 px-1.5 py-0.5 text-[11px] font-bold text-slate-700 dark:bg-slate-700 dark:text-slate-200">
                          <PauseCircle className="h-3 w-3" />
                          Ditunda
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        speakJapanese(currentCard.reading || currentCard.front);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-sky-200 bg-sky-50 px-3 py-1.5 text-xs font-bold text-sky-700 hover:bg-sky-100 dark:border-sky-800 dark:bg-sky-950/60 dark:text-sky-200"
                      aria-label="Putar pelafalan audio (A)"
                    >
                      <Volume2 className="h-3.5 w-3.5" />
                      <span>Suara (A)</span>
                    </button>
                  </div>

                  <div className="my-6 text-center select-text">
                    <Jp as="div"
                      className={`jp font-extrabold tracking-tight text-slate-900 dark:text-white ${
                        frontLen >= 6
                          ? 'text-3xl sm:text-5xl'
                          : frontLen >= 4
                            ? 'text-4xl sm:text-6xl'
                            : 'text-5xl sm:text-7xl'
                      }`}
                    >
                      {currentCard.frontRuby ? (
                        <RubyText
                          html={currentCard.frontRuby}
                          showFurigana={state.furigana.flashcards}
                        />
                      ) : (
                        currentCard.front
                      )}
                    </Jp>
                    {state.furigana.flashcards && currentCard.reading && (
                      <Jp as="div" className="mt-3 text-base font-medium text-slate-500 dark:text-slate-400">
                        {currentCard.reading}
                      </Jp>
                    )}
                  </div>

                  <div className="text-center text-xs text-slate-400 select-none">
                    Ketuk kartu atau tekan{' '}
                    <kbd className="rounded border border-slate-300 px-1.5 py-0.5 font-mono text-[10px] dark:border-slate-700">
                      Spasi
                    </kbd>{' '}
                    untuk membalik
                  </div>
                </div>

                {/* Back Face */}
                <div className="fc-face fc-back absolute inset-0 flex min-h-[310px] flex-col justify-between rounded-2xl bg-white p-6 sm:min-h-[360px] dark:bg-slate-900">
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                    <span>{currentCard.meta}</span>
                    <span className="mono">
                      Rep: {state.srs[currentCard.id]?.reps ?? 0} · Ease:{' '}
                      {(state.srs[currentCard.id]?.ease ?? 2.5).toFixed(2)}
                    </span>
                  </div>

                  <div className="space-y-3 py-2 select-text">
                    <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
                      <div>
                        <Jp className="text-2xl font-bold text-slate-900 dark:text-white">
                          {currentCard.frontRuby ? (
                            <RubyText html={currentCard.frontRuby} showFurigana={true} />
                          ) : (
                            currentCard.front
                          )}
                        </Jp>
                        {currentCard.reading && (
                          <Jp className="ml-2 text-sm font-medium text-sky-700 dark:text-sky-400">
                            {currentCard.reading}
                          </Jp>
                        )}
                      </div>
                      <span className="text-base font-bold text-emerald-700 dark:text-emerald-400">
                        {currentCard.meaning}
                      </span>
                    </div>

                    {currentCard.exampleRuby && (
                      <div className="rounded-xl bg-slate-50 p-3.5 dark:bg-slate-800/60">
                        <div className="flex items-start justify-between gap-2">
                          {currentCard.deck === 'custom' ? (
                            <Jp className="text-sm leading-relaxed text-slate-900 dark:text-slate-100">
                              {currentCard.exampleRuby}
                            </Jp>
                          ) : (
                            <RubyText
                              html={currentCard.exampleRuby}
                              showFurigana={state.furigana.examples}
                              className="text-sm leading-relaxed text-slate-900 dark:text-slate-100"
                            />
                          )}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              speakJapanese(currentCard.exampleRuby || '');
                            }}
                            className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-slate-200/70 px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-200 dark:bg-slate-700 dark:text-slate-200"
                            aria-label="Putar audio contoh kalimat"
                          >
                            <Volume2 className="h-3.5 w-3.5" />
                            <span>Kalimat</span>
                          </button>
                        </div>
                        {currentCard.exampleId && (
                          <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400">
                            {currentCard.exampleId}
                          </p>
                        )}
                      </div>
                    )}

                    {currentCard.extra && (
                      <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                        {currentCard.extra}
                      </p>
                    )}

                    {state.cardNotes[currentCard.id] && (
                      <div className="rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2 text-xs text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/30 dark:text-amber-200">
                        <span className="font-bold">Catatanmu: </span>
                        {state.cardNotes[currentCard.id]}
                      </div>
                    )}
                  </div>

                  <div className="text-center text-xs text-slate-400 select-none">
                    Nilai ingatan SM-2 (1–4) atau tandai cepat Hafal (H) / Sulit (S)
                  </div>
                </div>
              </div>
            </div>

            {/* 4-Button SM-2 Rating Bar */}
            <div className="grid grid-cols-4 gap-2">
              {(
                [
                  {
                    key: 'again',
                    label: 'Lagi',
                    shortcut: '1',
                    cls: 'border-rose-300 bg-rose-50 text-rose-800 hover:bg-rose-100 dark:border-rose-500/40 dark:bg-rose-500/10 dark:text-rose-300',
                  },
                  {
                    key: 'hard',
                    label: 'Sulit',
                    shortcut: '2',
                    cls: 'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-300',
                  },
                  {
                    key: 'good',
                    label: 'Bagus',
                    shortcut: '3',
                    cls: 'border-sky-300 bg-sky-50 text-sky-800 hover:bg-sky-100 dark:border-sky-500/40 dark:bg-sky-500/10 dark:text-sky-300',
                  },
                  {
                    key: 'easy',
                    label: 'Mudah',
                    shortcut: '4',
                    cls: 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 dark:border-emerald-500/40 dark:bg-emerald-500/10 dark:text-emerald-300',
                  },
                ] as const
              ).map((btn) => (
                <button
                  key={btn.key}
                  type="button"
                  disabled={!flipped}
                  onClick={() => handleRate(btn.key)}
                  className={`rounded-xl border px-2 py-2.5 text-center transition disabled:cursor-not-allowed disabled:opacity-45 ${btn.cls}`}
                >
                  <div className="text-xs font-bold sm:text-sm">{btn.label}</div>
                  <div className="mt-0.5 text-[11px] opacity-80 tabular">
                    {intervals[btn.key]} hari · [{btn.shortcut}]
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Right: Quick Action & Navigation Panel (kanji-n4-plus-plus parity) */}
          <aside className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={safeIdx <= 0}
                onClick={() => {
                  setIndex((i) => Math.max(0, i - 1));
                  setFlipped(false);
                }}
                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Sebelumnya</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setFlipped(false);
                  if (safeIdx + 1 < activeQueue.length) setIndex(safeIdx + 1);
                  else setSessionDone(true);
                }}
                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <span>Berikutnya</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="space-y-2 border-t border-slate-100 pt-3 dark:border-slate-800">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Penandaan Cepat
              </div>
              <button
                type="button"
                onClick={() => handleQuickMark('mastered')}
                className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-bold text-white transition hover:bg-emerald-700"
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>Tandai Sudah Hafal (H)</span>
              </button>
              <button
                type="button"
                onClick={() => handleQuickMark('hard')}
                className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-3 py-2 text-xs font-bold text-white transition hover:bg-amber-600"
              >
                <AlertTriangle className="h-4 w-4" />
                <span>Tandai Sulit (S)</span>
              </button>
              {currentStatus !== 'unmarked' && (
                <button
                  type="button"
                  onClick={() => handleQuickMark('unmarked')}
                  className="flex min-h-[36px] w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>
                    {currentStatus === 'mastered' ? 'Batalkan Hafal Kartu Ini' : 'Hapus dari Sulit'}
                  </span>
                </button>
              )}
              {onToggleSuspendCard && (
                <button
                  type="button"
                  onClick={() => onToggleSuspendCard(currentCard.id, currentCard.deck)}
                  className={`flex min-h-[36px] w-full items-center justify-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                    state.srs[currentCard.id]?.suspended
                      ? 'border-sky-300 bg-sky-50 text-sky-800 hover:bg-sky-100 dark:border-sky-700 dark:bg-sky-950/50 dark:text-sky-200'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {state.srs[currentCard.id]?.suspended ? (
                    <>
                      <PlayCircle className="h-3.5 w-3.5" />
                      <span>Aktifkan Lagi di SRS</span>
                    </>
                  ) : (
                    <>
                      <PauseCircle className="h-3.5 w-3.5" />
                      <span>Tunda Sementara</span>
                    </>
                  )}
                </button>
              )}
            </div>

            {isLeechCard(state.srs[currentCard.id]) && (
              <div className="space-y-2 rounded-xl border border-rose-200 bg-rose-50/70 p-3 text-xs text-rose-900 dark:border-rose-800/60 dark:bg-rose-950/30 dark:text-rose-200">
                <div className="flex items-center gap-1.5 font-bold">
                  <Flame className="h-3.5 w-3.5 text-rose-600 dark:text-rose-400" />
                  <span>Kartu Leech (Lupa {state.srs[currentCard.id]?.lapses}×)</span>
                </div>
                <p className="text-[11px] leading-relaxed opacity-90">
                  Sering salah berulang. Tulis mnemonic unik agar mudah diingat, atau tunda sementara agar antrean SRS tetap ringan.
                </p>
                {onSetCardNote && (
                  <button
                    type="button"
                    onClick={() => noteTextareaRef.current?.focus()}
                    className="w-full rounded-lg bg-rose-600 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-rose-700"
                  >
                    Tulis Mnemonic Sekarang
                  </button>
                )}
              </div>
            )}

            {/* Personal Mnemonic Note Editor */}
            {onSetCardNote && (
              <CardNoteBox
                key={`${currentCard.id}_${state.cardNotes[currentCard.id] || ''}`}
                initialValue={state.cardNotes[currentCard.id] || ''}
                onSave={(val) => onSetCardNote(currentCard.id, val)}
                textareaRef={noteTextareaRef}
              />
            )}

            {/* Double-tap Safety Bulk Reset (exact kanji-n4-plus-plus UX) */}
            {deckKeyForBulk && (
              <div className="space-y-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Reset Cakupan Aktif
                </div>
                <button
                  type="button"
                  disabled={statusCounts.mastered === 0}
                  onClick={() => {
                    if (!confirmResetMastered) {
                      setConfirmResetMastered(true);
                      return;
                    }
                    onBulkClearStatus(
                      sourceCards.map((c) => c.id),
                      deckKeyForBulk,
                      'mastered'
                    );
                    setConfirmResetMastered(false);
                  }}
                  className={`flex min-h-[36px] w-full items-center justify-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 ${
                    confirmResetMastered
                      ? 'border-rose-500 bg-rose-600 text-white'
                      : 'border-slate-200 bg-white text-slate-600 hover:border-rose-300 hover:text-rose-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>
                    {confirmResetMastered
                      ? 'Yakin? Ketuk lagi untuk reset'
                      : `Reset semua hafal (${statusCounts.mastered})`}
                  </span>
                </button>
                <button
                  type="button"
                  disabled={statusCounts.hard === 0}
                  onClick={() => {
                    if (!confirmResetHard) {
                      setConfirmResetHard(true);
                      return;
                    }
                    onBulkClearStatus(
                      sourceCards.map((c) => c.id),
                      deckKeyForBulk,
                      'hard'
                    );
                    setConfirmResetHard(false);
                  }}
                  className={`flex min-h-[36px] w-full items-center justify-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 ${
                    confirmResetHard
                      ? 'border-rose-500 bg-rose-600 text-white'
                      : 'border-slate-200 bg-white text-slate-600 hover:border-amber-300 hover:text-amber-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>
                    {confirmResetHard
                      ? 'Yakin? Ketuk lagi untuk hapus'
                      : `Hapus semua sulit (${statusCounts.hard})`}
                  </span>
                </button>
              </div>
            )}

            <p className="border-t border-slate-100 pt-2.5 text-[11px] leading-relaxed text-slate-500 dark:border-slate-800 dark:text-slate-400">
              Pintasan: <strong className="text-slate-700 dark:text-slate-300">Spasi</strong> balik ·{' '}
              <strong className="text-slate-700 dark:text-slate-300">←/→</strong> navigasi ·{' '}
              <strong className="text-slate-700 dark:text-slate-300">H</strong> hafal ·{' '}
              <strong className="text-slate-700 dark:text-slate-300">S</strong> sulit ·{' '}
              <strong className="text-slate-700 dark:text-slate-300">A</strong> suara ·{' '}
              <strong className="text-slate-700 dark:text-slate-300">1–4</strong> SRS
            </p>
          </aside>
        </div>
      )}
    </div>
  );
}

function CardNoteBox({
  initialValue,
  onSave,
  textareaRef,
}: {
  initialValue: string;
  onSave: (val: string) => void;
  textareaRef?: React.RefObject<HTMLTextAreaElement | null>;
}) {
  const [draft, setDraft] = useState(initialValue);
  const [saved, setSaved] = useState(false);

  const commit = () => {
    onSave(draft);
    setSaved(true);
    window.setTimeout(() => setSaved(false), 1400);
  };

  return (
    <div className="space-y-1.5 border-t border-slate-100 pt-3 dark:border-slate-800">
      <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">
        <span className="inline-flex items-center gap-1">
          <StickyNote className="h-3.5 w-3.5" />
          <span>Catatan Pribadi</span>
        </span>
        {saved && <span className="text-emerald-600 normal-case dark:text-emerald-400">✓ Tersimpan</span>}
      </div>
      <textarea
        ref={textareaRef}
        rows={2}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => {
          if (draft !== initialValue) onSave(draft);
        }}
        aria-label="Catatan pribadi kartu flashcard"
        placeholder="Tulis mnemonic / jembatan keledai..."
        className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
      />
      <button
        type="button"
        onClick={commit}
        className="w-full rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-900 hover:bg-amber-100 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-200"
      >
        Simpan Catatan
      </button>
    </div>
  );
}
