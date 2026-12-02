import type {SrsCardState, SrsRating} from '../types';

export const LEECH_THRESHOLD = 4;

export function isLeechCard(card: SrsCardState | undefined): boolean {
  return Boolean(card && card.lapses >= LEECH_THRESHOLD);
}

/**
 * Deterministic ±5% interval fuzz/jitter (inspired by Anki) to prevent review-day
 * clustering ("review walls") when many cards are learned on the same day.
 * Only applies to intervals >= 4 days; returns an integer >= 1.
 */
export function applyIntervalJitter(interval: number, seed: string): number {
  if (!Number.isFinite(interval) || interval < 4) return Math.max(1, Math.round(interval));
  // Deterministic FNV-1a 32-bit hash -> [-1, 1]
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const unit = ((h >>> 0) % 10001) / 5000 - 1; // [-1, +1]
  const rawDelta = interval * 0.05;
  const maxDelta = interval >= 7 ? Math.max(1, Math.round(rawDelta)) : Math.round(rawDelta);
  if (maxDelta <= 0) return Math.round(interval);
  const delta = Math.round(unit * maxDelta);
  return Math.max(1, Math.round(interval) + delta);
}

export function toDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDays(dateKey: string, days: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + days);
  return toDateKey(dt);
}

export function diffDays(fromKey: string, toKey: string): number {
  const [fy, fm, fd] = fromKey.split('-').map(Number);
  const [ty, tm, td] = toKey.split('-').map(Number);
  const a = Date.UTC(fy, fm - 1, fd);
  const b = Date.UTC(ty, tm - 1, td);
  return Math.round((b - a) / (1000 * 60 * 60 * 24));
}

