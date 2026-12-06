import type {AppState, SrsCardState} from '../types';
import {addDays, toDateKey} from './srs';
import {sanitizeCardNotes, sanitizeMistakeBank} from './mistakes';
import {
  createEmptySyncMeta,
  mergeAppStatesWithLwwAndTombstones,
  sanitizeSyncMeta,
} from './syncMerge';

export const STORAGE_KEY = 'n2jago.v2';
export const LEGACY_V1_KEY = 'n2jago.v1';
export const CORRUPT_BACKUP_PREFIX = 'n2jago.v2.corrupt.';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/**
 * Returns YYYY-MM-DD for the first Sunday of a given year and 1-indexed month.
 * JLPT is traditionally held on the first Sunday of July and December.
 */
function firstSundayOfMonth(year: number, month1Indexed: number): string {
  const firstDow = new Date(Date.UTC(year, month1Indexed - 1, 1)).getUTCDay(); // 0 = Sunday
  const day = firstDow === 0 ? 1 : 8 - firstDow;
  return `${year}-${String(month1Indexed).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function getDefaultExamDate(todayKey: string = toDateKey()): string {
  // Choose the next upcoming JLPT July/December window (first Sunday) at least 30 days away
  const [y, m, d] = todayKey.split('-').map(Number);
  const todayMs = Date.UTC(y, m - 1, d);
  const candidates = [
    firstSundayOfMonth(y, 7),
    firstSundayOfMonth(y, 12),
    firstSundayOfMonth(y + 1, 7),
    firstSundayOfMonth(y + 1, 12),
  ];
  for (const cand of candidates) {
    const [cy, cm, cd] = cand.split('-').map(Number);
    const diffDays = Math.round((Date.UTC(cy, cm - 1, cd) - todayMs) / 86_400_000);
    if (diffDays >= 30) return cand;
  }
  return firstSundayOfMonth(y + 1, 7);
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
    syncMeta: createEmptySyncMeta(),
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
          ...(card.suspended ? {suspended: true} : {}),
          ...(typeof card.updatedAt === 'number' && Number.isFinite(card.updatedAt) && card.updatedAt > 0
            ? {updatedAt: Math.round(card.updatedAt)}
            : {}),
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
    syncMeta: sanitizeSyncMeta(obj.syncMeta),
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

export interface LoadAppStateResult {
  state: AppState;
  migratedFromV1: boolean;
  error?: string;
  corruptBackupKey?: string;
  corruptRaw?: string;
}

/**
 * Loads and validates AppState from storage (with automatic v1 migration).
 * If stored JSON is corrupt, quarantines the raw payload to a timestamped backup key
 * so user progress is never silently overwritten.
 */
export function loadAppState(
  storage: StorageLike | null = typeof window !== 'undefined' ? window.localStorage : null,
  todayKey: string = toDateKey()
): LoadAppStateResult {
  if (!storage) return {state: createDefaultState(todayKey), migratedFromV1: false};

  let rawV2: string | null = null;
  let rawV1: string | null = null;
  try {
    rawV2 = storage.getItem(STORAGE_KEY);
  } catch (err) {
    return {
      state: createDefaultState(todayKey),
      migratedFromV1: false,
      error: err instanceof Error ? err.message : 'Gagal mengakses penyimpanan browser',
    };
  }

  if (rawV2 !== null && rawV2 !== '') {
    try {
      const parsed = JSON.parse(rawV2);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new Error('Struktur data tersimpan tidak valid (bukan objek).');
      }
      return {state: validateAndNormalizeState(parsed, todayKey), migratedFromV1: false};
    } catch (err) {
      const backupKey = `${CORRUPT_BACKUP_PREFIX}${Date.now()}`;
      try {
        storage.setItem(backupKey, rawV2);
      } catch {
        // Best-effort quarantine; raw string is still returned in memory for download
      }
      return {
        state: createDefaultState(todayKey),
        migratedFromV1: false,
        error: err instanceof Error ? err.message : 'Gagal membaca data tersimpan',
        corruptBackupKey: backupKey,
        corruptRaw: rawV2,
      };
    }
  }

  try {
    rawV1 = storage.getItem(LEGACY_V1_KEY);
    if (rawV1) {
      const parsedV1 = JSON.parse(rawV1);
      if (parsedV1 && typeof parsedV1 === 'object' && !Array.isArray(parsedV1)) {
        return {
          state: migrateV1ToV2(parsedV1 as Record<string, unknown>, todayKey),
          migratedFromV1: true,
        };
      }
    }
  } catch (err) {
    const backupKey = `${CORRUPT_BACKUP_PREFIX}v1.${Date.now()}`;
    if (rawV1) {
      try {
        storage.setItem(backupKey, rawV1);
      } catch {
        // Best-effort quarantine
      }
    }
    return {
      state: createDefaultState(todayKey),
      migratedFromV1: false,
      error: err instanceof Error ? err.message : 'Gagal membaca data v1 tersimpan',
      ...(rawV1 ? {corruptBackupKey: backupKey, corruptRaw: rawV1} : {}),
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
 * Backup Restore & Cloud Sync MERGE (Gabungkan) mode:
 * Uses per-field Last-Write-Wins (LWW) timestamps and deletion tombstones so
 * deleted decks, notes, mistakes, and unmarked statuses converge cleanly across devices.
 */
export function mergeAppStates(current: AppState, incomingRaw: unknown): AppState {
  const incoming =
    incomingRaw &&
    typeof incomingRaw === 'object' &&
    (incomingRaw as Record<string, unknown>).version === 2
      ? validateAndNormalizeState(incomingRaw)
      : incomingRaw && typeof incomingRaw === 'object'
        ? migrateV1ToV2(incomingRaw as Record<string, unknown>)
        : createDefaultState();

  return mergeAppStatesWithLwwAndTombstones(current, incoming);
}
