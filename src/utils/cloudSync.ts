import type {User} from 'firebase/auth';
import type {Unsubscribe} from 'firebase/firestore';
import {getFirebaseServices, handleFirestoreError, OperationType} from '../firebase';
import type {AppState, DiagnosticResult, UserProfile} from '../types';
import {sanitizeCardNotes, sanitizeMistakeBank} from './mistakes';
import {mergeAppStates, validateAndNormalizeState} from './storage';
import {sanitizeSyncMeta} from './syncMerge';

export const ALLOWED_PROGRESS_KEYS = new Set<string>([
  'ownerId',
  'version',
  'xp',
  'streak',
  'bestStreak',
  'lastStudyDate',
  'lastFreezeUsedWeek',
  'freezeCountUsed',
  'srs',
  'masteredKanji',
  'hardKanji',
  'masteredKotoba',
  'hardKotoba',
  'learnedBunpou',
  'completedDokkai',
  'completedListening',
  'activity',
  'accuracyHistory',
  'quizSessions',
  'mockHistory',
  'lastDiagnostic',
  'customDecks',
  'cardNotes',
  'mistakeBank',
  'examGoal',
  'reminder',
  'furigana',
  'profile',
  'records',
  'syncMeta',
  'createdAt',
  'updatedAt',
]);

export const REQUIRED_PROGRESS_KEYS = [
  'ownerId',
  'version',
  'xp',
  'streak',
  'bestStreak',
  'lastStudyDate',
  'lastFreezeUsedWeek',
  'freezeCountUsed',
  'srs',
  'masteredKanji',
  'hardKanji',
  'masteredKotoba',
  'hardKotoba',
  'learnedBunpou',
  'completedDokkai',
  'completedListening',
  'activity',
  'accuracyHistory',
  'quizSessions',
  'mockHistory',
  'customDecks',
  'examGoal',
  'reminder',
  'furigana',
  'profile',
  'records',
  'createdAt',
  'updatedAt',
] as const;

export function isFirestoreTimestampLike(val: unknown): boolean {
  if (!val || typeof val !== 'object') return false;
  const obj = val as Record<string, unknown>;
  return typeof obj.toMillis === 'function' && typeof obj.toDate === 'function';
}

export function omitPayloadKeys<T extends Record<string, unknown>>(
  obj: T,
  keysToOmit: readonly string[]
): Record<string, unknown> {
  if (keysToOmit.length === 0) return {...obj};
  const omitSet = new Set(keysToOmit);
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (!omitSet.has(k)) {
      out[k] = v;
    }
  }
  return out;
}

function canonicalizeForDiff(val: unknown): unknown {
  if (val === null || typeof val !== 'object') return val;
  if (Array.isArray(val)) return val.map(canonicalizeForDiff);
  const obj = val as Record<string, unknown>;
  const sorted: Record<string, unknown> = {};
  for (const key of Object.keys(obj).sort()) {
    const v = obj[key];
    if (v !== undefined) {
      sorted[key] = canonicalizeForDiff(v);
    }
  }
  return sorted;
}

/**
 * Computes the minimal subset of mutable top-level fields that actually differ
 * from the last known Firestore server document. Keeps `updateDoc` payloads and
 * `incoming().diff(existing())` security-rule evaluations lean and under limits.
 */
export function diffMutableProgressFields(
  serverData: Record<string, unknown> | null | undefined,
  mutableFields: Record<string, unknown>
): Record<string, unknown> {
  if (!serverData) return {...mutableFields};
  const changed: Record<string, unknown> = {};
  for (const [key, nextVal] of Object.entries(mutableFields)) {
    if (!(key in serverData)) {
      changed[key] = nextVal;
      continue;
    }
    const prevJson = JSON.stringify(canonicalizeForDiff(serverData[key]));
    const nextJson = JSON.stringify(canonicalizeForDiff(nextVal));
    if (prevJson !== nextJson) {
      changed[key] = nextVal;
    }
  }
  return changed;
}

export function describeFieldShape(val: unknown): string {
  if (val === null) return 'null';
  if (Array.isArray(val)) {
    const first = val.length > 0 ? typeof val[0] : 'empty';
    const last = val.length > 0 ? typeof val[val.length - 1] : 'empty';
    return `list:${val.length}:${first}/${last}`;
  }
  if (typeof val === 'object') {
    return `map:${Object.keys(val as Record<string, unknown>).length}`;
  }
  if (typeof val === 'string') return `str:${val.length}`;
  if (typeof val === 'number') return Number.isInteger(val) ? 'int' : 'flt';
  return typeof val;
}

/**
 * Inspects an existing server progress document for schema incompatibilities
 * (extra legacy keys outside firestore.rules `hasOnly`, missing/invalid `ownerId`,
 * `version`, or non-Timestamp `createdAt`) that would permanently block `updateDoc`.
 */
export function detectLegacyCloudDocIssue(
  existingData: Record<string, unknown>,
  uid: string
): string | null {
  const extraKeys = Object.keys(existingData).filter((k) => !ALLOWED_PROGRESS_KEYS.has(k));
  if (extraKeys.length > 0) {
    return `legacy-extra-keys(${extraKeys.slice(0, 6).join(',')})`;
  }
  if (existingData.ownerId !== uid) {
    return 'legacy-ownerId';
  }
  if (existingData.version !== 2) {
    return `legacy-version(${String(existingData.version)})`;
  }
  if (!isFirestoreTimestampLike(existingData.createdAt)) {
    return 'legacy-createdAt';
  }
  return null;
}

function checkStringListRule(val: unknown, maxItems: number): boolean {
  if (!Array.isArray(val) || val.length > maxItems) return false;
  if (val.length === 0) return true;
  return val.every((el) => typeof el === 'string' && el.length >= 1 && el.length <= 128);
}

function checkMapListRule(val: unknown, maxItems: number): boolean {
  if (!Array.isArray(val) || val.length > maxItems) return false;
  if (val.length === 0) return true;
  return isPlainRecord(val[0]) && isPlainRecord(val[val.length - 1]);
}

/**
 * Evaluates an existing server doc + outgoing update payload against every clause
 * of firestore.rules `isValidUserProgress` to produce a compact non-PII diagnostic code.
 */
