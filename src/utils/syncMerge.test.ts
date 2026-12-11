import assert from 'node:assert/strict';
import {describe, it} from 'node:test';
import {createDefaultState} from './storage';
import {
  executeCloudBootstrapSync,
  mergeAppStatesWithLwwAndTombstones,
  patchSyncMeta,
  recordTombstone,
  sanitizeSyncMeta,
  touchSyncField,
} from './syncMerge';

describe('Multi-device LWW & Tombstone Sync Merge', () => {
  const T1 = 1_700_000_000_000;
  const T2 = T1 + 60_000;
  const T3 = T2 + 60_000;

  it('keeps a deleted custom deck deleted across merge (tombstone beats older deck)', () => {
    const devA = createDefaultState();
    devA.customDecks = [
      {
        id: 'd_work',
        name: 'Kerja',
        description: 'Kosakata kerja N2',
        createdAt: new Date(T1).toISOString(),
        cards: [
          {
            id: 'c1',
            front: '勃発',
            reading: 'ぼっぱつ',
            meaning: 'meletus tiba-tiba',
            createdAt: new Date(T1).toISOString(),
          },
        ],
      },
    ];
    devA.syncMeta = touchSyncField(devA.syncMeta, 'deck:d_work', T1);

    const devB = createDefaultState();
    devB.customDecks = [];
    devB.syncMeta = recordTombstone(devB.syncMeta, 'deck:d_work', T2);

    const mergedAB = mergeAppStatesWithLwwAndTombstones(devA, devB, T2);
    const mergedBA = mergeAppStatesWithLwwAndTombstones(devB, devA, T2);

    assert.equal(mergedAB.customDecks.length, 0);
    assert.equal(mergedBA.customDecks.length, 0);
    assert.equal(mergedAB.syncMeta?.tombstones['deck:d_work'], T2);
  });

  it('allows re-creating a deck or note after an older tombstone', () => {
    const devA = createDefaultState();
    devA.cardNotes = {};
    devA.syncMeta = recordTombstone(devA.syncMeta, 'note:k1', T1);

    const devB = createDefaultState();
    devB.cardNotes = {k1: 'Mnemonic baru'};
    devB.syncMeta = touchSyncField(devB.syncMeta, 'note:k1', T2);

    const merged = mergeAppStatesWithLwwAndTombstones(devA, devB, T3);
    assert.equal(merged.cardNotes.k1, 'Mnemonic baru');
  });

  it('propagates cardNote deletion, mistake resolution, clearMistakes, and unmarked masteredKanji/learnedBunpou', () => {
    const devA = createDefaultState();
    devA.cardNotes = {k1: 'Lama', k2: 'Tetap'};
    devA.masteredKanji = ['k1', 'k2'];
    devA.learnedBunpou = ['p1', 'p2'];
    devA.mistakeBank = [
      {
        id: 'm1',
        source: 'quiz',
        categoryLabel: 'Kanji',
        prompt: 'Soal 1',
        options: ['A', 'B', 'C', 'D'],
        correctIndex: 0,
        explanation: 'Penjelasan',
        wrongCount: 1,
        lastWrongAt: new Date(T1).toISOString(),
      },
      {
        id: 'm2',
        source: 'quiz',
        categoryLabel: 'Kanji',
        prompt: 'Soal 2',
        options: ['A', 'B', 'C', 'D'],
        correctIndex: 1,
        explanation: 'Penjelasan',
        wrongCount: 1,
        lastWrongAt: new Date(T1).toISOString(),
      },
    ];
    devA.syncMeta = patchSyncMeta(
      devA.syncMeta,
      {touch: ['note:k1', 'note:k2', 'mk:k1', 'mk:k2', 'bp:p1', 'bp:p2']},
      T1
    );

    const devB = createDefaultState();
    devB.cardNotes = {k2: 'Tetap'};
    devB.masteredKanji = ['k2'];
    devB.learnedBunpou = ['p2'];
    devB.mistakeBank = [devA.mistakeBank[1]];
    devB.syncMeta = patchSyncMeta(
      devB.syncMeta,
      {tombstone: ['note:k1', 'mk:k1', 'bp:p1', 'mistake:m1']},
      T2
    );

    const merged = mergeAppStatesWithLwwAndTombstones(devA, devB, T2);
    assert.equal(merged.cardNotes.k1, undefined);
    assert.equal(merged.cardNotes.k2, 'Tetap');
    assert.deepEqual(merged.masteredKanji, ['k2']);
    assert.deepEqual(merged.learnedBunpou, ['p2']);
    assert.deepEqual(
      merged.mistakeBank.map((m) => m.id),
      ['m2']
    );

    // Clearing all mistakes on device B beats older mistakes on device A
    const devBCleared = {
      ...devB,
      mistakeBank: [],
      syncMeta: recordTombstone(devB.syncMeta, 'mistakes:all', T3),
    };
    const mergedCleared = mergeAppStatesWithLwwAndTombstones(devA, devBCleared, T3);
    assert.equal(mergedCleared.mistakeBank.length, 0);
  });

  it('resolves examGoal, furigana, profile, and SRS card updates by per-field LWW timestamp regardless of direction', () => {
    const devA = createDefaultState();
    devA.examGoal = {...devA.examGoal, targetLevel: 'N3', newCardsPerDay: 10};
    devA.furigana = {...devA.furigana, dokkai: false};
    devA.profile = {displayName: 'Nama Lama', avatarColor: '#0284c7'};
    devA.srs = {
      k1: {
        id: 'k1',
        deck: 'kanji',
        reps: 2,
        interval: 3,
        ease: 2.5,
        lapses: 0,
        due: '2026-12-05',
        lastReviewed: '2026-12-01',
        suspended: false,
        updatedAt: T1,
      },
    };
    devA.syncMeta = patchSyncMeta(
      devA.syncMeta,
      {touch: ['examGoal', 'furigana', 'profile', 'srs:k1']},
      T1
    );

    const devB = createDefaultState();
    devB.examGoal = {...devB.examGoal, targetLevel: 'N2', newCardsPerDay: 25};
    devB.furigana = {...devB.furigana, dokkai: true};
    devB.profile = {displayName: 'Nama Baru', avatarColor: '#059669'};
    devB.srs = {
      k1: {
        ...devA.srs.k1,
        suspended: true,
        updatedAt: T2,
      },
    };
    devB.syncMeta = patchSyncMeta(
      devB.syncMeta,
      {touch: ['examGoal', 'furigana', 'profile', 'srs:k1']},
      T2
    );

    const mergedAB = mergeAppStatesWithLwwAndTombstones(devA, devB, T2);
    const mergedBA = mergeAppStatesWithLwwAndTombstones(devB, devA, T2);

    assert.equal(mergedAB.examGoal.targetLevel, 'N2');
    assert.equal(mergedBA.examGoal.targetLevel, 'N2');
    assert.equal(mergedAB.examGoal.newCardsPerDay, 25);
    assert.equal(mergedAB.furigana.dokkai, true);
    assert.equal(mergedAB.profile.displayName, 'Nama Baru');
    assert.equal(mergedBA.profile.displayName, 'Nama Baru');
    assert.equal(mergedAB.srs.k1.suspended, true);
    assert.equal(mergedBA.srs.k1.suspended, true);
  });

  it('prunes expired tombstones (>90 days) and caps maps at 1000 entries', () => {
    const now = 1_750_000_000_000;
    const oldTs = now - 95 * 24 * 60 * 60 * 1000;
    const freshTs = now - 5 * 24 * 60 * 60 * 1000;

    const tombstones: Record<string, number> = {
      expired_item: oldTs,
    };
    for (let i = 0; i < 1050; i++) {
      tombstones[`fresh_${i}`] = freshTs + i;
    }

    const sanitized = sanitizeSyncMeta({fieldUpdatedAt: {}, tombstones}, now);
    assert.equal(sanitized.tombstones.expired_item, undefined);
    assert.equal(Object.keys(sanitized.tombstones).length, 1000);
    // Most recent entries survive the cap
    assert.ok(sanitized.tombstones.fresh_1049 !== undefined);
    assert.equal(sanitized.tombstones.fresh_0, undefined);
  });

  it('preserves concurrent local study edits made during delayed cloud pull and push (bootstrap race)', async () => {
    const T1 = 1_750_000_000_000;
    const T2 = T1 + 5_000;
    const T3 = T2 + 5_000;

    let liveLocalState = createDefaultState('2026-12-06');
    liveLocalState.xp = 10;

    const remoteCloudState = createDefaultState('2026-12-06');
    remoteCloudState.xp = 50;
    remoteCloudState.masteredKanji = ['k_remote'];
    remoteCloudState.syncMeta = touchSyncField(remoteCloudState.syncMeta, 'mk:k_remote', T1);

    const pushedSnapshots: typeof liveLocalState[] = [];

    const result = await executeCloudBootstrapSync({
      getLatestLocal: () => liveLocalState,
      authDisplayName: 'Rina N2',
      pull: async () => {
        // Simulate user completing a flashcard review & adding a note while network pull is in flight
        await Promise.resolve();
        liveLocalState = {
          ...liveLocalState,
          xp: 35,
          masteredKanji: ['k_local_during_pull'],
          cardNotes: {k_local_during_pull: 'Catatan saat pull'},
          syncMeta: patchSyncMeta(
            liveLocalState.syncMeta,
            {touch: ['mk:k_local_during_pull', 'note:k_local_during_pull']},
            T2
          ),
        };
        return {exists: true, state: remoteCloudState};
      },
      applyMerged: (merged) => {
        liveLocalState = merged;
      },
      push: async (nextState) => {
        pushedSnapshots.push(nextState);
        // Simulate another local edit while the first push is in flight
        if (pushedSnapshots.length === 1) {
          await Promise.resolve();
          liveLocalState = {
            ...liveLocalState,
            masteredKotoba: ['w_local_during_push'],
            syncMeta: touchSyncField(liveLocalState.syncMeta, 'mw:w_local_during_push', T3),
          };
        }
        return {byteSize: 1024, truncatedFields: [], nearLimit: false};
      },
      nowMs: () => T3,
    });

    assert.equal(result.cancelled, false);
    assert.ok(result.pushedState);
    // Remote progress survived
    assert.ok(liveLocalState.masteredKanji.includes('k_remote'));
    // Concurrent edit during pull survived (NOT overwritten by stale pre-await local state!)
    assert.ok(liveLocalState.masteredKanji.includes('k_local_during_pull'));
    assert.equal(liveLocalState.cardNotes.k_local_during_pull, 'Catatan saat pull');
    // Concurrent edit during push triggered follow-up push and survived
    assert.ok(liveLocalState.masteredKotoba.includes('w_local_during_push'));
    assert.equal(pushedSnapshots.length, 2);
    assert.ok(result.pushedState.masteredKotoba.includes('w_local_during_push'));
    assert.equal(result.pushedState.profile.displayName, 'Rina N2');
  });
});
