import type {QuizAnswerRecord, QuizModeChoice} from '../types';
import type {GeneratedQuizQuestion} from './quizMultiModel';

export const EXAM_DRAFT_SCHEMA_VERSION = 1;
export const EXAM_DRAFT_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
export const MOCK_DRAFT_STORAGE_KEY = 'n2jago.draft.mock.v1';
export const QUIZ_DRAFT_STORAGE_KEY = 'n2jago.draft.quiz.v1';

export type MockExamScale = 'official_n2' | 'full_length' | 'mini';

export interface MockExamDraft {
  version: number;
  savedAt: number;
  expiresAt: number;
  examScale: MockExamScale;
  examMode: 'written' | 'full';
  stage: 'sec1' | 'sec2' | 'sec3';
  seed: number;
  startedAt: number;
  secondsLeft: number;
  /** Wall-clock deadline (epoch ms) for drift-free countdown and official JLPT N2 strict timing. */
  sectionEndsAt?: number;
  sec1Ids: string[];
  sec2PassageIds: string[];
  sec3Ids: string[];
  sec1Ans: Record<string, number>;
  sec2Ans: Record<string, number>;
  sec3Ans: Record<string, number>;
  sec3Plays: Record<string, number>;
}

/**
 * Computes non-negative remaining seconds from a wall-clock deadline so backgrounded
 * browser tabs do not suffer timer drift.
 */
export function computeRemainingSecondsFromDeadline(endsAt: number, now = Date.now()): number {
  if (!Number.isFinite(endsAt)) return 0;
  return Math.max(0, Math.ceil((endsAt - now) / 1000));
}

/**
 * Resolves remaining seconds when resuming a saved Mock Exam draft:
 * - `official_n2`: strict real-time wall-clock deadline (timer continues while closed)
 * - `full_length` / `mini`: practice pause semantics (resumes from saved `secondsLeft`)
 */
export function resolveResumedSecondsLeft(
  draft: Pick<MockExamDraft, 'examScale' | 'secondsLeft' | 'sectionEndsAt'>,
  now = Date.now()
): number {
  if (draft.examScale === 'official_n2' && typeof draft.sectionEndsAt === 'number') {
    return computeRemainingSecondsFromDeadline(draft.sectionEndsAt, now);
  }
  return Math.max(10, draft.secondsLeft);
}

export interface QuizSessionDraft {
  version: number;
  savedAt: number;
  expiresAt: number;
  dataset: 'kanji' | 'kotoba' | 'bunpou';
  scopeLabel: string;
  mode: QuizModeChoice;
  questions: GeneratedQuizQuestion[];
  pos: number;
  answersLog: QuizAnswerRecord[];
}

export interface DraftStorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function resolveStorage(storage?: DraftStorageLike): DraftStorageLike | null {
  if (storage) return storage;
  if (typeof window !== 'undefined' && window.localStorage) return window.localStorage;
  return null;
}

function isPlainObject(val: unknown): val is Record<string, unknown> {
  return val !== null && typeof val === 'object' && !Array.isArray(val);
}

function isStringArray(val: unknown): val is string[] {
  return Array.isArray(val) && val.every((x) => typeof x === 'string' && x.length > 0);
}

function isNumberRecord(val: unknown): val is Record<string, number> {
  if (!isPlainObject(val)) return false;
  return Object.values(val).every((v) => typeof v === 'number' && Number.isFinite(v));
}

export function serializeMockExamDraft(
  data: Omit<MockExamDraft, 'version' | 'savedAt' | 'expiresAt'>,
  now = Date.now(),
  ttlMs = EXAM_DRAFT_TTL_MS
): MockExamDraft {
  return {
    version: EXAM_DRAFT_SCHEMA_VERSION,
    savedAt: now,
    expiresAt: now + ttlMs,
    ...data,
  };
}

export function parseMockExamDraft(raw: string | null, now = Date.now()): MockExamDraft | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!isPlainObject(parsed)) return null;
    if (parsed.version !== EXAM_DRAFT_SCHEMA_VERSION) return null;
    if (typeof parsed.savedAt !== 'number' || typeof parsed.expiresAt !== 'number') return null;
    if (!Number.isFinite(parsed.expiresAt) || now > parsed.expiresAt) return null;
    if (
      parsed.examScale !== 'official_n2' &&
      parsed.examScale !== 'full_length' &&
      parsed.examScale !== 'mini'
    ) {
      return null;
    }
    if (parsed.examMode !== 'written' && parsed.examMode !== 'full') return null;
    if (parsed.stage !== 'sec1' && parsed.stage !== 'sec2' && parsed.stage !== 'sec3') return null;
    if (typeof parsed.seed !== 'number' || !Number.isFinite(parsed.seed)) return null;
    if (typeof parsed.startedAt !== 'number' || !Number.isFinite(parsed.startedAt)) return null;
    if (typeof parsed.secondsLeft !== 'number' || !Number.isFinite(parsed.secondsLeft) || parsed.secondsLeft < 0) {
      return null;
    }
    if (
      parsed.sectionEndsAt !== undefined &&
      (typeof parsed.sectionEndsAt !== 'number' || !Number.isFinite(parsed.sectionEndsAt))
    ) {
      return null;
    }
    if (!isStringArray(parsed.sec1Ids) || parsed.sec1Ids.length === 0) return null;
    if (!isStringArray(parsed.sec2PassageIds) || parsed.sec2PassageIds.length === 0) return null;
    if (!isStringArray(parsed.sec3Ids)) return null;
    if (
      !isNumberRecord(parsed.sec1Ans) ||
      !isNumberRecord(parsed.sec2Ans) ||
      !isNumberRecord(parsed.sec3Ans) ||
      !isNumberRecord(parsed.sec3Plays)
    ) {
      return null;
    }
    return parsed as unknown as MockExamDraft;
  } catch {
    return null;
  }
}

