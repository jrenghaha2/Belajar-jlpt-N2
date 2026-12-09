import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CORRUPT_BACKUP_PREFIX,
  STORAGE_KEY,
  createDefaultState,
  getDefaultExamDate,
  loadAppState,
  validateAndNormalizeState,
  type StorageLike,
} from './storage';
import {CLOUD_PAYLOAD_WARN_BYTES, inspectProgressPayload} from './cloudSync';

class MemoryStorage implements StorageLike {
  map = new Map<string, string>();
  getItem(key: string): string | null {
    return this.map.has(key) ? this.map.get(key)! : null;
  }
  setItem(key: string, value: string): void {
    this.map.set(key, value);
  }
  removeItem(key: string): void {
    this.map.delete(key);
  }
}

test('getDefaultExamDate dynamically picks the next upcoming first Sunday of July or December for any year', () => {
  const cases: {today: string; expected: string}[] = [
    {today: '2026-01-15', expected: '2026-07-05'},
    {today: '2026-06-20', expected: '2026-12-06'}, // <30 days before July 5 -> rolls to December
    {today: '2026-11-20', expected: '2027-07-04'}, // <30 days before Dec 6 -> rolls to 2027 July
    {today: '2028-02-01', expected: '2028-07-02'}, // 2028-07-01 is Saturday -> Sunday July 2
    {today: '2030-08-10', expected: '2030-12-01'}, // 2030-12-01 is Sunday
    {today: '2032-01-10', expected: '2032-07-04'}, // 2032-07-01 is Thursday -> Sunday July 4
  ];

  for (const {today, expected} of cases) {
    const actual = getDefaultExamDate(today);
    assert.equal(actual, expected, `For today=${today}, expected ${expected}, got ${actual}`);
    const [y, m, d] = actual.split('-').map(Number);
    assert.ok(m === 7 || m === 12, `Month must be July or December: ${actual}`);
    assert.equal(new Date(Date.UTC(y, m - 1, d)).getUTCDay(), 0, `${actual} must be a Sunday`);
    assert.ok(d >= 1 && d <= 7, `${actual} must be the FIRST Sunday of the month`);
  }
});

test('loadAppState quarantines corrupt JSON into n2jago.v2.corrupt.* without wiping STORAGE_KEY', () => {
  const storage = new MemoryStorage();
  const corruptPayload = '{"version":2,"xp":9999,"broken":';
  storage.setItem(STORAGE_KEY, corruptPayload);

  const result = loadAppState(storage, '2026-05-01');
  assert.ok(result.error, 'Should return parse error message');
  assert.ok(
    result.corruptBackupKey && result.corruptBackupKey.startsWith(CORRUPT_BACKUP_PREFIX),
    `Expected corruptBackupKey with prefix ${CORRUPT_BACKUP_PREFIX}`
  );
  assert.equal(result.corruptRaw, corruptPayload);
  assert.equal(storage.getItem(result.corruptBackupKey), corruptPayload);
  // Original STORAGE_KEY must NOT be silently overwritten during load
  assert.equal(storage.getItem(STORAGE_KEY), corruptPayload);
});

test('loadAppState quarantines non-object JSON arrays safely', () => {
  const storage = new MemoryStorage();
  storage.setItem(STORAGE_KEY, '[1,2,3]');

  const result = loadAppState(storage, '2026-05-01');
  assert.ok(result.corruptBackupKey?.startsWith(CORRUPT_BACKUP_PREFIX));
  assert.equal(result.corruptRaw, '[1,2,3]');
});

test('inspectProgressPayload reports accurate byteSize, truncation, and 1 MiB nearLimit warning', () => {
  const base = createDefaultState('2026-05-01');
  const smallCheck = inspectProgressPayload(base);
  assert.ok(smallCheck.byteSize > 0 && smallCheck.byteSize < 10_000);
  assert.equal(smallCheck.nearLimit, false);
  assert.deepEqual(smallCheck.truncatedFields, []);

  // Trigger truncation on completedDokkai (>200) and mockHistory (>50)
  const overCap = createDefaultState('2026-05-01');
  overCap.completedDokkai = Array.from({length: 210}, (_, i) => `d${i}`);
  overCap.mockHistory = Array.from({length: 55}, (_, i) => ({
    id: `m${i}`,
    date: '2026-05-01',
    langScore: 30,
    readingScore: 30,
    listeningScore: 30,
    totalScore: 90,
    passed: true,
    durationSec: 1200,
    wrongCount: 5,
  }));
  const truncCheck = inspectProgressPayload(overCap);
  assert.ok(truncCheck.truncatedFields.includes('completedDokkai'));
  assert.ok(truncCheck.truncatedFields.includes('mockHistory'));
  assert.equal(truncCheck.payload.completedDokkai.length, 200);
  assert.equal(truncCheck.payload.mockHistory.length, 50);

  // Trigger nearLimit (>= 800 KB) via large customDecks + cardNotes
  const heavy = createDefaultState('2026-05-01');
  for (let i = 0; i < 1500; i += 1) {
    heavy.cardNotes[`k${i}`] = 'あ'.repeat(200); // 200 Japanese chars = 600 UTF-8 bytes -> ~900 KB
  }
  const heavyCheck = inspectProgressPayload(heavy);
  assert.ok(
    heavyCheck.byteSize >= CLOUD_PAYLOAD_WARN_BYTES,
    `Expected >= ${CLOUD_PAYLOAD_WARN_BYTES} bytes, got ${heavyCheck.byteSize}`
  );
  assert.equal(heavyCheck.nearLimit, true);
});

