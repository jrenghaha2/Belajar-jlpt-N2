import type {
  AppState,
  CategoryAccuracyEntry,
  CustomDeck,
  DailyActivity,
  MistakeRecord,
  SrsCardState,
  SyncMeta,
} from '../types';

export const TOMBSTONE_RETENTION_MS = 90 * 24 * 60 * 60 * 1000; // 90 days
export const MAX_SYNC_META_ENTRIES = 1000;

export function createEmptySyncMeta(): SyncMeta {
  return {
    fieldUpdatedAt: {},
    tombstones: {},
  };
}

/**
 * Normalizes and prunes syncMeta maps to keep Firestore payload bounded
 * (drops tombstones older than 90 days and caps both maps to MAX_SYNC_META_ENTRIES).
 */
export function sanitizeSyncMeta(raw: unknown, nowMs = Date.now()): SyncMeta {
  const out: SyncMeta = {fieldUpdatedAt: {}, tombstones: {}};
  if (!raw || typeof raw !== 'object') return out;
  const obj = raw as Record<string, unknown>;

  if (obj.fieldUpdatedAt && typeof obj.fieldUpdatedAt === 'object') {
    const entries = Object.entries(obj.fieldUpdatedAt as Record<string, unknown>)
      .filter(([k, v]) => typeof k === 'string' && k.length > 0 && k.length <= 120 && typeof v === 'number' && Number.isFinite(v) && v > 0)
      .sort((a, b) => (b[1] as number) - (a[1] as number))
      .slice(0, MAX_SYNC_META_ENTRIES);
    for (const [k, v] of entries) {
      out.fieldUpdatedAt[k] = Math.round(v as number);
    }
  }

  if (obj.tombstones && typeof obj.tombstones === 'object') {
    const cutoff = nowMs - TOMBSTONE_RETENTION_MS;
    const entries = Object.entries(obj.tombstones as Record<string, unknown>)
      .filter(
        ([k, v]) =>
          typeof k === 'string' &&
          k.length > 0 &&
          k.length <= 120 &&
          typeof v === 'number' &&
          Number.isFinite(v) &&
          v >= cutoff
      )
      .sort((a, b) => (b[1] as number) - (a[1] as number))
      .slice(0, MAX_SYNC_META_ENTRIES);
    for (const [k, v] of entries) {
      out.tombstones[k] = Math.round(v as number);
    }
  }

  return out;
}

/** Stamps a field update timestamp and clears any matching tombstone (re-creation wins). */
export function touchSyncField(
  meta: SyncMeta | undefined,
  fieldKey: string,
  nowMs = Date.now()
): SyncMeta {
  const base = sanitizeSyncMeta(meta, nowMs);
  const nextFieldUpdatedAt = {...base.fieldUpdatedAt, [fieldKey]: nowMs};
  const nextTombstones = {...base.tombstones};
  if (fieldKey in nextTombstones) {
    delete nextTombstones[fieldKey];
  }
  return sanitizeSyncMeta(
    {fieldUpdatedAt: nextFieldUpdatedAt, tombstones: nextTombstones},
    nowMs
  );
}

/** Records a deletion/unmark tombstone so deletions converge across devices. */
export function recordTombstone(
  meta: SyncMeta | undefined,
  tombstoneKey: string,
  nowMs = Date.now()
): SyncMeta {
  const base = sanitizeSyncMeta(meta, nowMs);
  return sanitizeSyncMeta(
    {
      fieldUpdatedAt: {...base.fieldUpdatedAt},
      tombstones: {...base.tombstones, [tombstoneKey]: nowMs},
    },
    nowMs
  );
}

/** Batch helper for stamping multiple field keys and/or tombstones in a single transition. */
export function patchSyncMeta(
  meta: SyncMeta | undefined,
  ops: {touch?: string[]; tombstone?: string[]},
  nowMs = Date.now()
): SyncMeta {
  const base = sanitizeSyncMeta(meta, nowMs);
  const nextFields = {...base.fieldUpdatedAt};
  const nextTombs = {...base.tombstones};

  for (const key of ops.touch ?? []) {
    nextFields[key] = nowMs;
    if (key in nextTombs) delete nextTombs[key];
  }
  for (const key of ops.tombstone ?? []) {
    nextTombs[key] = nowMs;
  }

  return sanitizeSyncMeta({fieldUpdatedAt: nextFields, tombstones: nextTombs}, nowMs);
}