export function saveMockExamDraft(
  data: Omit<MockExamDraft, 'version' | 'savedAt' | 'expiresAt'>,
  now = Date.now(),
  storage?: DraftStorageLike
): MockExamDraft | null {
  const store = resolveStorage(storage);
  if (!store) return null;
  const draft = serializeMockExamDraft(data, now);
  try {
    store.setItem(MOCK_DRAFT_STORAGE_KEY, JSON.stringify(draft));
    return draft;
  } catch {
    return null;
  }
}

export function loadMockExamDraft(
  now = Date.now(),
  storage?: DraftStorageLike
): MockExamDraft | null {
  const store = resolveStorage(storage);
  if (!store) return null;
  const raw = store.getItem(MOCK_DRAFT_STORAGE_KEY);
  if (!raw) return null;
  const parsed = parseMockExamDraft(raw, now);
  if (!parsed) {
    try {
      store.removeItem(MOCK_DRAFT_STORAGE_KEY);
    } catch {
      // Ignore storage cleanup error
    }
    return null;
  }
  return parsed;
}

export function clearMockExamDraft(storage?: DraftStorageLike): void {
  const store = resolveStorage(storage);
  if (!store) return;
  try {
    store.removeItem(MOCK_DRAFT_STORAGE_KEY);
  } catch {
    // Ignore storage cleanup error
  }
}

export function serializeQuizDraft(
  data: Omit<QuizSessionDraft, 'version' | 'savedAt' | 'expiresAt'>,
  now = Date.now(),
  ttlMs = EXAM_DRAFT_TTL_MS
): QuizSessionDraft {
  return {
    version: EXAM_DRAFT_SCHEMA_VERSION,
    savedAt: now,
    expiresAt: now + ttlMs,
    ...data,
  };
}

export function parseQuizDraft(raw: string | null, now = Date.now()): QuizSessionDraft | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!isPlainObject(parsed)) return null;
    if (parsed.version !== EXAM_DRAFT_SCHEMA_VERSION) return null;
    if (typeof parsed.savedAt !== 'number' || typeof parsed.expiresAt !== 'number') return null;
    if (!Number.isFinite(parsed.expiresAt) || now > parsed.expiresAt) return null;
    if (parsed.dataset !== 'kanji' && parsed.dataset !== 'kotoba' && parsed.dataset !== 'bunpou') {
      return null;
    }
    if (typeof parsed.scopeLabel !== 'string' || parsed.scopeLabel.length === 0) return null;
    if (typeof parsed.mode !== 'string' || parsed.mode.length === 0) return null;
    if (!Array.isArray(parsed.questions) || parsed.questions.length === 0) return null;
    if (
      typeof parsed.pos !== 'number' ||
      !Number.isInteger(parsed.pos) ||
      parsed.pos < 0 ||
      parsed.pos >= parsed.questions.length
    ) {
      return null;
    }
    if (!Array.isArray(parsed.answersLog)) return null;
    return parsed as unknown as QuizSessionDraft;
  } catch {
    return null;
  }
}

export function saveQuizDraft(
  data: Omit<QuizSessionDraft, 'version' | 'savedAt' | 'expiresAt'>,
  now = Date.now(),
  storage?: DraftStorageLike
): QuizSessionDraft | null {
  const store = resolveStorage(storage);
  if (!store) return null;
  const draft = serializeQuizDraft(data, now);
  try {
    store.setItem(QUIZ_DRAFT_STORAGE_KEY, JSON.stringify(draft));
    return draft;
  } catch {
    return null;
  }
}

export function loadQuizDraft(
  now = Date.now(),
  storage?: DraftStorageLike
): QuizSessionDraft | null {
  const store = resolveStorage(storage);
  if (!store) return null;
  const raw = store.getItem(QUIZ_DRAFT_STORAGE_KEY);
  if (!raw) return null;
  const parsed = parseQuizDraft(raw, now);
  if (!parsed) {
    try {
      store.removeItem(QUIZ_DRAFT_STORAGE_KEY);
    } catch {
      // Ignore storage cleanup error
    }
    return null;
  }
  return parsed;
}

export function clearQuizDraft(storage?: DraftStorageLike): void {
  const store = resolveStorage(storage);
  if (!store) return;
  try {
    store.removeItem(QUIZ_DRAFT_STORAGE_KEY);
  } catch {
    // Ignore storage cleanup error
  }
}