/** Returns ISO week key like "2026-W48" for 1-per-week Streak Freeze accounting */
export function getIsoWeekKey(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  const dayNum = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((date.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${date.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

export interface ScheduleOptions {
  enableJitter?: boolean;
  nowMs?: number;
}

/**
 * SM-2 Spaced Repetition scheduler for all study cards with deterministic ±5% interval jitter
 * for intervals >= 4 days to distribute future review load smoothly.
 * - again: reset reps to 0, interval 1 day, increment lapses, decrease ease
 * - hard: modest interval bump (1.2x), slight ease penalty
 * - good: standard SM-2 progression (1 -> 3 -> 7 -> interval * ease)
 * - easy: accelerated progression (4 -> 7 -> interval * ease * 1.3), ease bonus
 */
export function scheduleSrsCard(
  existing: SrsCardState | undefined,
  id: string,
  deck: SrsCardState['deck'],
  rating: SrsRating,
  todayKey: string = toDateKey(),
  options?: ScheduleOptions
): SrsCardState {
  const prev: SrsCardState = existing ?? {
    id,
    deck,
    reps: 0,
    interval: 0,
    ease: 2.5,
    lapses: 0,
    due: todayKey,
    lastReviewed: todayKey,
  };

  let reps = prev.reps;
  let interval = prev.interval;
  let ease = prev.ease;
  let lapses = prev.lapses;

  if (rating === 'again') {
    reps = 0;
    interval = 1;
    lapses += 1;
    ease = Math.max(1.3, Number((ease - 0.2).toFixed(2)));
  } else if (rating === 'hard') {
    reps = Math.max(1, reps + 1);
    if (prev.reps === 0) {
      interval = 1;
    } else if (prev.reps === 1) {
      interval = 2;
    } else {
      interval = Math.max(prev.interval + 1, Math.round(prev.interval * 1.2));
    }
    ease = Math.max(1.3, Number((ease - 0.15).toFixed(2)));
  } else if (rating === 'good') {
    reps += 1;
    if (reps === 1) {
      interval = 1;
    } else if (reps === 2) {
      interval = 3;
    } else if (reps === 3) {
      interval = 7;
    } else {
      interval = Math.max(prev.interval + 1, Math.round(prev.interval * ease));
    }
    ease = Number(ease.toFixed(2));
  } else {
    // easy
    reps += 1;
    if (reps === 1) {
      interval = 4;
    } else if (reps === 2) {
      interval = 7;
    } else {
      interval = Math.max(prev.interval + 2, Math.round(prev.interval * ease * 1.3));
    }
    ease = Math.min(3.0, Number((ease + 0.15).toFixed(2)));
  }

  const useJitter = options?.enableJitter ?? true;
  if (useJitter && interval >= 4) {
    interval = applyIntervalJitter(interval, `${id}|${todayKey}|${reps}|${rating}`);
  }

  return {
    id,
    deck,
    reps,
    interval,
    ease,
    lapses,
    due: addDays(todayKey, interval),
    lastReviewed: todayKey,
    lastRating: rating,
    ...(prev.suspended ? {suspended: true} : {}),
    updatedAt: options?.nowMs ?? Date.now(),
  };
}

export function previewIntervals(
  existing: SrsCardState | undefined,
  id: string,
  deck: SrsCardState['deck'],
  todayKey: string = toDateKey()
): Record<SrsRating, number> {
  return {
    again: scheduleSrsCard(existing, id, deck, 'again', todayKey).interval,
    hard: scheduleSrsCard(existing, id, deck, 'hard', todayKey).interval,
    good: scheduleSrsCard(existing, id, deck, 'good', todayKey).interval,
    easy: scheduleSrsCard(existing, id, deck, 'easy', todayKey).interval,
  };
}

export interface DueQueueResult {
  dueIds: string[];
  newIds: string[];
  queue: string[];
  remainingNewAllowance: number;
  suspendedIds: string[];
  leechIds: string[];
}

/**
 * Builds today's SRS study queue:
 * 1. Skips suspended leech cards (`card.suspended === true`)
 * 2. All active reviewed cards whose `due <= todayKey`, ordered oldest-due first
 * 3. Up to `max(0, newCardsPerDay - newStudiedToday)` unseen cards from the deck
 */
export function buildDueQueue(
  allItemIds: readonly string[],
  srsMap: Record<string, SrsCardState>,
  todayKey: string,
  newCardsPerDay: number,
  newStudiedToday: number
): DueQueueResult {
  const dueCards: {id: string; due: string; lapses: number}[] = [];
  const unseenIds: string[] = [];
  const suspendedIds: string[] = [];
  const leechIds: string[] = [];

  for (const id of allItemIds) {
    const card = srsMap[id];
    if (isLeechCard(card)) {
      leechIds.push(id);
    }
    if (card?.suspended) {
      suspendedIds.push(id);
      continue;
    }
    if (!card) {
      unseenIds.push(id);
    } else if (card.due <= todayKey) {
      dueCards.push({id, due: card.due, lapses: card.lapses});
    }
  }

  dueCards.sort((a, b) => {
    if (a.due !== b.due) return a.due < b.due ? -1 : 1;
    return b.lapses - a.lapses;
  });

  const remainingNewAllowance = Math.max(0, newCardsPerDay - newStudiedToday);
  const newIds = unseenIds.slice(0, remainingNewAllowance);
  const dueIds = dueCards.map((c) => c.id);

  return {
    dueIds,
    newIds,
    queue: [...dueIds, ...newIds],
    remainingNewAllowance,
    suspendedIds,
    leechIds,
  };
}

export interface StreakUpdateResult {
  streak: number;
  bestStreak: number;
  lastStudyDate: string;
  lastFreezeUsedWeek: string;
  freezeCountUsed: number;
  usedFreezeNow: boolean;
}

/**
 * Updates study streak with 1 Streak Freeze per ISO week.
 */
export function updateStreakWithFreeze(
  current: {
    streak: number;
    bestStreak: number;
    lastStudyDate: string;
    lastFreezeUsedWeek: string;
    freezeCountUsed: number;
  },
  todayKey: string = toDateKey()
): StreakUpdateResult {
  if (!current.lastStudyDate) {
    return {
      streak: 1,
      bestStreak: Math.max(1, current.bestStreak),
      lastStudyDate: todayKey,
      lastFreezeUsedWeek: current.lastFreezeUsedWeek,
      freezeCountUsed: current.freezeCountUsed,
      usedFreezeNow: false,
    };
  }

  const gap = diffDays(current.lastStudyDate, todayKey);
  if (gap <= 0) {
    return {
      ...current,
      streak: Math.max(1, current.streak),
      bestStreak: Math.max(current.bestStreak, current.streak, 1),
      usedFreezeNow: false,
    };
  }

  if (gap === 1) {
    const nextStreak = current.streak + 1;
    return {
      streak: nextStreak,
      bestStreak: Math.max(current.bestStreak, nextStreak),
      lastStudyDate: todayKey,
      lastFreezeUsedWeek: current.lastFreezeUsedWeek,
      freezeCountUsed: current.freezeCountUsed,
      usedFreezeNow: false,
    };
  }

  const currentWeek = getIsoWeekKey(todayKey);
  if (gap === 2 && current.lastFreezeUsedWeek !== currentWeek) {
    const nextStreak = current.streak + 1;
    return {
      streak: nextStreak,
      bestStreak: Math.max(current.bestStreak, nextStreak),
      lastStudyDate: todayKey,
      lastFreezeUsedWeek: currentWeek,
      freezeCountUsed: current.freezeCountUsed + 1,
      usedFreezeNow: true,
    };
  }

  return {
    streak: 1,
    bestStreak: Math.max(current.bestStreak, 1),
    lastStudyDate: todayKey,
    lastFreezeUsedWeek: current.lastFreezeUsedWeek,
    freezeCountUsed: current.freezeCountUsed,
    usedFreezeNow: false,
  };
}

export function isStreakFreezeAvailable(
  lastFreezeUsedWeek: string,
  todayKey: string = toDateKey()
): boolean {
  return lastFreezeUsedWeek !== getIsoWeekKey(todayKey);
}
