import type {AppState, SrsCardState} from '../types';
import {addDays, toDateKey} from './srs';
import {mergeMistakeBanks, sanitizeCardNotes, sanitizeMistakeBank} from './mistakes';

export const STORAGE_KEY = 'n2jago.v2';
export const LEGACY_V1_KEY = 'n2jago.v1';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function getDefaultExamDate(todayKey: string = toDateKey()): string {
  // Choose the next upcoming JLPT July/December window that is at least 30 days away
  const [y, m, d] = todayKey.split('-').map(Number);
  const todayMs = Date.UTC(y, m - 1, d);
  const candidates = [
    `${y}-07-05`,
    `${y}-12-06`,
    `${y + 1}-07-04`,
    `${y + 1}-12-05`,
  ];
  for (const cand of candidates) {
    const [cy, cm, cd] = cand.split('-').map(Number);
    const diffDays = Math.round((Date.UTC(cy, cm - 1, cd) - todayMs) / 86_400_000);
    if (diffDays >= 30) return cand;
  }
  return `${y + 1}-07-04`;
}

export function createDefaultState(todayKey: string = toDateKey()): AppState {
  return {
    version: 2,
    xp: 0,
    streak: 0,
    bestStreak: 0,
    lastStudyDate: '',
    lastFreezeUsedWeek: '',
    freezeCountUsed: 0,
    srs: {},
    masteredKanji: [],
    hardKanji: [],
    masteredKotoba: [],
    hardKotoba: [],
    learnedBunpou: [],
    completedDokkai: [],
    completedListening: [],
    activity: {},
    accuracyHistory: [],
    quizSessions: [],
    mockHistory: [],
    lastDiagnostic: null,
    customDecks: [],
    cardNotes: {},
    mistakeBank: [],
    examGoal: {
      targetLevel: 'N2',
      examDate: getDefaultExamDate(todayKey),
      dailyCardGoal: 25,
      newCardsPerDay: 15,
      weeklyDaysGoal: 5,
      weeklyXpGoal: 500,
    },
    reminder: {
      enabled: false,
      time: '20:00',
    },
    furigana: {
      flashcards: true,
      examples: true,
      dokkai: true,
      quiz: true,
    },
    profile: {
      displayName: 'Pembelajar N2',
      avatarColor: '#0284c7',
    },
    records: {
      bestDailyReviews: 0,
      bestMockScore: 0,
      bestQuizAccuracy: 0,
      totalSessions: 0,
    },
  };
}

function uniqueStrings(arr: unknown): string[] {
  if (!Array.isArray(arr)) return [];
  const set = new Set<string>();
  for (const item of arr) {
    if (typeof item === 'string' && item.trim()) set.add(item);
  }
  return Array.from(set);
}

function clampNum(val: unknown, fallback: number, min = 0, max = 10_000_000): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.max(min, Math.min(max, val));
}