test('validateAndNormalizeState safely removes retired IDs k1073 and w387 from all progress structures', () => {
  const raw = {
    version: 2,
    srs: {
      k1073: {
        id: 'k1073',
        deck: 'kanji',
        reps: 4,
        interval: 12,
        ease: 2.5,
        lapses: 0,
        due: '2026-06-01',
        lastReviewed: '2026-05-20',
      },
      w387: {
        id: 'w387',
        deck: 'kotoba',
        reps: 2,
        interval: 6,
        ease: 2.4,
        lapses: 1,
        due: '2026-06-02',
        lastReviewed: '2026-05-27',
      },
      k1074: {
        id: 'k1074',
        deck: 'kanji',
        reps: 3,
        interval: 10,
        ease: 2.5,
        lapses: 0,
        due: '2026-06-05',
        lastReviewed: '2026-05-26',
      },
    },
    masteredKanji: ['k1073', 'k1074'],
    hardKanji: ['k1073', 'k1'],
    masteredKotoba: ['w387', 'w1'],
    hardKotoba: ['w387', 'w2'],
    cardNotes: {
      k1073: 'catatan lama k1073',
      w387: 'catatan lama w387',
      k1074: 'catatan tetap ada',
    },
    mistakeBank: [
      {
        id: 'k1073',
        source: 'quiz',
        categoryLabel: 'Kuis',
        prompt: '勃つ',
        options: ['A', 'B'],
        correctIndex: 0,
        explanation: 'old',
        wrongCount: 1,
        lastWrongAt: '2026-05-01T00:00:00.000Z',
      },
      {
        id: 'quiz_k2m_w387',
        source: 'quiz',
        categoryLabel: 'Kuis',
        prompt: '勃つ',
        options: ['A', 'B'],
        correctIndex: 0,
        explanation: 'old',
        wrongCount: 2,
        lastWrongAt: '2026-05-02T00:00:00.000Z',
      },
      {
        id: 'quiz_k2m_k1074',
        source: 'quiz',
        categoryLabel: 'Kuis',
        prompt: '勃発',
        options: ['A', 'B'],
        correctIndex: 0,
        explanation: 'keep',
        wrongCount: 1,
        lastWrongAt: '2026-05-03T00:00:00.000Z',
      },
    ],
  };

  const normalized = validateAndNormalizeState(raw, '2026-05-30');
  assert.equal(normalized.srs.k1073, undefined);
  assert.equal(normalized.srs.w387, undefined);
  assert.ok(normalized.srs.k1074, 'Unrelated SRS card k1074 must remain intact');
  assert.deepEqual(normalized.masteredKanji, ['k1074']);
  assert.deepEqual(normalized.hardKanji, ['k1']);
  assert.deepEqual(normalized.masteredKotoba, ['w1']);
  assert.deepEqual(normalized.hardKotoba, ['w2']);
  assert.deepEqual(normalized.cardNotes, {k1074: 'catatan tetap ada'});
  assert.deepEqual(
    normalized.mistakeBank.map((m) => m.id),
    ['quiz_k2m_k1074']
  );
});