function mergeTimestampMap(
  a: Record<string, number>,
  b: Record<string, number>
): Record<string, number> {
  const out: Record<string, number> = {...a};
  for (const [k, v] of Object.entries(b)) {
    if (typeof v === 'number' && Number.isFinite(v)) {
      out[k] = Math.max(out[k] ?? 0, v);
    }
  }
  return out;
}

function pickLwwValue<T>(
  localVal: T,
  remoteVal: T,
  fieldKey: string,
  localMeta: SyncMeta,
  remoteMeta: SyncMeta
): T {
  const localTs = localMeta.fieldUpdatedAt[fieldKey] ?? 0;
  const remoteTs = remoteMeta.fieldUpdatedAt[fieldKey] ?? 0;
  if (remoteTs > localTs) return remoteVal;
  return localVal;
}

function mergeStringSetWithTombstones(
  localArr: string[],
  remoteArr: string[],
  prefix: string,
  mergedFields: Record<string, number>,
  mergedTombs: Record<string, number>
): string[] {
  const candidates = new Set<string>([...localArr, ...remoteArr]);
  const kept: string[] = [];
  for (const id of candidates) {
    const key = `${prefix}:${id}`;
    const tombTs = mergedTombs[key] ?? 0;
    const setTs = mergedFields[key] ?? 0;
    // Tombstone wins if strictly newer than (or equal to) the latest set timestamp
    if (tombTs > 0 && tombTs >= setTs) {
      continue;
    }
    kept.push(id);
  }
  return kept;
}

function mergeSrsCard(
  localCard: SrsCardState | undefined,
  remoteCard: SrsCardState | undefined,
  localMeta: SyncMeta,
  remoteMeta: SyncMeta,
  cardId: string
): SrsCardState {
  if (!localCard) return remoteCard!;
  if (!remoteCard) return localCard;

  const localTs = localCard.updatedAt ?? localMeta.fieldUpdatedAt[`srs:${cardId}`] ?? 0;
  const remoteTs = remoteCard.updatedAt ?? remoteMeta.fieldUpdatedAt[`srs:${cardId}`] ?? 0;

  if (localTs > 0 || remoteTs > 0) {
    if (remoteTs > localTs) return remoteCard;
    if (localTs > remoteTs) return localCard;
  }

  // Fallback for legacy cards without updatedAt: compare lastReviewed then reps
  if (remoteCard.lastReviewed > localCard.lastReviewed) return remoteCard;
  if (localCard.lastReviewed > remoteCard.lastReviewed) return localCard;
  return remoteCard.reps > localCard.reps ? remoteCard : localCard;
}

function parseIsoMs(iso: string | undefined): number {
  if (!iso) return 0;
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? ms : 0;
}

/**
 * Conflict-free multi-device state merger using:
 * 1. Per-field Last-Write-Wins (LWW) timestamps for settings, profile, notes, SRS cards, and decks.
 * 2. Tombstones for deleted custom decks, cleared notes, resolved mistakes, and unmarked statuses
 *    so deletions never resurrect across devices (unless explicitly re-created later).
 * 3. Monotonic accumulation for daily activity, XP, streaks, and history logs.
 */