export function validateAndNormalizeState(raw: unknown, todayKey: string = toDateKey()): AppState {
  const base = createDefaultState(todayKey);
  if (!raw || typeof raw !== 'object') return base;
  const obj = raw as Record<string, unknown>;

  const srs: Record<string, SrsCardState> = {};
  if (obj.srs && typeof obj.srs === 'object') {
    for (const [k, v] of Object.entries(obj.srs as Record<string, unknown>)) {
      if (!v || typeof v !== 'object') continue;
      const card = v as Record<string, unknown>;
      if (typeof card.id === 'string' && typeof card.due === 'string') {
        srs[k] = {
          id: card.id,
          deck:
            card.deck === 'kanji' ||
            card.deck === 'kotoba' ||
            card.deck === 'bunpou' ||
            card.deck === 'custom' ||
            card.deck === 'error'
              ? card.deck
              : 'kanji',
          reps: clampNum(card.reps, 0, 0, 10000),
          interval: clampNum(card.interval, 1, 0, 3650),
          ease: clampNum(card.ease, 2.5, 1.3, 3.0),
          lapses: clampNum(card.lapses, 0, 0, 10000),
          due: card.due,
          lastReviewed: typeof card.lastReviewed === 'string' ? card.lastReviewed : todayKey,
          lastRating:
            card.lastRating === 'again' ||
            card.lastRating === 'hard' ||
            card.lastRating === 'good' ||
            card.lastRating === 'easy'
              ? card.lastRating
              : undefined,
        };
      }
    }
  }

  const eg = (obj.examGoal && typeof obj.examGoal === 'object'
    ? obj.examGoal
    : {}) as Record<string, unknown>;
  const rem = (obj.reminder && typeof obj.reminder === 'object'
    ? obj.reminder
    : {}) as Record<string, unknown>;
  const furi = (obj.furigana && typeof obj.furigana === 'object'
    ? obj.furigana
    : {}) as Record<string, unknown>;
  const rec = (obj.records && typeof obj.records === 'object'
    ? obj.records
    : {}) as Record<string, unknown>;

  return {
    version: 2,
    xp: clampNum(obj.xp, 0),
    streak: clampNum(obj.streak, 0, 0, 10000),
    bestStreak: Math.max(clampNum(obj.bestStreak, 0, 0, 10000), clampNum(obj.streak, 0, 0, 10000)),
    lastStudyDate: typeof obj.lastStudyDate === 'string' ? obj.lastStudyDate : '',
    lastFreezeUsedWeek: typeof obj.lastFreezeUsedWeek === 'string' ? obj.lastFreezeUsedWeek : '',
    freezeCountUsed: clampNum(obj.freezeCountUsed, 0, 0, 10000),
    srs,
    masteredKanji: uniqueStrings(obj.masteredKanji),
    hardKanji: uniqueStrings(obj.hardKanji),
    masteredKotoba: uniqueStrings(obj.masteredKotoba),
    hardKotoba: uniqueStrings(obj.hardKotoba),
    learnedBunpou: uniqueStrings(obj.learnedBunpou),
    completedDokkai: uniqueStrings(obj.completedDokkai),
    completedListening: uniqueStrings(obj.completedListening),
    activity:
      obj.activity && typeof obj.activity === 'object'
        ? (obj.activity as AppState['activity'])
        : {},
    accuracyHistory: Array.isArray(obj.accuracyHistory)
      ? (obj.accuracyHistory as AppState['accuracyHistory']).slice(-300)
      : [],
    quizSessions: Array.isArray(obj.quizSessions)
      ? (obj.quizSessions as AppState['quizSessions']).slice(0, 40)
      : [],
    mockHistory: Array.isArray(obj.mockHistory)
      ? (obj.mockHistory as AppState['mockHistory']).slice(-50)
      : [],
    lastDiagnostic:
      obj.lastDiagnostic && typeof obj.lastDiagnostic === 'object'
        ? (obj.lastDiagnostic as AppState['lastDiagnostic'])
        : null,
    customDecks: Array.isArray(obj.customDecks)
      ? (obj.customDecks as AppState['customDecks'])
      : [],
    cardNotes: sanitizeCardNotes(obj.cardNotes),
    mistakeBank: sanitizeMistakeBank(obj.mistakeBank),
    examGoal: {
      targetLevel: eg.targetLevel === 'N3' ? 'N3' : 'N2',
      examDate:
        typeof eg.examDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(eg.examDate)
          ? eg.examDate
          : base.examGoal.examDate,
      dailyCardGoal: clampNum(eg.dailyCardGoal, base.examGoal.dailyCardGoal, 5, 300),
      newCardsPerDay: clampNum(eg.newCardsPerDay, base.examGoal.newCardsPerDay, 1, 100),
      weeklyDaysGoal: clampNum(eg.weeklyDaysGoal, base.examGoal.weeklyDaysGoal, 1, 7),
      weeklyXpGoal: clampNum(eg.weeklyXpGoal, base.examGoal.weeklyXpGoal, 50, 50000),
    },
    reminder: {
      enabled: Boolean(rem.enabled),
      time: typeof rem.time === 'string' && /^\d{2}:\d{2}$/.test(rem.time) ? rem.time : '20:00',
      lastNotifiedDate: typeof rem.lastNotifiedDate === 'string' ? rem.lastNotifiedDate : undefined,
    },
    furigana: {
      flashcards: furi.flashcards !== undefined ? Boolean(furi.flashcards) : true,
      examples: furi.examples !== undefined ? Boolean(furi.examples) : true,
      dokkai: furi.dokkai !== undefined ? Boolean(furi.dokkai) : true,
      quiz: furi.quiz !== undefined ? Boolean(furi.quiz) : true,
    },
    profile: {
      displayName:
        obj.profile &&
        typeof obj.profile === 'object' &&
        typeof (obj.profile as Record<string, unknown>).displayName === 'string' &&
        ((obj.profile as Record<string, unknown>).displayName as string).trim()
          ? ((obj.profile as Record<string, unknown>).displayName as string).trim().slice(0, 40)
          : base.profile.displayName,
      avatarColor:
        obj.profile &&
        typeof obj.profile === 'object' &&
        typeof (obj.profile as Record<string, unknown>).avatarColor === 'string'
          ? ((obj.profile as Record<string, unknown>).avatarColor as string)
          : base.profile.avatarColor,
    },
    records: {
      bestDailyReviews: clampNum(rec.bestDailyReviews, 0),
      bestMockScore: clampNum(rec.bestMockScore, 0, 0, 180),
      bestQuizAccuracy: clampNum(rec.bestQuizAccuracy, 0, 0, 100),
      totalSessions: clampNum(rec.totalSessions, 0),
    },
  };
}

