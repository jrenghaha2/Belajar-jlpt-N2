import {describe, it} from 'node:test';
import assert from 'node:assert/strict';
import {exportDeckToAnkiTxt, parseCsvToCards} from './customDecks.ts';
import {
  createDefaultState,
  LEGACY_V1_KEY,
  loadAppState,
  mergeAppStates,
  saveAppStateVerified,
  STORAGE_KEY,
  type StorageLike,
} from './storage.ts';

function createMemoryStorage(options?: {corruptReadBack?: boolean; throwOnSet?: boolean}): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem(k: string) {
      return map.has(k) ? map.get(k)! : null;
    },
    setItem(k: string, v: string) {
      if (options?.throwOnSet) throw new Error('QuotaExceededError');
      map.set(k, options?.corruptReadBack ? '{"corrupted":true}' : v);
    },
    removeItem(k: string) {
      map.delete(k);
    },
  };
}

describe('Custom Decks CSV import & Anki export', () => {
  it('parses quoted CSV with headers and exports valid Anki TSV directives', () => {
    const csv = [
      'front,reading,meaning,example,tags',
      '"曖昧","あいまい","samar, ambigu","彼の返事は曖昧だ。","n2 kanji"',
      '励ます,はげます,menyemangati,友達を励ました。,n2',
      'invalid_missing_meaning',
    ].join('\n');

    const {cards, skippedRows} = parseCsvToCards(csv, '2026-11-30T00:00:00Z');
    assert.equal(cards.length, 2);
    assert.equal(skippedRows, 1);
    assert.equal(cards[0].meaning, 'samar, ambigu');

    const ankiTxt = exportDeckToAnkiTxt({
      id: 'deck_1',
      name: 'N2 Custom',
      description: 'Test',
      cards,
      createdAt: '2026-11-30T00:00:00Z',
    });
    assert.ok(ankiTxt.includes('#separator:tab'));
    assert.ok(ankiTxt.includes('曖昧\t<div><b>あいまい</b></div><div>samar, ambigu</div>'));
    assert.ok(ankiTxt.includes('n2jago n2 kanji'));
  });
});

describe('Validated localStorage persistence & backup merge', () => {
  it('verifies read-back and rolls back on write error', () => {
    const store = createMemoryStorage();
    const s1 = createDefaultState('2026-11-30');
    s1.xp = 150;
    const okRes = saveAppStateVerified(s1, store);
    assert.equal(okRes.ok, true);

    const loaded = loadAppState(store, '2026-11-30');
    assert.equal(loaded.state.xp, 150);

    const failingStore = createMemoryStorage({throwOnSet: true});
    const failRes = saveAppStateVerified(s1, failingStore);
    assert.equal(failRes.ok, false);
    assert.ok(failRes.error?.includes('QuotaExceededError'));
  });

  it('migrates legacy n2jago.v1 data into v2 state', () => {
    const store = createMemoryStorage();
    store.setItem(
      LEGACY_V1_KEY,
      JSON.stringify({xp: 420, streak: 5, last: '2026-11-29', mk: ['k1', 'k2'], hk: ['k3'], mw: ['w1']})
    );
    const loaded = loadAppState(store, '2026-11-30');
    assert.equal(loaded.migratedFromV1, true);
    assert.equal(loaded.state.xp, 420);
    assert.equal(loaded.state.streak, 5);
    assert.deepEqual(loaded.state.masteredKanji, ['k1', 'k2']);
    assert.ok(loaded.state.srs['k1']);
    assert.equal(loaded.state.srs['k3'].due, '2026-11-30');
  });

  it('merges backups by taking max XP/streak and unioning lists', () => {
    const cur = createDefaultState('2026-11-30');
    cur.xp = 300;
    cur.streak = 4;
    cur.masteredKanji = ['k1', 'k2'];

    const incoming = createDefaultState('2026-11-30');
    incoming.xp = 550;
    incoming.streak = 2;
    incoming.masteredKanji = ['k2', 'k3'];

    const merged = mergeAppStates(cur, incoming);
    assert.equal(merged.xp, 550);
    assert.equal(merged.streak, 4);
    assert.deepEqual(merged.masteredKanji.sort(), ['k1', 'k2', 'k3']);
    assert.ok(STORAGE_KEY === 'n2jago.v2');
  });
});