export function mergeAppStatesWithLwwAndTombstones(
  local: AppState,
  remote: AppState,
  nowMs = Date.now()
): AppState {
  const localMeta = sanitizeSyncMeta(local.syncMeta, nowMs);
  const remoteMeta = sanitizeSyncMeta(remote.syncMeta, nowMs);

  const mergedFields = mergeTimestampMap(localMeta.fieldUpdatedAt, remoteMeta.fieldUpdatedAt);
  const mergedTombs = mergeTimestampMap(localMeta.tombstones, remoteMeta.tombstones);

  // 1. Merge SRS cards with per-card LWW
  const mergedSrs: Record<string, SrsCardState> = {};
  const allSrsKeys = new Set([...Object.keys(local.srs), ...Object.keys(remote.srs)]);
  for (const id of allSrsKeys) {
    const tombTs = mergedTombs[`srs:${id}`] ?? 0;
    const winner = mergeSrsCard(local.srs[id], remote.srs[id], localMeta, remoteMeta, id);
    const winnerTs = winner.updatedAt ?? mergedFields[`srs:${id}`] ?? 0;
    if (tombTs > 0 && tombTs >= winnerTs) continue;
    mergedSrs[id] = winner;
  }

  // 2. Merge daily activity by taking max per date
  const mergedActivity: Record<string, DailyActivity> = {...local.activity};
  for (const [date, rAct] of Object.entries(remote.activity)) {
    const lAct = mergedActivity[date];
    if (!lAct) {
      mergedActivity[date] = rAct;
    } else {
      mergedActivity[date] = {
        date,
        reviews: Math.max(lAct.reviews, rAct.reviews),
        newCards: Math.max(lAct.newCards, rAct.newCards),
        xp: Math.max(lAct.xp, rAct.xp),
        quizzes: Math.max(lAct.quizzes, rAct.quizzes),
      };
    }
  }

  // 3. Merge custom decks with tombstone & per-deck LWW awareness
  const localDeckMap = new Map(local.customDecks.map((d) => [d.id, d]));
  const remoteDeckMap = new Map(remote.customDecks.map((d) => [d.id, d]));
  const allDeckIds = new Set([...localDeckMap.keys(), ...remoteDeckMap.keys()]);
  const mergedCustomDecks: CustomDeck[] = [];

  for (const id of allDeckIds) {
    const lDeck = localDeckMap.get(id);
    const rDeck = remoteDeckMap.get(id);
    const key = `deck:${id}`;
    const tombTs = mergedTombs[key] ?? 0;
    const lTs = localMeta.fieldUpdatedAt[key] ?? parseIsoMs(lDeck?.createdAt);
    const rTs = remoteMeta.fieldUpdatedAt[key] ?? parseIsoMs(rDeck?.createdAt);
    const latestCreateOrEdit = Math.max(lTs, rTs);

    if (tombTs > 0 && tombTs >= latestCreateOrEdit) {
      continue;
    }
    if (lDeck && rDeck) {
      if (rTs > lTs) {
        mergedCustomDecks.push(rDeck);
      } else if (lTs > rTs) {
        mergedCustomDecks.push(lDeck);
      } else {
        // Same timestamp: merge cards respecting per-card tombstones
        const cardMap = new Map(lDeck.cards.map((c) => [c.id, c]));
        for (const rc of rDeck.cards) {
          if (!cardMap.has(rc.id)) cardMap.set(rc.id, rc);
        }
        const filteredCards = Array.from(cardMap.values()).filter((c) => {
          const cTomb = mergedTombs[`dcard:${id}:${c.id}`] ?? 0;
          const cTs = mergedFields[`dcard:${id}:${c.id}`] ?? parseIsoMs(c.createdAt);
          return !(cTomb > 0 && cTomb >= cTs);
        });
        mergedCustomDecks.push({...lDeck, cards: filteredCards});
      }
    } else if (lDeck) {
      mergedCustomDecks.push(lDeck);
    } else if (rDeck) {
      mergedCustomDecks.push(rDeck);
    }
  }

  // 4. Merge cardNotes with per-note LWW & deletion tombstones
  const mergedCardNotes: Record<string, string> = {};
  const allNoteKeys = new Set([
    ...Object.keys(local.cardNotes),
    ...Object.keys(remote.cardNotes),
  ]);
  for (const id of allNoteKeys) {
    const key = `note:${id}`;
    const tombTs = mergedTombs[key] ?? 0;
    const lTs = localMeta.fieldUpdatedAt[key] ?? 0;
    const rTs = remoteMeta.fieldUpdatedAt[key] ?? 0;
    const latestTs = Math.max(lTs, rTs);
    if (tombTs > 0 && tombTs >= latestTs) {
      continue;
    }
    const lVal = local.cardNotes[id];
    const rVal = remote.cardNotes[id];
    if (lVal !== undefined && rVal !== undefined) {
      mergedCardNotes[id] = rTs > lTs ? rVal : lVal;
    } else if (lVal !== undefined) {
      mergedCardNotes[id] = lVal;
    } else if (rVal !== undefined) {
      mergedCardNotes[id] = rVal;
    }
  }

  // 5. Merge mistakeBank with per-mistake resolution tombstones
  const clearAllMistakesTs = mergedTombs['mistakes:all'] ?? 0;
  const mistakeMap = new Map<string, MistakeRecord>();
  for (const item of [...local.mistakeBank, ...remote.mistakeBank]) {
    const itemMs = Math.max(parseIsoMs(item.lastWrongAt), mergedFields[`mistake:${item.id}`] ?? 0);
    const itemTomb = Math.max(mergedTombs[`mistake:${item.id}`] ?? 0, clearAllMistakesTs);
    if (itemTomb > 0 && itemTomb >= itemMs) {
      continue;
    }
    const prev = mistakeMap.get(item.id);
    if (!prev) {
      mistakeMap.set(item.id, item);
    } else {
      mistakeMap.set(item.id, {
        ...prev,
        ...(item.lastWrongAt > prev.lastWrongAt ? item : prev),
        wrongCount: Math.max(prev.wrongCount, item.wrongCount),
      });
    }
  }
  const mergedMistakeBank = Array.from(mistakeMap.values())
    .sort((a, b) => b.lastWrongAt.localeCompare(a.lastWrongAt))
    .slice(0, 120);

  // 6. Merge quizzes & mocks by ID
  const quizMap = new Map(local.quizSessions.map((q) => [q.id, q]));
  for (const q of remote.quizSessions) {
    if (!quizMap.has(q.id)) quizMap.set(q.id, q);
  }
  const mergedQuizSessions = Array.from(quizMap.values())
    .sort((a, b) => a.completedAt.localeCompare(b.completedAt))
    .slice(-50);

  const mockMap = new Map(local.mockHistory.map((m) => [m.id, m]));
  for (const m of remote.mockHistory) {
    if (!mockMap.has(m.id)) mockMap.set(m.id, m);
  }
  const mergedMockHistory = Array.from(mockMap.values())
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-50);

  const accMap = new Map<string, CategoryAccuracyEntry>();
  for (const e of [...local.accuracyHistory, ...remote.accuracyHistory]) {
    const key = `${e.date}|${e.category}`;
    const prev = accMap.get(key);
    if (!prev || e.total > prev.total) accMap.set(key, e);
  }

  // 7. Pick newest diagnostic
  let mergedDiagnostic = local.lastDiagnostic;
  if (
    remote.lastDiagnostic &&
    (!local.lastDiagnostic || remote.lastDiagnostic.date > local.lastDiagnostic.date)
  ) {
    mergedDiagnostic = remote.lastDiagnostic;
  }

  // 8. Merge status sets with tombstones (so unmarking mastered/hard/learned converges!)
  const masteredKanji = mergeStringSetWithTombstones(
    local.masteredKanji,
    remote.masteredKanji,
    'mk',
    mergedFields,
    mergedTombs
  );
  const hardKanji = mergeStringSetWithTombstones(
    local.hardKanji,
    remote.hardKanji,
    'hk',
    mergedFields,
    mergedTombs
  );
  const masteredKotoba = mergeStringSetWithTombstones(
    local.masteredKotoba,
    remote.masteredKotoba,
    'mw',
    mergedFields,
    mergedTombs
  );
  const hardKotoba = mergeStringSetWithTombstones(
    local.hardKotoba,
    remote.hardKotoba,
    'hw',
    mergedFields,
    mergedTombs
  );
  const learnedBunpou = mergeStringSetWithTombstones(
    local.learnedBunpou,
    remote.learnedBunpou,
    'bp',
    mergedFields,
    mergedTombs
  );
  const completedDokkai = Array.from(
    new Set([...local.completedDokkai, ...remote.completedDokkai])
  );
  const completedListening = Array.from(
    new Set([...local.completedListening, ...remote.completedListening])
  );

  // 9. Per-field LWW for scalar/settings objects
  const examGoal = pickLwwValue(local.examGoal, remote.examGoal, 'examGoal', localMeta, remoteMeta);
  const reminder = pickLwwValue(local.reminder, remote.reminder, 'reminder', localMeta, remoteMeta);
  const furigana = pickLwwValue(local.furigana, remote.furigana, 'furigana', localMeta, remoteMeta);
  const profile =
    (remoteMeta.fieldUpdatedAt['profile'] ?? 0) > (localMeta.fieldUpdatedAt['profile'] ?? 0)
      ? remote.profile
      : (localMeta.fieldUpdatedAt['profile'] ?? 0) > (remoteMeta.fieldUpdatedAt['profile'] ?? 0)
        ? local.profile
        : local.profile.displayName !== 'Pembelajar N2'
          ? local.profile
          : remote.profile;

  const lastStudyDate =
    local.lastStudyDate >= remote.lastStudyDate ? local.lastStudyDate : remote.lastStudyDate;

  return {
    version: 2,
    xp: Math.max(local.xp, remote.xp),
    streak:
      local.lastStudyDate === remote.lastStudyDate
        ? Math.max(local.streak, remote.streak)
        : local.lastStudyDate > remote.lastStudyDate
          ? local.streak
          : remote.streak,
    bestStreak: Math.max(local.bestStreak, remote.bestStreak),
    lastStudyDate,
    lastFreezeUsedWeek:
      local.lastFreezeUsedWeek >= remote.lastFreezeUsedWeek
        ? local.lastFreezeUsedWeek
        : remote.lastFreezeUsedWeek,
    freezeCountUsed: Math.max(local.freezeCountUsed, remote.freezeCountUsed),
    srs: mergedSrs,
    masteredKanji,
    hardKanji,
    masteredKotoba,
    hardKotoba,
    learnedBunpou,
    completedDokkai,
    completedListening,
    activity: mergedActivity,
    accuracyHistory: Array.from(accMap.values()).slice(-300),
    quizSessions: mergedQuizSessions,
    mockHistory: mergedMockHistory,
    lastDiagnostic: mergedDiagnostic,
    customDecks: mergedCustomDecks.slice(0, 50),
    cardNotes: mergedCardNotes,
    mistakeBank: mergedMistakeBank,
    examGoal,
    reminder,
    furigana,
    profile,
    records: {
      bestDailyReviews: Math.max(local.records.bestDailyReviews, remote.records.bestDailyReviews),
      bestMockScore: Math.max(local.records.bestMockScore, remote.records.bestMockScore),
      bestQuizAccuracy: Math.max(local.records.bestQuizAccuracy, remote.records.bestQuizAccuracy),
      totalSessions: Math.max(local.records.totalSessions, remote.records.totalSessions),
    },
    syncMeta: sanitizeSyncMeta(
      {
        fieldUpdatedAt: mergedFields,
        tombstones: mergedTombs,
      },
      nowMs
    ),
  };
}