/**
 * Migrates legacy `n2jago.v1` JSON state into `AppState` v2 without losing any XP, streak, or lists.
 */
export function migrateV1ToV2(v1: Record<string, unknown>, todayKey: string = toDateKey()): AppState {
  const next = createDefaultState(todayKey);
  next.xp = clampNum(v1.xp, 0);
  next.streak = clampNum(v1.streak, 0, 0, 10000);
  next.bestStreak = next.streak;
  next.lastStudyDate = typeof v1.last === 'string' ? v1.last : '';
  next.masteredKanji = uniqueStrings(v1.mk);
  next.hardKanji = uniqueStrings(v1.hk);
  next.masteredKotoba = uniqueStrings(v1.mw);
  next.hardKotoba = uniqueStrings(v1.hw);
  next.learnedBunpou = uniqueStrings(v1.lg);
  next.completedDokkai = uniqueStrings(v1.rd);

  // Convert legacy mastered/hard cards into initial SM-2 SRS entries
  for (const id of next.masteredKanji) {
    next.srs[id] = {
      id,
      deck: 'kanji',
      reps: 3,
      interval: 14,
      ease: 2.5,
      lapses: 0,
      due: addDays(todayKey, 7),
      lastReviewed: todayKey,
      lastRating: 'good',
    };
  }
  for (const id of next.hardKanji) {
    next.srs[id] = {
      id,
      deck: 'kanji',
      reps: 1,
      interval: 1,
      ease: 2.1,
      lapses: 1,
      due: todayKey,
      lastReviewed: todayKey,
      lastRating: 'hard',
    };
  }
  for (const id of next.masteredKotoba) {
    next.srs[id] = {
      id,
      deck: 'kotoba',
      reps: 3,
      interval: 14,
      ease: 2.5,
      lapses: 0,
      due: addDays(todayKey, 7),
      lastReviewed: todayKey,
      lastRating: 'good',
    };
  }
  return next;
}

/**
 * Loads and validates AppState from storage (with automatic v1 migration).
 */