export function diagnoseProgressRuleFailure(
  existingData: Record<string, unknown>,
  payload: ReturnType<typeof buildMutableProgressPayload>,
  uid: string
): string {
  const issues: string[] = [];
  const legacy = detectLegacyCloudDocIssue(existingData, uid);
  if (legacy) issues.push(legacy);

  const payloadKeys = Object.keys(payload);
  const badPayloadKeys = payloadKeys.filter((k) => !ALLOWED_PROGRESS_KEYS.has(k));
  if (badPayloadKeys.length > 0) issues.push(`bad-payload-keys(${badPayloadKeys.join(',')})`);

  const mergedKeys = new Set([...Object.keys(existingData), ...payloadKeys, 'updatedAt']);
  const missingReq = REQUIRED_PROGRESS_KEYS.filter((k) => !mergedKeys.has(k));
  if (missingReq.length > 0) issues.push(`missing-req(${missingReq.slice(0, 6).join(',')})`);

  if (!Number.isInteger(payload.xp) || payload.xp < 0 || payload.xp > 10_000_000) {
    issues.push('xp');
  }
  if (!Number.isInteger(payload.streak) || payload.streak < 0 || payload.streak > 10_000) {
    issues.push('streak');
  }
  if (!Number.isInteger(payload.bestStreak) || payload.bestStreak < 0 || payload.bestStreak > 10_000) {
    issues.push('bestStreak');
  }
  if (typeof payload.lastStudyDate !== 'string' || payload.lastStudyDate.length > 20) {
    issues.push('lastStudyDate');
  }
  if (typeof payload.lastFreezeUsedWeek !== 'string' || payload.lastFreezeUsedWeek.length > 20) {
    issues.push('lastFreezeUsedWeek');
  }
  if (
    !Number.isInteger(payload.freezeCountUsed) ||
    payload.freezeCountUsed < 0 ||
    payload.freezeCountUsed > 5000
  ) {
    issues.push('freezeCountUsed');
  }
  if (!isPlainRecord(payload.srs) || Object.keys(payload.srs).length > 3000) issues.push('srs');
  if (!checkStringListRule(payload.masteredKanji, 2000)) issues.push('masteredKanji');
  if (!checkStringListRule(payload.hardKanji, 2000)) issues.push('hardKanji');
  if (!checkStringListRule(payload.masteredKotoba, 2000)) issues.push('masteredKotoba');
  if (!checkStringListRule(payload.hardKotoba, 2000)) issues.push('hardKotoba');
  if (!checkStringListRule(payload.learnedBunpou, 500)) issues.push('learnedBunpou');
  if (!checkStringListRule(payload.completedDokkai, 200)) issues.push('completedDokkai');
  if (!checkStringListRule(payload.completedListening, 200)) issues.push('completedListening');
  if (!isPlainRecord(payload.activity) || Object.keys(payload.activity).length > 1000) {
    issues.push('activity');
  }
  if (!checkMapListRule(payload.accuracyHistory, 300)) issues.push('accuracyHistory');
  if (!checkMapListRule(payload.quizSessions, 50)) issues.push('quizSessions');
  if (!checkMapListRule(payload.mockHistory, 50)) issues.push('mockHistory');
  if (
    payload.lastDiagnostic !== null &&
    (!isPlainRecord(payload.lastDiagnostic) || Object.keys(payload.lastDiagnostic).length > 10)
  ) {
    issues.push('lastDiagnostic');
  }
  if (!checkMapListRule(payload.customDecks, 50)) issues.push('customDecks');
  if (!isPlainRecord(payload.cardNotes) || Object.keys(payload.cardNotes).length > 1500) {
    issues.push('cardNotes');
  }
  if (!checkMapListRule(payload.mistakeBank, 150)) issues.push('mistakeBank');
  if (!isPlainRecord(payload.examGoal) || Object.keys(payload.examGoal).length > 10) {
    issues.push('examGoal');
  }
  if (!isPlainRecord(payload.reminder) || Object.keys(payload.reminder).length > 10) {
    issues.push('reminder');
  }
  if (!isPlainRecord(payload.furigana) || Object.keys(payload.furigana).length > 10) {
    issues.push('furigana');
  }
  if (
    !isPlainRecord(payload.profile) ||
    Object.keys(payload.profile).length > 10 ||
    typeof payload.profile.displayName !== 'string' ||
    payload.profile.displayName.length < 1 ||
    payload.profile.displayName.length > 60
  ) {
    issues.push('profile.displayName');
  }
  if (!isPlainRecord(payload.profile) || !HEX_COLOR_RE.test(payload.profile.avatarColor)) {
    issues.push('profile.avatarColor');
  }
  if (!isPlainRecord(payload.records) || Object.keys(payload.records).length > 10) {
    issues.push('records');
  }
  if (
    !isPlainRecord(payload.syncMeta) ||
    Object.keys(payload.syncMeta).length !== 2 ||
    !isPlainRecord(payload.syncMeta.fieldUpdatedAt) ||
    !isPlainRecord(payload.syncMeta.tombstones) ||
    Object.keys(payload.syncMeta.fieldUpdatedAt).length > 1000 ||
    Object.keys(payload.syncMeta.tombstones).length > 1000
  ) {
    issues.push('syncMeta');
  }

  return issues.length > 0 ? issues.join(';') : 'schema-ok-check-rules';
}

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;
const RESERVED_FIRESTORE_KEY_RE = /^__.*__$/;

function clampInt(val: number, min: number, max: number): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return min;
  return Math.max(min, Math.min(max, Math.round(val)));
}

function finiteOr(val: unknown, fallback: number): number {
  return typeof val === 'number' && Number.isFinite(val) ? val : fallback;
}

function isPlainRecord(val: unknown): val is Record<string, unknown> {
  return val !== null && typeof val === 'object' && !Array.isArray(val);
}

function isSafeFirestoreKey(key: string): boolean {
  return key.length > 0 && key.length <= 128 && !RESERVED_FIRESTORE_KEY_RE.test(key);
}

