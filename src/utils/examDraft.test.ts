import assert from 'node:assert/strict';
import {describe, it} from 'node:test';
import {
  clearMockExamDraft,
  clearQuizDraft,
  computeRemainingSecondsFromDeadline,
  EXAM_DRAFT_SCHEMA_VERSION,
  EXAM_DRAFT_TTL_MS,
  loadMockExamDraft,
  loadQuizDraft,
  MOCK_DRAFT_STORAGE_KEY,
  QUIZ_DRAFT_STORAGE_KEY,
  resolveResumedSecondsLeft,
  saveMockExamDraft,
  saveQuizDraft,
  type DraftStorageLike,
} from './examDraft';

function createMemoryStorage(): DraftStorageLike & {map: Map<string, string>} {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    },
    removeItem: (k) => {
      map.delete(k);
    },
  };
}

describe('examDraft — Versioned Local Draft Storage (Mock Exam & Multi-Model Quiz)', () => {
  it('serializes and recovers a valid Mock Exam draft with exact answers, timer, and section', () => {
    const store = createMemoryStorage();
    const t0 = 1_750_000_000_000;

    const saved = saveMockExamDraft(
      {
        examScale: 'full_length',
        examMode: 'full',
        stage: 'sec2',
        seed: 987654,
        startedAt: t0 - 600_000,
        secondsLeft: 1420,
        sec1Ids: ['n2v1', 'n2g1'],
        sec2PassageIds: ['r1', 'r2'],
        sec3Ids: ['ls_k1'],
        sec1Ans: {n2v1: 2, n2g1: 0},
        sec2Ans: {r1_0: 1},
        sec3Ans: {},
        sec3Plays: {},
      },
      t0,
      store
    );

    assert.ok(saved);
    assert.equal(saved.version, EXAM_DRAFT_SCHEMA_VERSION);
    assert.equal(saved.expiresAt, t0 + EXAM_DRAFT_TTL_MS);

    const loaded = loadMockExamDraft(t0 + 60_000, store);
    assert.ok(loaded);
    assert.equal(loaded.stage, 'sec2');
    assert.equal(loaded.seed, 987654);
    assert.equal(loaded.secondsLeft, 1420);
    assert.deepEqual(loaded.sec1Ans, {n2v1: 2, n2g1: 0});
    assert.deepEqual(loaded.sec2Ans, {r1_0: 1});

    clearMockExamDraft(store);
    assert.equal(loadMockExamDraft(t0 + 60_000, store), null);
  });

  it('rejects and cleans up expired Mock Exam drafts beyond TTL', () => {
    const store = createMemoryStorage();
    const t0 = 1_750_000_000_000;

    saveMockExamDraft(
      {
        examScale: 'mini',
        examMode: 'written',
        stage: 'sec1',
        seed: 123,
        startedAt: t0,
        secondsLeft: 800,
        sec1Ids: ['n2v1'],
        sec2PassageIds: ['r1'],
        sec3Ids: [],
        sec1Ans: {n2v1: 1},
        sec2Ans: {},
        sec3Ans: {},
        sec3Plays: {},
      },
      t0,
      store
    );

    const afterExpiry = t0 + EXAM_DRAFT_TTL_MS + 1;
    assert.equal(loadMockExamDraft(afterExpiry, store), null);
    assert.equal(store.map.has(MOCK_DRAFT_STORAGE_KEY), false);
  });

  it('rejects and cleans up old-version or malformed Mock Exam drafts safely', () => {
    const store = createMemoryStorage();
    const t0 = 1_750_000_000_000;

    // Old schema version (0)
    store.setItem(
      MOCK_DRAFT_STORAGE_KEY,
      JSON.stringify({
        version: 0,
        savedAt: t0,
        expiresAt: t0 + EXAM_DRAFT_TTL_MS,
        examScale: 'mini',
        examMode: 'written',
        stage: 'sec1',
        seed: 123,
        startedAt: t0,
        secondsLeft: 800,
        sec1Ids: ['n2v1'],
        sec2PassageIds: ['r1'],
        sec3Ids: [],
        sec1Ans: {},
        sec2Ans: {},
        sec3Ans: {},
        sec3Plays: {},
      })
    );
    assert.equal(loadMockExamDraft(t0 + 1000, store), null);
    assert.equal(store.map.has(MOCK_DRAFT_STORAGE_KEY), false);

    // Corrupt JSON
    store.setItem(MOCK_DRAFT_STORAGE_KEY, '{not-valid-json');
    assert.equal(loadMockExamDraft(t0 + 1000, store), null);
    assert.equal(store.map.has(MOCK_DRAFT_STORAGE_KEY), false);
  });

  it('serializes, recovers, and validates TTL/version for Multi-Model Quiz drafts', () => {
    const store = createMemoryStorage();
    const t0 = 1_750_000_000_000;

    const sampleItem = {
      id: 'k1',
      k: '余裕',
      r: 'よゆう',
      m: 'kelonggaran',
      ex: '余裕がある。',
      exRuby: '<ruby>余裕<rt>よゆう</rt></ruby>がある。',
      exi: 'Ada kelonggaran.',
    };
    const sampleQuestion = {
      id: 'q_1',
      type: 'k2m' as const,
      item: sampleItem,
      promptMain: '余裕',
      options: [{item: sampleItem, label: 'kelonggaran'}],
      correctIndex: 0,
      correctLabel: 'kelonggaran',
    };

    const saved = saveQuizDraft(
      {
        dataset: 'kanji',
        scopeLabel: 'Kosakata Kanji · N2',
        mode: 'random5',
        questions: [sampleQuestion],
        pos: 0,
        answersLog: [],
      },
      t0,
      store
    );
    assert.ok(saved);

    const loaded = loadQuizDraft(t0 + 5000, store);
    assert.ok(loaded);
    assert.equal(loaded.scopeLabel, 'Kosakata Kanji · N2');
    assert.equal(loaded.questions.length, 1);

    // Expired quiz draft is rejected & removed
    assert.equal(loadQuizDraft(t0 + EXAM_DRAFT_TTL_MS + 10, store), null);
    assert.equal(store.map.has(QUIZ_DRAFT_STORAGE_KEY), false);

    // Outdated schema version is rejected & removed
    store.setItem(
      QUIZ_DRAFT_STORAGE_KEY,
      JSON.stringify({
        ...saved,
        version: EXAM_DRAFT_SCHEMA_VERSION + 99,
      })
    );
    assert.equal(loadQuizDraft(t0 + 1000, store), null);
    assert.equal(store.map.has(QUIZ_DRAFT_STORAGE_KEY), false);

    clearQuizDraft(store);
  });

  it('supports official_n2 scale with strict wall-clock deadline and paused practice resume', () => {
    const store = createMemoryStorage();
    const t0 = 1_750_000_000_000;
    const deadline = t0 + 105 * 60 * 1000; // 105 min combined Language + Reading

    const saved = saveMockExamDraft(
      {
        examScale: 'official_n2',
        examMode: 'full',
        stage: 'sec1',
        seed: 555,
        startedAt: t0,
        secondsLeft: 105 * 60,
        sectionEndsAt: deadline,
        sec1Ids: ['n2v1'],
        sec2PassageIds: ['r1'],
        sec3Ids: ['ls_k1'],
        sec1Ans: {},
        sec2Ans: {},
        sec3Ans: {},
        sec3Plays: {},
      },
      t0,
      store
    );
    assert.ok(saved);

    const loaded = loadMockExamDraft(t0 + 10 * 60 * 1000, store);
    assert.ok(loaded);
    assert.equal(loaded.examScale, 'official_n2');
    assert.equal(loaded.sectionEndsAt, deadline);

    // 10 minutes later, official_n2 strictly deducts wall-clock elapsed time
    assert.equal(
      resolveResumedSecondsLeft(loaded, t0 + 10 * 60 * 1000),
      95 * 60
    );
    // Past deadline returns 0
    assert.equal(computeRemainingSecondsFromDeadline(deadline, deadline + 5_000), 0);

    // Practice mode preserves paused secondsLeft
    assert.equal(
      resolveResumedSecondsLeft(
        {examScale: 'full_length', secondsLeft: 1200, sectionEndsAt: t0 + 1200 * 1000},
        t0 + 600 * 1000
      ),
      1200
    );
  });
});