export function loadAppState(
  storage: StorageLike | null = typeof window !== 'undefined' ? window.localStorage : null,
  todayKey: string = toDateKey()
): {state: AppState; migratedFromV1: boolean; error?: string} {
  if (!storage) return {state: createDefaultState(todayKey), migratedFromV1: false};

  try {
    const rawV2 = storage.getItem(STORAGE_KEY);
    if (rawV2) {
      const parsed = JSON.parse(rawV2);
      return {state: validateAndNormalizeState(parsed, todayKey), migratedFromV1: false};
    }

    const rawV1 = storage.getItem(LEGACY_V1_KEY);
    if (rawV1) {
      const parsedV1 = JSON.parse(rawV1);
      if (parsedV1 && typeof parsedV1 === 'object') {
        return {
          state: migrateV1ToV2(parsedV1 as Record<string, unknown>, todayKey),
          migratedFromV1: true,
        };
      }
    }
  } catch (err) {
    return {
      state: createDefaultState(todayKey),
      migratedFromV1: false,
      error: err instanceof Error ? err.message : 'Gagal membaca data tersimpan',
    };
  }
  return {state: createDefaultState(todayKey), migratedFromV1: false};
}

/**
 * Persists AppState with read-back verification.
 * If writing fails or read-back does not match, rolls back to previous string and returns `{ok: false, error}`.
 */
export function saveAppStateVerified(
  nextState: AppState,
  storage: StorageLike | null = typeof window !== 'undefined' ? window.localStorage : null
): {ok: boolean; error?: string} {
  if (!storage) return {ok: false, error: 'Penyimpanan lokal tidak tersedia'};

  let prevRaw: string | null = null;
  try {
    prevRaw = storage.getItem(STORAGE_KEY);
    const serialized = JSON.stringify(nextState);
    storage.setItem(STORAGE_KEY, serialized);

    // Read-back verification
    const readBack = storage.getItem(STORAGE_KEY);
    if (readBack !== serialized) {
      if (prevRaw !== null) storage.setItem(STORAGE_KEY, prevRaw);
      return {ok: false, error: 'Verifikasi tulis gagal — perubahan dibatalkan.'};
    }
    return {ok: true};
  } catch (err) {
    try {
      if (prevRaw !== null) storage.setItem(STORAGE_KEY, prevRaw);
    } catch {
      // Ignore rollback error if storage is completely full/blocked
    }
    return {
      ok: false,
      error:
        err instanceof Error
          ? `Gagal menyimpan data: ${err.message}`
          : 'Gagal menyimpan data ke browser.',
    };
  }
}

/**
 * Backup Restore in MERGE (Gabungkan) mode:
 * - Takes max XP, streak, bestStreak, personal records
 * - Unions mastered/hard/learned/completed lists
 * - Merges SRS cards by keeping the card with more recent `lastReviewed` (or higher reps)
 * - Merges daily activity by taking max per day
 * - Merges custom decks by ID (without overwriting distinct decks)
 */