export function resolveEffectiveProfile(
  profile: AppState['profile'],
  authDisplayName?: string | null
): AppState['profile'] {
  if (profile.displayName === 'Pembelajar N2' && authDisplayName) {
    return {...profile, displayName: authDisplayName.slice(0, 60)};
  }
  return profile;
}

/**
 * Reconciles a newly pulled cloud document against the LATEST local state (read AFTER
 * network awaits finish) so local study actions performed during auth/network bootstrap
 * are never overwritten by a stale pre-await snapshot.
 */
export function reconcilePulledCloudState(
  latestLocal: AppState,
  pulled: {exists: boolean; state: AppState | null},
  authDisplayName?: string | null,
  nowMs = Date.now()
): AppState {
  const effectiveProfile = resolveEffectiveProfile(latestLocal.profile, authDisplayName);
  const localWithProfile: AppState =
    effectiveProfile === latestLocal.profile
      ? latestLocal
      : {...latestLocal, profile: effectiveProfile};

  if (pulled.exists && pulled.state) {
    return mergeAppStatesWithLwwAndTombstones(localWithProfile, pulled.state, nowMs);
  }
  return localWithProfile;
}

export interface CloudSyncPushOutcome {
  byteSize: number;
  truncatedFields: string[];
  nearLimit: boolean;
}

