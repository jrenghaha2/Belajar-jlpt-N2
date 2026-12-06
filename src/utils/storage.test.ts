import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CORRUPT_BACKUP_PREFIX,
  STORAGE_KEY,
  createDefaultState,
  getDefaultExamDate,
  loadAppState,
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