export function mergeAppStates(current: AppState, incomingRaw: unknown): AppState {
  const incoming =
    incomingRaw && typeof incomingRaw === 'object' && (incomingRaw as Record<string, unknown>).version === 2
      ? validateAndNormalizeState(incomingRaw)
      : incomingRaw && typeof incomingRaw === 'object'
        ? migrateV1ToV2(incomingRaw as Record<string, unknown>)
        : createDefaultState();

  const union = (a: string[], b: string[]) => Array.from(new Set([...a, ...b]));

  const mergedSrs: Record<string, SrsCardState> = {...current.srs};
  for (const [id, incCard] of Object.entries(incoming.srs)) {
    const curCard = mergedSrs[id];
    if (!curCard) {
      mergedSrs[id] = incCard;
    } else if (
      incCard.lastReviewed > curCard.lastReviewed ||
      (incCard.lastReviewed === curCard.lastReviewed && incCard.reps > curCard.reps)
    ) {
      mergedSrs[id] = incCard;
    }
  }

  const mergedActivity = {...current.activity};
  for (const [date, incAct] of Object.entries(incoming.activity)) {
    const curAct = mergedActivity[date];
    if (!curAct) {
      mergedActivity[date] = incAct;
    } else {
      mergedActivity[date] = {
        date,
        reviews: Math.max(curAct.reviews, incAct.reviews),
        newCards: Math.max(curAct.newCards, incAct.newCards),
        xp: Math.max(curAct.xp, incAct.xp),
        quizzes: Math.max(curAct.quizzes, incAct.quizzes),
      };
    }
  }

  const deckMap = new Map(current.customDecks.map((d) => [d.id, d]));
  for (const d of incoming.customDecks) {
    if (!deckMap.has(d.id)) {
      deckMap.set(d.id, d);
    } else {
      const existing = deckMap.get(d.id)!;
      const cardIds = new Set(existing.cards.map((c) => c.id));
      const added = d.cards.filter((c) => !cardIds.has(c.id));
      deckMap.set(d.id, {...existing, cards: [...existing.cards, ...added]});
    }
  }

  const mockMap = new Map(current.mockHistory.map((m) => [m.id, m]));
  for (const m of incoming.mockHistory) mockMap.set(m.id, m);

  const quizSessionMap = new Map(current.quizSessions.map((s) => [s.id, s]));
  for (const s of incoming.quizSessions) quizSessionMap.set(s.id, s);

  return {
    ...current,
    xp: Math.max(current.xp, incoming.xp),
    streak: Math.max(current.streak, incoming.streak),
    bestStreak: Math.max(current.bestStreak, incoming.bestStreak, current.streak, incoming.streak),
    lastStudyDate:
      incoming.lastStudyDate > current.lastStudyDate
        ? incoming.lastStudyDate
        : current.lastStudyDate,
    srs: mergedSrs,
    masteredKanji: union(current.masteredKanji, incoming.masteredKanji),
    hardKanji: union(current.hardKanji, incoming.hardKanji),
    masteredKotoba: union(current.masteredKotoba, incoming.masteredKotoba),
    hardKotoba: union(current.hardKotoba, incoming.hardKotoba),
    learnedBunpou: union(current.learnedBunpou, incoming.learnedBunpou),
    completedDokkai: union(current.completedDokkai, incoming.completedDokkai),
    completedListening: union(current.completedListening, incoming.completedListening),
    activity: mergedActivity,
    accuracyHistory: [...current.accuracyHistory, ...incoming.accuracyHistory].slice(-300),
    quizSessions: Array.from(quizSessionMap.values())
      .sort((a, b) => (a.completedAt > b.completedAt ? -1 : 1))
      .slice(0, 40),
    mockHistory: Array.from(mockMap.values())
      .sort((a, b) => (a.date < b.date ? -1 : 1))
      .slice(-50),
    lastDiagnostic:
      incoming.lastDiagnostic &&
      (!current.lastDiagnostic || incoming.lastDiagnostic.date > current.lastDiagnostic.date)
        ? incoming.lastDiagnostic
        : current.lastDiagnostic,
    customDecks: Array.from(deckMap.values()),
    cardNotes: sanitizeCardNotes({...incoming.cardNotes, ...current.cardNotes}),
    mistakeBank: mergeMistakeBanks(current.mistakeBank, incoming.mistakeBank),
    profile:
      current.profile.displayName !== 'Pembelajar N2' ? current.profile : incoming.profile,
    records: {
      bestDailyReviews: Math.max(current.records.bestDailyReviews, incoming.records.bestDailyReviews),
      bestMockScore: Math.max(current.records.bestMockScore, incoming.records.bestMockScore),
      bestQuizAccuracy: Math.max(current.records.bestQuizAccuracy, incoming.records.bestQuizAccuracy),
      totalSessions: Math.max(current.records.totalSessions, incoming.records.totalSessions),
    },
  };
}