/**
 * Coordinates pull -> fresh-local merge -> apply -> push (plus follow-up push if
 * another local edit happened while push was in flight).
 */
export async function executeCloudBootstrapSync(params: {
  getLatestLocal: () => AppState;
  authDisplayName?: string | null;
  pull: () => Promise<{exists: boolean; state: AppState | null}>;
  applyMerged: (merged: AppState) => void;
  push: (state: AppState, docExists: boolean) => Promise<CloudSyncPushOutcome>;
  isCancelled?: () => boolean;
  nowMs?: () => number;
}): Promise<{
  cancelled: boolean;
  pushedState: AppState | null;
  pushResult: CloudSyncPushOutcome | null;
  docExists: boolean;
}> {
  const now = params.nowMs ?? Date.now;
  const pulled = await params.pull();
  if (params.isCancelled?.()) {
    return {cancelled: true, pushedState: null, pushResult: null, docExists: pulled.exists};
  }

  // Re-read latest local state AFTER pull completes so concurrent edits survive
  const merged = reconcilePulledCloudState(
    params.getLatestLocal(),
    pulled,
    params.authDisplayName,
    now()
  );
  const mergedSig = JSON.stringify(merged);
  params.applyMerged(merged);

  let finalPushRes = await params.push(merged, pulled.exists);
  if (params.isCancelled?.()) {
    return {cancelled: true, pushedState: merged, pushResult: finalPushRes, docExists: true};
  }

  // If the user edited local state again while push was in flight, merge & push the delta
  let finalPushed = merged;
  const postPushLocal = params.getLatestLocal();
  if (JSON.stringify(postPushLocal) !== mergedSig) {
    const converged = mergeAppStatesWithLwwAndTombstones(postPushLocal, merged, now());
    if (JSON.stringify(converged) !== mergedSig) {
      params.applyMerged(converged);
      finalPushRes = await params.push(converged, true);
      finalPushed = converged;
    }
  }

  return {
    cancelled: Boolean(params.isCancelled?.()),
    pushedState: finalPushed,
    pushResult: finalPushRes,
    docExists: true,
  };
}