function sanitizeFirestoreValue<T>(value: T): T {
  if (typeof value === 'number') {
    return (Number.isFinite(value) ? value : 0) as unknown as T;
  }
  if (value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) {
    const out: unknown[] = [];
    for (const item of value) {
      if (item !== undefined) {
        out.push(sanitizeFirestoreValue(item));
      }
    }
    return out as unknown as T;
  }
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (v !== undefined && isSafeFirestoreKey(k)) {
      out[k] = sanitizeFirestoreValue(v);
    }
  }
  return out as T;
}

function sanitizeProfileFields(
  user: User,
  profile: UserProfile
): {displayName: string; avatarColor: string; email?: string} {
  const rawName = (profile.displayName || user.displayName || 'Pembelajar N2').trim();
  const displayName = (rawName || 'Pembelajar N2').slice(0, 60);
  const avatarColor = HEX_COLOR_RE.test(profile.avatarColor) ? profile.avatarColor : '#0284c7';
  const email = user.email ? user.email.trim().slice(0, 120) : undefined;
  return {
    displayName,
    avatarColor,
    ...(email && email.length >= 3 ? {email} : {}),
  };
}

export const CLOUD_PAYLOAD_WARN_BYTES = 800_000;
export const CLOUD_PAYLOAD_SAFE_MAX_BYTES = 960_000;
export const CLOUD_PAYLOAD_MAX_BYTES = 1_048_576;

function sanitizeBoundedStringList(arr: unknown, maxItems: number): string[] {
  if (!Array.isArray(arr)) return [];
  const out: string[] = [];
  for (const item of arr) {
    if (typeof item !== 'string') continue;
    const trimmed = item.trim();
    if (!trimmed) continue;
    out.push(trimmed.slice(0, 128));
    if (out.length >= maxItems) break;
  }
  return out;
}

function sanitizeMapList<T>(arr: unknown, maxItems: number, takeFromEnd: boolean): T[] {
  if (!Array.isArray(arr)) return [];
  const filtered = arr.filter(isPlainRecord);
  const sliced = takeFromEnd ? filtered.slice(-maxItems) : filtered.slice(0, maxItems);
  return sliced.map((entry) => sanitizeFirestoreValue(entry)) as unknown as T[];
}

function sanitizeDiagnostic(raw: DiagnosticResult | null | undefined): DiagnosticResult | null {
  if (!isPlainRecord(raw)) return null;
  const byCatRaw: Record<string, unknown> = isPlainRecord(raw.byCategory) ? raw.byCategory : {};
  const cats = ['n3k', 'n3v', 'n3g', 'n2k', 'n2v', 'n2g'] as const;
  const byCategory = {} as DiagnosticResult['byCategory'];
  for (const cat of cats) {
    const entry = isPlainRecord(byCatRaw[cat]) ? byCatRaw[cat] : {};
    byCategory[cat] = {
      correct: clampInt(finiteOr(entry.correct, 0), 0, 1000),
      total: clampInt(finiteOr(entry.total, 0), 0, 1000),
    };
  }
  return {
    date: typeof raw.date === 'string' ? raw.date.slice(0, 40) : '',
    totalCorrect: clampInt(finiteOr(raw.totalCorrect, 0), 0, 1000),
    totalQuestions: clampInt(finiteOr(raw.totalQuestions, 0), 0, 1000),
    byCategory,
    weakTags: sanitizeBoundedStringList(raw.weakTags, 30),
  };
}

/**
 * Enforces every schema & volumetric bound declared in firebase-blueprint.json
 * and firestore.rules before any outgoing write.
 */