test('validateAndNormalizeState migrates aliased vocab IDs and merges dual-ID progress without downgrading mastered status', () => {
  const raw = {
    version: 2,
    srs: {
      // Single-ID migration: k901 (kanji) -> w88 (kotoba)
      k901: {
        id: 'k901',
        deck: 'kanji',
        reps: 5,
        interval: 21,
        ease: 2.6,
        lapses: 0,
        due: '2026-06-20',
        lastReviewed: '2026-05-30',
      },
      // Dual-ID collision (kanji -> kotoba): k900 has higher reps than w87
      k900: {
        id: 'k900',
        deck: 'kanji',
        reps: 6,
        interval: 30,
        ease: 2.7,
        lapses: 0,
        due: '2026-07-01',
        lastReviewed: '2026-05-30',
      },
      w87: {
        id: 'w87',
        deck: 'kotoba',
        reps: 2,
        interval: 6,
        ease: 2.3,
        lapses: 1,
        due: '2026-06-05',
        lastReviewed: '2026-05-29',
      },
      // Dual-ID collision (kotoba -> kanji): same reps, k23 has longer interval than w249
      k23: {
        id: 'k23',
        deck: 'kanji',
        reps: 4,
        interval: 18,
        ease: 2.5,
        lapses: 0,
        due: '2026-06-18',
        lastReviewed: '2026-05-28',
      },
      w249: {
        id: 'w249',
        deck: 'kotoba',
        reps: 4,
        interval: 9,
        ease: 2.4,
        lapses: 1,
        due: '2026-06-09',
        lastReviewed: '2026-05-30',
      },
    },
    // User mastered old k900, while canonical w87 was marked hard -> must stay mastered & not hard!
    masteredKanji: ['k900'],
    hardKotoba: ['w87', 'w249'],
    // User mastered canonical k23, while old w249 was marked hard -> must stay mastered & not hard!
    masteredKotoba: ['w264'],
    hardKanji: ['k17', 'k901'],
    cardNotes: {
      k900: 'catatan kanji sokushin',
      w87: 'catatan kotoba sokushin',
      w249: 'catatan fleksibel',
    },
    mistakeBank: [
      {
        id: 'quiz_k2m_k900',
        source: 'quiz',
        categoryLabel: 'Kuis',
        prompt: '促進',
        options: ['A', 'B'],
        correctIndex: 0,
        explanation: 'exp1',
        wrongCount: 3,
        lastWrongAt: '2026-05-25T00:00:00.000Z',
      },
      {
        id: 'quiz_k2m_w87',
        source: 'quiz',
        categoryLabel: 'Kuis',
        prompt: '促進',
        options: ['A', 'B'],
        correctIndex: 0,
        explanation: 'exp2',
        wrongCount: 1,
        lastWrongAt: '2026-05-29T00:00:00.000Z',
      },
      {
        id: 'w249',
        source: 'quiz',
        categoryLabel: 'Kuis',
        prompt: '柔軟',
        options: ['A', 'B'],
        correctIndex: 0,
        explanation: 'exp3',
        wrongCount: 2,
        lastWrongAt: '2026-05-28T00:00:00.000Z',
      },
    ],
  };

  const normalized = validateAndNormalizeState(raw, '2026-05-30');

  // Old IDs removed from SRS
  assert.equal(normalized.srs.k900, undefined);
  assert.equal(normalized.srs.k901, undefined);
  assert.equal(normalized.srs.w249, undefined);

  // Single-ID migration kept progress and fixed deck
  assert.equal(normalized.srs.w88?.id, 'w88');
  assert.equal(normalized.srs.w88?.deck, 'kotoba');
  assert.equal(normalized.srs.w88?.reps, 5);

  // Dual-ID collision picked highest reps (k900 reps=6 > w87 reps=2)
  assert.equal(normalized.srs.w87?.id, 'w87');
  assert.equal(normalized.srs.w87?.deck, 'kotoba');
  assert.equal(normalized.srs.w87?.reps, 6);
  assert.equal(normalized.srs.w87?.interval, 30);

  // Dual-ID collision tie on reps picked longest interval (k23 interval=18 > w249 interval=9)
  assert.equal(normalized.srs.k23?.id, 'k23');
  assert.equal(normalized.srs.k23?.deck, 'kanji');
  assert.equal(normalized.srs.k23?.interval, 18);

  // Mastered status never downgraded; hard status migrated cleanly when not mastered
  assert.ok(normalized.masteredKotoba.includes('w87'));
  assert.ok(!normalized.hardKotoba.includes('w87'));
  assert.ok(normalized.masteredKanji.includes('k17'));
  assert.ok(!normalized.hardKanji.includes('k17'));
  assert.ok(normalized.hardKotoba.includes('w88'));
  assert.ok(!normalized.hardKanji.includes('k901'));
  assert.ok(normalized.hardKanji.includes('k23'));
  assert.ok(!normalized.hardKotoba.includes('w249'));

  // Notes migrated and combined without loss
  assert.equal(normalized.cardNotes.k900, undefined);
  assert.equal(normalized.cardNotes.w249, undefined);
  assert.ok(normalized.cardNotes.w87?.includes('catatan kanji sokushin'));
  assert.ok(normalized.cardNotes.w87?.includes('catatan kotoba sokushin'));
  assert.equal(normalized.cardNotes.k23, 'catatan fleksibel');

  // Mistakes remapped and deduplicated keeping max wrongCount & latest timestamp
  const sokushinMistake = normalized.mistakeBank.find((m) => m.id === 'quiz_k2m_w87');
  assert.ok(sokushinMistake);
  assert.equal(sokushinMistake.wrongCount, 3);
  assert.equal(sokushinMistake.lastWrongAt, '2026-05-29T00:00:00.000Z');
  assert.ok(normalized.mistakeBank.some((m) => m.id === 'k23'));
  assert.ok(!normalized.mistakeBank.some((m) => m.id === 'quiz_k2m_k900' || m.id === 'w249'));
});