export function buildMutableProgressPayload(state: AppState) {
  const srsEntries = Object.entries(state.srs || {})
    .filter(([k, v]) => isSafeFirestoreKey(k) && isPlainRecord(v))
    .slice(0, 3000)
    .map(([k, v]) => [k, sanitizeFirestoreValue(v)] as const);

  const activityEntries = Object.entries(state.activity || {})
    .filter(([k, v]) => isSafeFirestoreKey(k) && isPlainRecord(v))
    .slice(-1000)
    .map(([k, v]) => [
      k,
      {
        date: typeof v.date === 'string' ? v.date.slice(0, 20) : k.slice(0, 20),
        reviews: clampInt(finiteOr(v.reviews, 0), 0, 100_000),
        newCards: clampInt(finiteOr(v.newCards, 0), 0, 100_000),
        xp: clampInt(finiteOr(v.xp, 0), 0, 1_000_000),
        quizzes: clampInt(finiteOr(v.quizzes, 0), 0, 100_000),
      },
    ] as const);

  const safeDisplayName =
    (state.profile?.displayName || 'Pembelajar N2').trim().slice(0, 60) || 'Pembelajar N2';
  const safeAvatarColor = HEX_COLOR_RE.test(state.profile?.avatarColor || '')
    ? state.profile.avatarColor
    : '#0284c7';

  const safeExamGoal = {
    targetLevel: state.examGoal?.targetLevel === 'N3' ? 'N3' : 'N2',
    examDate: String(state.examGoal?.examDate || '').slice(0, 20),
    dailyCardGoal: clampInt(finiteOr(state.examGoal?.dailyCardGoal, 25), 5, 300),
    newCardsPerDay: clampInt(finiteOr(state.examGoal?.newCardsPerDay, 15), 1, 100),
    weeklyDaysGoal: clampInt(finiteOr(state.examGoal?.weeklyDaysGoal, 5), 1, 7),
    weeklyXpGoal: clampInt(finiteOr(state.examGoal?.weeklyXpGoal, 500), 50, 50_000),
  };

  const safeReminder = {
    enabled: Boolean(state.reminder?.enabled),
    time:
      typeof state.reminder?.time === 'string' && /^\d{2}:\d{2}$/.test(state.reminder.time)
        ? state.reminder.time
        : '20:00',
    ...(typeof state.reminder?.lastNotifiedDate === 'string' && state.reminder.lastNotifiedDate
      ? {lastNotifiedDate: state.reminder.lastNotifiedDate.slice(0, 20)}
      : {}),
  };

  const safeFurigana = {
    flashcards: state.furigana?.flashcards !== undefined ? Boolean(state.furigana.flashcards) : true,
    examples: state.furigana?.examples !== undefined ? Boolean(state.furigana.examples) : true,
    dokkai: state.furigana?.dokkai !== undefined ? Boolean(state.furigana.dokkai) : true,
    quiz: state.furigana?.quiz !== undefined ? Boolean(state.furigana.quiz) : true,
  };

  const safeRecords = {
    bestDailyReviews: clampInt(finiteOr(state.records?.bestDailyReviews, 0), 0, 1_000_000),
    bestMockScore: clampInt(finiteOr(state.records?.bestMockScore, 0), 0, 180),
    bestQuizAccuracy: clampInt(finiteOr(state.records?.bestQuizAccuracy, 0), 0, 100),
    totalSessions: clampInt(finiteOr(state.records?.totalSessions, 0), 0, 1_000_000),
  };

  return sanitizeFirestoreValue({
    xp: clampInt(state.xp, 0, 10_000_000),
    streak: clampInt(state.streak, 0, 10_000),
    bestStreak: clampInt(state.bestStreak, 0, 10_000),
    lastStudyDate: String(state.lastStudyDate || '').slice(0, 20),
    lastFreezeUsedWeek: String(state.lastFreezeUsedWeek || '').slice(0, 20),
    freezeCountUsed: clampInt(state.freezeCountUsed, 0, 5000),
    srs: Object.fromEntries(srsEntries),
    masteredKanji: sanitizeBoundedStringList(state.masteredKanji, 2000),
    hardKanji: sanitizeBoundedStringList(state.hardKanji, 2000),
    masteredKotoba: sanitizeBoundedStringList(state.masteredKotoba, 2000),
    hardKotoba: sanitizeBoundedStringList(state.hardKotoba, 2000),
    learnedBunpou: sanitizeBoundedStringList(state.learnedBunpou, 500),
    completedDokkai: sanitizeBoundedStringList(state.completedDokkai, 200),
    completedListening: sanitizeBoundedStringList(state.completedListening, 200),
    activity: Object.fromEntries(activityEntries),
    accuracyHistory: sanitizeMapList<AppState['accuracyHistory'][number]>(
      state.accuracyHistory,
      300,
      true
    ),
    quizSessions: sanitizeMapList<AppState['quizSessions'][number]>(state.quizSessions, 50, true),
    mockHistory: sanitizeMapList<AppState['mockHistory'][number]>(state.mockHistory, 50, true),
    lastDiagnostic: sanitizeDiagnostic(state.lastDiagnostic),
    customDecks: sanitizeMapList<AppState['customDecks'][number]>(state.customDecks, 50, false),
    cardNotes: sanitizeCardNotes(state.cardNotes),
    mistakeBank: sanitizeMistakeBank(state.mistakeBank),
    examGoal: safeExamGoal,
    reminder: safeReminder,
    furigana: safeFurigana,
    profile: {
      displayName: safeDisplayName,
      avatarColor: safeAvatarColor,
    },
    records: safeRecords,
    syncMeta: sanitizeSyncMeta(state.syncMeta),
  });
}

export interface ProgressPayloadInspection {
  payload: ReturnType<typeof buildMutableProgressPayload>;
  byteSize: number;
  truncatedFields: string[];
  nearLimit: boolean;
  exceedsLimit: boolean;
}

const TRUNCATED_FIELD_LABELS: Record<string, string> = {
  srs: 'kartu SRS (maks. 3.000)',
  customDecks: 'deck kustom (maks. 50)',
  cardNotes: 'catatan kartu (maks. 1.500)',
  quizSessions: 'riwayat kuis (maks. 50)',
  mockHistory: 'riwayat ujian (maks. 50)',
  accuracyHistory: 'riwayat akurasi (maks. 300)',
  mistakeBank: 'bank salah (maks. 150)',
  activity: 'aktivitas harian (maks. 1.000)',
  masteredKanji: 'kanji dikuasai (maks. 2.000)',
  hardKanji: 'kanji sulit (maks. 2.000)',
  masteredKotoba: 'kotoba dikuasai (maks. 2.000)',
  hardKotoba: 'kotoba sulit (maks. 2.000)',
  learnedBunpou: 'bunpou dipelajari (maks. 500)',
  completedDokkai: 'dokkai selesai (maks. 200)',
  completedListening: 'listening selesai (maks. 200)',
};

export function buildCloudTruncationWarning(res: {
  byteSize: number;
  truncatedFields: string[];
  nearLimit: boolean;
}): string | null {
  if (!res.nearLimit && res.truncatedFields.length === 0) return null;
  const kb = Math.round(res.byteSize / 1024);
  const maxKb = Math.round(CLOUD_PAYLOAD_MAX_BYTES / 1024);
  const parts: string[] = [];
  if (res.nearLimit) {
    parts.push(`ukuran data cloud mendekati batas ${maxKb} KB (${kb} KB)`);
  }
  if (res.truncatedFields.length > 0) {
    const labeled = res.truncatedFields.map((f) => TRUNCATED_FIELD_LABELS[f] || f);
    parts.push(`sebagian data dipotong agar sesuai batas cloud: ${labeled.join(', ')}`);
  }
  return `Peringatan Sync Cloud: ${parts.join(' · ')}. Segera ekspor Backup JSON lokal agar data lengkap tetap aman.`;
}

function measurePayloadBytes(payload: unknown): number {
  return new TextEncoder().encode(JSON.stringify(payload)).length;
}

/**
 * Inspects the outgoing Firestore progress snapshot for byte-size headroom (CLOUD_PAYLOAD_MAX_BYTES)
 * and whether any local collections exceeded volumetric caps.
 * If the serialized payload exceeds CLOUD_PAYLOAD_SAFE_MAX_BYTES, safely trims oldest
 * verbose quizSessions logs so the Firestore write does not fail with a 1 MiB error.
 */
export function inspectProgressPayload(state: AppState): ProgressPayloadInspection {
  const payload = buildMutableProgressPayload(state);
  const truncatedFields: string[] = [];

  if (Object.keys(state.srs || {}).length > 3000) truncatedFields.push('srs');
  if (Object.keys(state.activity || {}).length > 1000) truncatedFields.push('activity');
  if ((state.masteredKanji || []).length > 2000) truncatedFields.push('masteredKanji');
  if ((state.hardKanji || []).length > 2000) truncatedFields.push('hardKanji');
  if ((state.masteredKotoba || []).length > 2000) truncatedFields.push('masteredKotoba');
  if ((state.hardKotoba || []).length > 2000) truncatedFields.push('hardKotoba');
  if ((state.learnedBunpou || []).length > 500) truncatedFields.push('learnedBunpou');
  if ((state.completedDokkai || []).length > 200) truncatedFields.push('completedDokkai');
  if ((state.completedListening || []).length > 200) truncatedFields.push('completedListening');
  if ((state.accuracyHistory || []).length > 300) truncatedFields.push('accuracyHistory');
  if ((state.quizSessions || []).length > 50) truncatedFields.push('quizSessions');
  if ((state.mockHistory || []).length > 50) truncatedFields.push('mockHistory');
  if ((state.customDecks || []).length > 50) truncatedFields.push('customDecks');
  if (Object.keys(state.cardNotes || {}).length > 1500) truncatedFields.push('cardNotes');
  if ((state.mistakeBank || []).length > 150) truncatedFields.push('mistakeBank');

  let byteSize = measurePayloadBytes(payload);
  if (byteSize > CLOUD_PAYLOAD_SAFE_MAX_BYTES && payload.quizSessions.length > 5) {
    while (byteSize > CLOUD_PAYLOAD_SAFE_MAX_BYTES && payload.quizSessions.length > 5) {
      payload.quizSessions = payload.quizSessions.slice(Math.ceil(payload.quizSessions.length / 2));
      byteSize = measurePayloadBytes(payload);
    }
    if (!truncatedFields.includes('quizSessions')) {
      truncatedFields.push('quizSessions');
    }
  }

  return {
    payload,
    byteSize,
    truncatedFields,
    nearLimit: byteSize >= CLOUD_PAYLOAD_WARN_BYTES,
    exceedsLimit: byteSize > CLOUD_PAYLOAD_MAX_BYTES,
  };
}

function getFirestoreErrorCode(error: unknown): string {
  if (error && typeof error === 'object' && 'code' in error && typeof error.code === 'string') {
    return error.code.toLowerCase();
  }
  if (error instanceof Error) {
    const msg = error.message.toLowerCase();
    if (msg.includes('not-found') || msg.includes('no document to update')) return 'not-found';
    if (msg.includes('permission-denied') || msg.includes('missing or insufficient permissions')) {
      return 'permission-denied';
    }
    if (msg.includes('already-exists')) return 'already-exists';
    if (msg.includes('unavailable') || msg.includes('offline')) return 'unavailable';
    if (msg.includes('resource-exhausted') || msg.includes('quota')) return 'resource-exhausted';
    if (msg.includes('invalid-argument')) return 'invalid-argument';
    if (msg.includes('unauthenticated')) return 'unauthenticated';
  }
  return '';
}

export interface FormattedSyncError {
  summary: string;
  hint: string;
  diagnostic?: string;
}

/**
 * Parses a raw syncError string (usually JSON from handleFirestoreError) into
 * actionable Indonesian user copy plus a compact diagnostic badge for troubleshooting.
 */
export function formatSyncError(rawError: string | null): FormattedSyncError | null {
  if (!rawError) return null;

  let rawMessage = rawError;
  let op = '';
  let path = '';

  try {
    const parsed = JSON.parse(rawError) as {
      error?: string;
      operationType?: string;
      path?: string | null;
    };
    if (parsed && typeof parsed === 'object' && typeof parsed.error === 'string') {
      rawMessage = parsed.error;
      op = typeof parsed.operationType === 'string' ? parsed.operationType : '';
      path = typeof parsed.path === 'string' ? parsed.path : '';
    }
  } catch {
    // Plain string error
  }

  const lower = rawMessage.toLowerCase();
  const shortPath = path
    ? path.replace(/^users\/[^/]+/, 'users/{uid}')
    : '';
  const diagParts = [op, shortPath].filter(Boolean);

  if (lower.includes('quota') || lower.includes('resource-exhausted')) {
    return {
      summary: 'Kuota harian Firestore sementara penuh.',
      hint: 'Progres lokal tetap aman. Kuota free-tier akan reset otomatis keesokan hari (tengah malam Pacific).',
      diagnostic: diagParts.length > 0 ? `quota · ${diagParts.join(' ')}` : 'resource-exhausted',
    };
  }

  if (
    lower.includes('offline') ||
    lower.includes('unavailable') ||
    lower.includes('network') ||
    lower.includes('failed to get document') ||
    lower.includes('could not reach cloud firestore')
  ) {
    return {
      summary: 'Tidak dapat menjangkau server Cloud Firestore.',
      hint: 'Periksa koneksi internet. Jika memakai Brave Browser, coba nonaktifkan Brave Shields khusus situs ini lalu tekan Sync Sekarang.',
      diagnostic: diagParts.length > 0 ? `network/offline · ${diagParts.join(' ')}` : 'unavailable',
    };
  }

  if (lower.includes('unauthenticated') || lower.includes('auth/')) {
    return {
      summary: 'Sesi login Google belum tersambung penuh ke Firestore.',
      hint: 'Tekan Sync Sekarang. Jika masih gagal, keluar lalu login ulang dengan Google.',
      diagnostic: diagParts.length > 0 ? `unauthenticated · ${diagParts.join(' ')}` : 'unauthenticated',
    };
  }

  if (
    lower.includes('payload-exceeds-limit') ||
    lower.includes('exceeds maximum size') ||
    lower.includes('invalid-argument')
  ) {
    const isPayloadLimit = lower.includes('payload-exceeds-limit');
    return {
      summary: isPayloadLimit
        ? 'Ukuran data progres melampaui batas maksimum Cloud Firestore (1 MB).'
        : 'Format atau ukuran data lokal ditolak oleh Cloud Firestore.',
      hint: isPayloadLimit
        ? 'Sinkronisasi dibatalkan sebelum dikirim agar tidak gagal. Progres lokal tetap aman — silakan ekspor Backup JSON lalu kurangi isi deck kustom atau catatan kartu.'
        : 'Progres lokal tetap aman. Ekspor Backup JSON sebagai cadangan lalu tekan Sync Sekarang.',
      diagnostic: isPayloadLimit
        ? 'payload-exceeds-limit'
        : diagParts.length > 0
          ? `invalid-argument · ${diagParts.join(' ')}`
          : 'invalid-argument',
    };
  }

  const diagMatch = rawMessage.match(/\[diag:\s*([^\]]+)\]/i);
  const embeddedDiag = diagMatch ? diagMatch[1].trim() : '';

  if (lower.includes('permission') || lower.includes('insufficient')) {
    const baseDiag =
      diagParts.length > 0 ? `permission-denied · ${diagParts.join(' ')}` : 'permission-denied';
    return {
      summary: 'Izin tulis/baca ke Cloud Firestore ditolak.',
      hint: 'Pastikan akun Google terverifikasi dan tekan Sync Sekarang. Jika tetap gagal, coba keluar lalu login ulang.',
      diagnostic: embeddedDiag ? `${baseDiag} · ${embeddedDiag}` : baseDiag,
    };
  }

  return {
    summary: 'Sinkronisasi mengalami kendala sementara.',
    hint: 'Progres lokal tetap aman di perangkat ini. Tekan Sync Sekarang untuk mencoba lagi.',
    diagnostic:
      diagParts.length > 0
        ? `${diagParts.join(' ')} · ${rawMessage.slice(0, 80)}`
        : rawMessage.slice(0, 100),
  };
}

export async function ensureUserProfileDoc(user: User, profile: UserProfile): Promise<void> {
  const [
    {db, auth},
    {doc, getDoc, getDocFromServer, serverTimestamp, setDoc, updateDoc},
  ] = await Promise.all([getFirebaseServices(), import('firebase/firestore')]);
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  const fields = sanitizeProfileFields(user, profile);

  let exists = false;
  try {
    let snap = await getDoc(ref);
    if (snap.metadata.fromCache && !snap.exists()) {
      try {
        snap = await getDocFromServer(ref);
      } catch {
        // Fall through to normal write path if offline
      }
    }
    exists = snap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path, auth);
  }

  const createPayload = {
    uid: user.uid,
    ...fields,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  const updatePayload = {
    ...fields,
    updatedAt: serverTimestamp(),
  };

  if (!exists) {
    try {
      await setDoc(ref, createPayload);
      return;
    } catch (error) {
      const code = getFirestoreErrorCode(error);
      // Recover if doc actually existed on server (stale cache caused setDoc -> createdAt mismatch)
      if (code === 'permission-denied' || code === 'already-exists') {
        try {
          const serverSnap = await getDocFromServer(ref);
          if (serverSnap.exists()) {
            await updateDoc(ref, updatePayload);
            return;
          }
        } catch {
          // Fall through and surface original error
        }
      }
      handleFirestoreError(error, OperationType.CREATE, path, auth);
    }
  } else {
    try {
      await updateDoc(ref, updatePayload);
      return;
    } catch (error) {
      const code = getFirestoreErrorCode(error);
      if (code === 'not-found') {
        try {
          await setDoc(ref, createPayload);
          return;
        } catch (createErr) {
          handleFirestoreError(createErr, OperationType.CREATE, path, auth);
        }
      }
      handleFirestoreError(error, OperationType.UPDATE, path, auth);
    }
  }
}

export interface PushCloudProgressResult {
  byteSize: number;
  truncatedFields: string[];
  nearLimit: boolean;
}

const compatOmittedKeysByUid = new Map<string, readonly string[]>();
const lastServerSnapshotByUid = new Map<string, Record<string, unknown>>();

const OPTIONAL_COMPAT_TIERS: readonly (readonly string[])[] = [
  ['syncMeta'],
  ['syncMeta', 'cardNotes', 'mistakeBank'],
];

const CHUNKED_FALLBACK_SIZE = 3;

export function clearCloudSyncCache(uid?: string): void {
  if (uid) {
    compatOmittedKeysByUid.delete(uid);
    lastServerSnapshotByUid.delete(uid);
  } else {
    compatOmittedKeysByUid.clear();
    lastServerSnapshotByUid.clear();
  }
}

function mergeCachedServerSnapshot(uid: string, patch: Record<string, unknown>): void {
  const prev = lastServerSnapshotByUid.get(uid);
  if (prev) {
    lastServerSnapshotByUid.set(uid, {...prev, ...patch});
  } else {
    lastServerSnapshotByUid.set(uid, {...patch});
  }
}

export async function pullCloudProgress(
  uid: string
): Promise<{exists: boolean; state: AppState | null}> {
  const [{db, auth}, {doc, getDoc, getDocFromServer}] = await Promise.all([
    getFirebaseServices(),
    import('firebase/firestore'),
  ]);
  const path = `users/${uid}/progress/main`;
  const ref = doc(db, 'users', uid, 'progress', 'main');
  try {
    let snap = await getDoc(ref);
    if (snap.metadata.fromCache && !snap.exists()) {
      snap = await getDocFromServer(ref);
    }
    if (!snap.exists()) {
      lastServerSnapshotByUid.delete(uid);
      return {exists: false, state: null};
    }
    const rawData = snap.data() as Record<string, unknown>;
    lastServerSnapshotByUid.set(uid, rawData);
    const normalized = validateAndNormalizeState(rawData);
    return {exists: true, state: normalized};
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path, auth);
  }
}

export async function pushCloudProgress(
  uid: string,
  state: AppState,
  docExistsHint?: boolean
): Promise<PushCloudProgressResult> {
  const inspection = inspectProgressPayload(state);
  if (inspection.exceedsLimit) {
    const kb = Math.round(inspection.byteSize / 1024);
    const maxKb = Math.round(CLOUD_PAYLOAD_MAX_BYTES / 1024);
    throw new Error(
      `Ukuran data progres (${kb} KB) melebihi batas maksimum Cloud Firestore (${maxKb} KB) setelah memangkas riwayat kuis. Data lokal tetap aman — ekspor Backup JSON terlebih dahulu. [payload-exceeds-limit]`
    );
  }

  const [
    {db, auth},
    {deleteDoc, doc, getDoc, getDocFromServer, serverTimestamp, setDoc, updateDoc},
  ] = await Promise.all([getFirebaseServices(), import('firebase/firestore')]);
  const path = `users/${uid}/progress/main`;
  const ref = doc(db, 'users', uid, 'progress', 'main');
  const mutableFields = inspection.payload;
  const mutableRecord = mutableFields as unknown as Record<string, unknown>;
  const cachedOmit = compatOmittedKeysByUid.get(uid) ?? [];

  let exists = docExistsHint;
  if (exists === undefined) {
    try {
      let snap = await getDoc(ref);
      if (snap.metadata.fromCache && !snap.exists()) {
        try {
          snap = await getDocFromServer(ref);
        } catch {
          // Proceed with cached answer if server unreachable
        }
      }
      exists = snap.exists();
      if (exists) {
        lastServerSnapshotByUid.set(uid, snap.data() as Record<string, unknown>);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, path, auth);
    }
  }

  const makeCreatePayload = (
    payload: ReturnType<typeof buildMutableProgressPayload>,
    omitKeys: readonly string[]
  ) => ({
    ownerId: uid,
    version: 2,
    ...omitPayloadKeys(payload as unknown as Record<string, unknown>, omitKeys),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  const trySetDocWithCompat = async (
    payload: ReturnType<typeof buildMutableProgressPayload>
  ): Promise<void> => {
    const payloadRec = payload as unknown as Record<string, unknown>;
    try {
      await setDoc(ref, makeCreatePayload(payload, cachedOmit));
      mergeCachedServerSnapshot(uid, omitPayloadKeys(payloadRec, cachedOmit));
      return;
    } catch (err) {
      if (getFirestoreErrorCode(err) !== 'permission-denied') throw err;
      for (const tier of OPTIONAL_COMPAT_TIERS) {
        if (tier.length <= cachedOmit.length) continue;
        try {
          await setDoc(ref, makeCreatePayload(payload, tier));
          compatOmittedKeysByUid.set(uid, tier);
          mergeCachedServerSnapshot(uid, omitPayloadKeys(payloadRec, tier));
          return;
        } catch (tierErr) {
          if (getFirestoreErrorCode(tierErr) !== 'permission-denied') throw tierErr;
        }
      }
      throw err;
    }
  };

  const tryCompatUpdateTiers = async (
    serverData: Record<string, unknown>,
    delta: Record<string, unknown>
  ): Promise<boolean> => {
    for (const tier of OPTIONAL_COMPAT_TIERS) {
      if (tier.length <= cachedOmit.length) continue;
      // Never omit cardNotes/mistakeBank if the existing cloud document already stores them
      if (
        tier.includes('cardNotes') &&
        ('cardNotes' in serverData || 'mistakeBank' in serverData)
      ) {
        continue;
      }
      const tieredPatch = omitPayloadKeys(delta, tier);
      if (Object.keys(tieredPatch).length === 0) {
        compatOmittedKeysByUid.set(uid, tier);
        return true;
      }
      try {
        await updateDoc(ref, {...tieredPatch, updatedAt: serverTimestamp()});
        compatOmittedKeysByUid.set(uid, tier);
        mergeCachedServerSnapshot(uid, tieredPatch);
        return true;
      } catch (tierErr) {
        if (getFirestoreErrorCode(tierErr) !== 'permission-denied') {
          throw tierErr;
        }
      }
    }
    return false;
  };

  const resultMeta = (insp: ProgressPayloadInspection): PushCloudProgressResult => ({
    byteSize: insp.byteSize,
    truncatedFields: insp.truncatedFields,
    nearLimit: insp.nearLimit,
  });

  if (!exists) {
    try {
      await trySetDocWithCompat(mutableFields);
    } catch (error) {
      const code = getFirestoreErrorCode(error);
      if (code === 'permission-denied' || code === 'already-exists') {
        try {
          const serverSnap = await getDocFromServer(ref);
          if (serverSnap.exists()) {
            const serverData = serverSnap.data() as Record<string, unknown>;
            lastServerSnapshotByUid.set(uid, serverData);
            const delta = diffMutableProgressFields(serverData, mutableRecord);
            const patch = omitPayloadKeys(delta, cachedOmit);
            if (Object.keys(patch).length === 0) {
              return resultMeta(inspection);
            }
            try {
              await updateDoc(ref, {...patch, updatedAt: serverTimestamp()});
              mergeCachedServerSnapshot(uid, patch);
              return resultMeta(inspection);
            } catch (updErr) {
              if (
                getFirestoreErrorCode(updErr) === 'permission-denied' &&
                (await tryCompatUpdateTiers(serverData, delta))
              ) {
                return resultMeta(inspection);
              }
            }
          }
        } catch {
          // Fall through to report structured error
        }
      }
      handleFirestoreError(error, OperationType.CREATE, path, auth);
    }
  } else {
    const cachedServer = lastServerSnapshotByUid.get(uid) ?? null;
    const initialDelta = diffMutableProgressFields(cachedServer, mutableRecord);
    const primaryPatch = omitPayloadKeys(initialDelta, cachedOmit);

    if (cachedServer && Object.keys(primaryPatch).length === 0) {
      return resultMeta(inspection);
    }

    try {
      await updateDoc(ref, {...primaryPatch, updatedAt: serverTimestamp()});
      mergeCachedServerSnapshot(uid, primaryPatch);
    } catch (error) {
      const code = getFirestoreErrorCode(error);
      if (code === 'not-found') {
        try {
          await trySetDocWithCompat(mutableFields);
          return resultMeta(inspection);
        } catch (createErr) {
          handleFirestoreError(createErr, OperationType.CREATE, path, auth);
        }
      }
      if (code === 'permission-denied') {
        let diagDetail = '';
        try {
          const serverSnap = await getDocFromServer(ref);
          if (!serverSnap.exists()) {
            await trySetDocWithCompat(mutableFields);
            return resultMeta(inspection);
          }
          const serverData = serverSnap.data() as Record<string, unknown>;
          lastServerSnapshotByUid.set(uid, serverData);
          const legacyIssue = detectLegacyCloudDocIssue(serverData, uid);
          if (legacyIssue) {
            // Re-merge cloud data before replacing incompatible legacy doc so zero progress is lost
            const reMerged = mergeAppStates(state, validateAndNormalizeState(serverData));
            const migratedInspection = inspectProgressPayload(reMerged);
            if (migratedInspection.exceedsLimit) {
              const kb = Math.round(migratedInspection.byteSize / 1024);
              const maxKb = Math.round(CLOUD_PAYLOAD_MAX_BYTES / 1024);
              throw new Error(
                `Ukuran data hasil gabungan (${kb} KB) melebihi batas maksimum Cloud Firestore (${maxKb} KB). Ekspor Backup JSON terlebih dahulu. [payload-exceeds-limit]`
              );
            }
            await deleteDoc(ref);
            await trySetDocWithCompat(migratedInspection.payload);
            return resultMeta(migratedInspection);
          }

          const freshDelta = diffMutableProgressFields(serverData, mutableRecord);
          const freshPatch = omitPayloadKeys(freshDelta, cachedOmit);
          if (Object.keys(freshPatch).length === 0) {
            return resultMeta(inspection);
          }

          // Retry with minimal fresh delta if our first write attempted more keys than actually changed
          if (Object.keys(freshPatch).length < Object.keys(primaryPatch).length) {
            try {
              await updateDoc(ref, {...freshPatch, updatedAt: serverTimestamp()});
              mergeCachedServerSnapshot(uid, freshPatch);
              return resultMeta(inspection);
            } catch (deltaErr) {
              if (getFirestoreErrorCode(deltaErr) !== 'permission-denied') {
                throw deltaErr;
              }
            }
          }

          // Non-destructive compatibility fallback for older deployed rules missing optional fields
          if (await tryCompatUpdateTiers(serverData, freshDelta)) {
            return resultMeta(inspection);
          }

          const schemaDiag = diagnoseProgressRuleFailure(serverData, mutableFields, uid);
          let touchOk = false;
          let touchDiag = 'touch=denied';
          try {
            await updateDoc(ref, {updatedAt: serverTimestamp()});
            touchOk = true;
            touchDiag = 'touch=ok';
          } catch (touchErr) {
            touchDiag = `touch=${getFirestoreErrorCode(touchErr) || 'err'}`;
          }

          // If updatedAt-only update succeeded, isolate multi-field diff/expression limits vs specific rejected key
          if (touchOk) {
            const entries = Object.entries(freshPatch);
            const rejectedDetails: string[] = [];
            const rejectedKeyNames: string[] = [];
            let syncedCount = 0;

            for (let i = 0; i < entries.length; i += CHUNKED_FALLBACK_SIZE) {
              const chunk = entries.slice(i, i + CHUNKED_FALLBACK_SIZE);
              const chunkObj = Object.fromEntries(chunk);
              try {
                await updateDoc(ref, {...chunkObj, updatedAt: serverTimestamp()});
                mergeCachedServerSnapshot(uid, chunkObj);
                syncedCount += chunk.length;
              } catch (chunkErr) {
                if (getFirestoreErrorCode(chunkErr) !== 'permission-denied') {
                  throw chunkErr;
                }
                for (const [k, v] of chunk) {
                  try {
                    await updateDoc(ref, {[k]: v, updatedAt: serverTimestamp()});
                    mergeCachedServerSnapshot(uid, {[k]: v});
                    syncedCount += 1;
                  } catch (keyErr) {
                    if (getFirestoreErrorCode(keyErr) !== 'permission-denied') {
                      throw keyErr;
                    }
                    rejectedKeyNames.push(k);
                    rejectedDetails.push(`${k}(${describeFieldShape(v)})`);
                  }
                }
              }
            }

            if (rejectedKeyNames.length === 0) {
              return resultMeta(inspection);
            }
            if (rejectedKeyNames.length === 1 && rejectedKeyNames[0] === 'syncMeta') {
              compatOmittedKeysByUid.set(uid, ['syncMeta']);
              return resultMeta(inspection);
            }
            diagDetail = `rejected=${rejectedDetails.slice(0, 4).join(',')};ok=${syncedCount};${schemaDiag}`;
          } else {
            const srvKeysCount = Object.keys(serverData).length;
            const hasSm = 'syncMeta' in serverData ? 1 : 0;
            const hasTsFn = isFirestoreTimestampLike(serverData.createdAt) ? 1 : 0;
            diagDetail = `${schemaDiag};${touchDiag};srv=${srvKeysCount};sm=${hasSm};ts=${hasTsFn}`;
          }
        } catch (recoveryErr) {
          diagDetail = `recovery-err:${getFirestoreErrorCode(recoveryErr) || 'unknown'}`;
        }
        const enrichedErr = new Error(
          `${error instanceof Error ? error.message : String(error)}${diagDetail ? ` [diag: ${diagDetail}]` : ''}`
        );
        handleFirestoreError(enrichedErr, OperationType.UPDATE, path, auth);
      }
      handleFirestoreError(error, OperationType.UPDATE, path, auth);
    }
  }

  return resultMeta(inspection);
}

export async function subscribeCloudProgress(
  uid: string,
  onRemoteState: (remote: AppState) => void,
  onSyncError?: (error: unknown) => void
): Promise<Unsubscribe> {
  const [{db, auth}, {doc, onSnapshot}] = await Promise.all([
    getFirebaseServices(),
    import('firebase/firestore'),
  ]);
  const path = `users/${uid}/progress/main`;
  const ref = doc(db, 'users', uid, 'progress', 'main');
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists() || snap.metadata.hasPendingWrites) return;
      const rawData = snap.data() as Record<string, unknown>;
      lastServerSnapshotByUid.set(uid, rawData);
      const normalized = validateAndNormalizeState(rawData);
      if (normalized) {
        onRemoteState(normalized);
      }
    },
    (error) => {
      if (onSyncError) onSyncError(error);
      try {
        handleFirestoreError(error, OperationType.GET, path, auth);
      } catch {
        // Logged by handleFirestoreError; surfaced to caller via onSyncError
      }
    }
  );
}
