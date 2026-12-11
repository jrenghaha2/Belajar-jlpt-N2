import assert from 'node:assert/strict';
import fs from 'node:fs';
import {describe, it} from 'node:test';
import {
  buildCloudTruncationWarning,
  buildMutableProgressPayload,
  CLOUD_PAYLOAD_MAX_BYTES,
  CLOUD_PAYLOAD_SAFE_MAX_BYTES,
  describeFieldShape,
  detectLegacyCloudDocIssue,
  diagnoseProgressRuleFailure,
  diffMutableProgressFields,
  formatSyncError,
  inspectProgressPayload,
  omitPayloadKeys,
  pushCloudProgress,
} from './cloudSync';
import {createDefaultState, mergeAppStates} from './storage';
import {patchSyncMeta} from './syncMerge';

describe('cloudSync — Payload Sanitization & Firestore Rules Alignment', () => {
  it('matches firestore.rules hasAll, hasOnly, and affectedKeys allowlists exactly', () => {
    const state = createDefaultState('2026-12-06');
    state.xp = 123.7;
    state.streak = 5.4;
    state.masteredKanji = ['k1', '  ', 'k2'];
    state.profile = {displayName: '  Ziedna Bro  ', avatarColor: '#0284c7'};
    state.syncMeta = patchSyncMeta(state.syncMeta, {touch: ['mk:k1', 'mk:k2']}, 1733500000000);

    const payload = buildMutableProgressPayload(state);
    const payloadKeys = Object.keys(payload);
    const rules = fs.readFileSync('firestore.rules', 'utf8');

    const extractListAfter = (marker: string, fromIdx = 0) => {
      const idx = rules.indexOf(marker, fromIdx);
      assert.ok(idx >= 0, `Missing marker ${marker}`);
      const start = rules.indexOf('[', idx);
      const end = rules.indexOf(']', start);
      return rules
        .slice(start + 1, end)
        .match(/'([^']+)'/g)!
        .map((s) => s.slice(1, -1));
    };

    const progIdx = rules.indexOf('function isValidUserProgress');
    const progHasAll = extractListAfter('data.keys().hasAll([', progIdx);
    const progHasOnly = extractListAfter('data.keys().hasOnly([', progIdx);
    const updateAffected = extractListAfter('Action: Sync study progress snapshot');

    const createKeys = [...payloadKeys, 'ownerId', 'version', 'createdAt', 'updatedAt'];
    const updateKeys = [...payloadKeys, 'updatedAt'];

    assert.deepEqual(
      progHasAll.filter((k) => !createKeys.includes(k)),
      [],
      'Every required key in firestore.rules must exist in create payload'
    );
    assert.deepEqual(
      createKeys.filter((k) => !progHasOnly.includes(k)),
      [],
      'Create payload must not contain ghost keys outside hasOnly'
    );
    assert.deepEqual(
      updateKeys.filter((k) => !updateAffected.includes(k)),
      [],
      'Update payload must only touch keys allowed in affectedKeys().hasOnly'
    );

    assert.equal(Number.isInteger(payload.xp), true);
    assert.equal(payload.xp, 124);
    assert.equal(payload.streak, 5);
    assert.deepEqual(payload.masteredKanji, ['k1', 'k2']);
    assert.equal(payload.profile.displayName, 'Ziedna Bro');
    assert.match(payload.profile.avatarColor, /^#[0-9a-fA-F]{6}$/);
  });

  it('strips undefined in arrays, NaN/Infinity, reserved/empty keys, extra nested map keys, and non-map list elements', () => {
    const state = createDefaultState('2026-12-06');
    const dirty = state as unknown as Record<string, unknown>;
    dirty.xp = Number.NaN;
    dirty.srs = {
      '': {id: '', due: '2026-12-06'},
      __reserved__: {id: '__reserved__', due: '2026-12-06'},
      k1: {
        id: 'k1',
        deck: 'kanji',
        reps: 2,
        interval: Number.POSITIVE_INFINITY,
        ease: 2.5,
        lapses: 0,
        due: '2026-12-07',
        lastReviewed: '2026-12-06',
        lastRating: undefined,
      },
    };
    dirty.accuracyHistory = [
      null,
      'bad-string',
      {date: '2026-12-06', category: 'kanji', correct: 8, total: 10},
    ];
    dirty.customDecks = [
      'corrupt-deck',
      {
        id: 'd1',
        name: 'Deck',
        description: '',
        createdAt: '2026-12-06T00:00:00.000Z',
        cards: [undefined, {id: 'c1', front: '漢', reading: 'かん', meaning: 'kanji', createdAt: '2026-12-06'}],
      },
    ];
    dirty.examGoal = {
      ...state.examGoal,
      extra1: 1,
      extra2: 2,
      extra3: 3,
      extra4: 4,
      extra5: 5,
      extra6: 6,
    };
    dirty.profile = {displayName: '   ', avatarColor: 'not-a-hex'};

    const payload = buildMutableProgressPayload(state);
    assert.equal(payload.xp, 0);
    assert.equal('' in payload.srs, false);
    assert.equal('__reserved__' in payload.srs, false);
    assert.equal(payload.srs.k1.interval, 0);
    assert.equal('lastRating' in payload.srs.k1, false);
    assert.equal(payload.accuracyHistory.length, 1);
    assert.equal(payload.customDecks.length, 1);
    assert.equal(payload.customDecks[0].cards.length, 1);
    assert.equal(Object.keys(payload.examGoal).length <= 10, true);
    assert.equal(payload.profile.displayName, 'Pembelajar N2');
    assert.equal(payload.profile.avatarColor, '#0284c7');
  });

  it('safely trims oldest verbose quizSessions if payload approaches 1 MiB Firestore cap', () => {
    const state = createDefaultState('2026-12-06');
    const bigAnswerText = 'あ'.repeat(400);
    state.quizSessions = Array.from({length: 50}, (_, idx) => ({
      id: `q_${idx}`,
      dataset: 'kanji' as const,
      scopeLabel: 'N2',
      mode: 'k2m' as const,
      correct: 10,
      total: 10,
      score: 100,
      completedAt: `2026-12-06T00:${String(idx).padStart(2, '0')}:00.000Z`,
      answers: Array.from({length: 12}, (__, aIdx) => ({
        no: aIdx + 1,
        itemId: `k${aIdx}`,
        k: '漢字',
        r: 'かんじ',
        m: bigAnswerText,
        model: 'k2m' as const,
        prompt: bigAnswerText,
        correctLabel: bigAnswerText,
        chosenLabel: bigAnswerText,
        isCorrect: true,
      })),
    }));

    const inspection = inspectProgressPayload(state);
    assert.equal(inspection.byteSize <= CLOUD_PAYLOAD_SAFE_MAX_BYTES, true);
    assert.equal(inspection.truncatedFields.includes('quizSessions'), true);
    assert.equal(inspection.payload.quizSessions.length >= 5, true);
    assert.equal(inspection.exceedsLimit, false);
  });

  it('aborts pushCloudProgress before Firestore when payload still exceeds CLOUD_PAYLOAD_MAX_BYTES after trimming quizSessions', async () => {
    const state = createDefaultState('2026-12-06');
    // Fill customDecks with >1 MiB of card content so trimming quizSessions cannot bring it under 1 MiB
    const hugeNote = 'あ'.repeat(1200);
    state.customDecks = Array.from({length: 50}, (_, dIdx) => ({
      id: `deck_${dIdx}`,
      name: `Deck ${dIdx}`,
      description: hugeNote,
      createdAt: '2026-12-06T00:00:00.000Z',
      cards: Array.from({length: 10}, (__, cIdx) => ({
        id: `c_${dIdx}_${cIdx}`,
        front: '漢字',
        reading: 'かんじ',
        meaning: hugeNote,
        createdAt: '2026-12-06T00:00:00.000Z',
      })),
    }));

    const inspection = inspectProgressPayload(state);
    assert.equal(inspection.byteSize > CLOUD_PAYLOAD_MAX_BYTES, true);
    assert.equal(inspection.exceedsLimit, true);

    await assert.rejects(
      () => pushCloudProgress('uid_oversize', state),
      (err: unknown) => {
        const msg = err instanceof Error ? err.message : String(err);
        assert.match(msg, /payload-exceeds-limit/);
        assert.match(msg, /Backup JSON/i);
        const formatted = formatSyncError(msg);
        assert.ok(formatted);
        assert.equal(formatted.diagnostic, 'payload-exceeds-limit');
        assert.match(formatted.hint, /Backup JSON/i);
        return true;
      }
    );
  });

  it('always flags and produces explicit user warnings when srs (>3000) or customDecks (>50) are truncated', () => {
    const state = createDefaultState('2026-12-06');
    for (let i = 0; i < 3005; i++) {
      state.srs[`k_${i}`] = {
        id: `k_${i}`,
        deck: 'kanji',
        reps: 1,
        interval: 1,
        ease: 2.5,
        lapses: 0,
        due: '2026-12-07',
        lastReviewed: '2026-12-06',
      };
    }
    state.customDecks = Array.from({length: 52}, (_, i) => ({
      id: `d_${i}`,
      name: `Deck ${i}`,
      description: '',
      createdAt: '2026-12-06T00:00:00.000Z',
      cards: [],
    }));

    const inspection = inspectProgressPayload(state);
    assert.equal(Object.keys(inspection.payload.srs).length, 3000);
    assert.equal(inspection.payload.customDecks.length, 50);
    assert.ok(inspection.truncatedFields.includes('srs'));
    assert.ok(inspection.truncatedFields.includes('customDecks'));

    const warning = buildCloudTruncationWarning(inspection);
    assert.ok(warning);
    assert.match(warning, /kartu SRS/i);
    assert.match(warning, /deck kustom/i);
    assert.match(warning, /Backup JSON/i);
  });

  it('preserves offline-marked mastered items when merging with existing cloud data on re-login', () => {
    const localOffline = createDefaultState('2026-12-06');
    localOffline.xp = 42;
    localOffline.masteredKanji = ['k1', 'k2', 'k3'];
    localOffline.profile = {displayName: 'Ziedna Bro', avatarColor: '#0284c7'};
    localOffline.syncMeta = patchSyncMeta(
      localOffline.syncMeta,
      {touch: ['mk:k1', 'mk:k2', 'mk:k3', 'profile']},
      1_796_500_000_000
    );

    const cloudExisting = createDefaultState('2026-12-01');
    cloudExisting.xp = 320;
    cloudExisting.masteredKanji = ['k1', 'k10', 'k11'];
    cloudExisting.masteredKotoba = ['w5'];
    cloudExisting.profile = {displayName: 'Ziedna Bro', avatarColor: '#0284c7'};

    const merged = mergeAppStates(localOffline, cloudExisting);
    assert.equal(merged.xp, 320);
    assert.deepEqual(
      [...merged.masteredKanji].sort(),
      ['k1', 'k10', 'k11', 'k2', 'k3']
    );
    assert.deepEqual(merged.masteredKotoba, ['w5']);

    const payload = buildMutableProgressPayload(merged);
    assert.equal(payload.profile.displayName, 'Ziedna Bro');
    assert.equal(payload.profile.avatarColor, '#0284c7');
  });
});

describe('cloudSync — formatSyncError diagnostics', () => {
  it('formats structured permission-denied FirestoreErrorInfo cleanly without leaking raw UID', () => {
    const raw = JSON.stringify({
      error: 'Missing or insufficient permissions.',
      operationType: 'update',
      path: 'users/abc123SECRETuid/progress/main',
      authInfo: {userId: 'abc123SECRETuid'},
    });
    const formatted = formatSyncError(raw);
    assert.ok(formatted);
    assert.match(formatted.summary, /Izin tulis\/baca/i);
    assert.equal(formatted.diagnostic, 'permission-denied · update users/{uid}/progress/main');
    assert.equal(formatted.diagnostic?.includes('abc123SECRETuid'), false);
  });

  it('formats offline/unavailable errors with Brave Shields guidance', () => {
    const raw = JSON.stringify({
      error: 'Failed to get document because the client is offline.',
      operationType: 'get',
      path: 'users/uid123',
      authInfo: {userId: 'uid123'},
    });
    const formatted = formatSyncError(raw);
    assert.ok(formatted);
    assert.match(formatted.summary, /Tidak dapat menjangkau/i);
    assert.match(formatted.hint, /Brave Shields/i);
    assert.equal(formatted.diagnostic, 'network/offline · get users/{uid}');
  });

  it('formats Firestore quota exceeded errors accurately', () => {
    const raw = JSON.stringify({
      error: 'Quota exceeded for quota metric Free daily write units per project.',
      operationType: 'update',
      path: 'users/uid123/progress/main',
    });
    const formatted = formatSyncError(raw);
    assert.ok(formatted);
    assert.match(formatted.summary, /Kuota harian Firestore/i);
    assert.match(formatted.hint, /Pacific/i);
  });

  it('returns null when syncError is null', () => {
    assert.equal(formatSyncError(null), null);
  });

  it('extracts embedded [diag: ...] codes cleanly into permission-denied detail', () => {
    const raw = JSON.stringify({
      error: 'Missing or insufficient permissions. [diag: legacy-extra-keys(oldTheme)]',
      operationType: 'update',
      path: 'users/uid123/progress/main',
    });
    const formatted = formatSyncError(raw);
    assert.ok(formatted);
    assert.equal(
      formatted.diagnostic,
      'permission-denied · update users/{uid}/progress/main · legacy-extra-keys(oldTheme)'
    );
  });
});

describe('cloudSync — Legacy cloud doc detection & rule diagnostics', () => {
  const fakeTimestamp = {
    seconds: 1700000000,
    nanoseconds: 0,
    toMillis: () => 1700000000000,
    toDate: () => new Date(1700000000000),
  };

  it('returns null for a valid existing cloud progress document', () => {
    const valid = {
      ownerId: 'uid123',
      version: 2,
      createdAt: fakeTimestamp,
      xp: 50,
    };
    assert.equal(detectLegacyCloudDocIssue(valid, 'uid123'), null);
  });

  it('detects legacy extra keys, missing or plain-map createdAt, bad version, and mismatched ownerId', () => {
    assert.match(
      detectLegacyCloudDocIssue(
        {ownerId: 'uid123', version: 2, createdAt: fakeTimestamp, oldField: true},
        'uid123'
      ) ?? '',
      /legacy-extra-keys\(oldField\)/
    );
    assert.equal(
      detectLegacyCloudDocIssue({ownerId: 'uid123', version: 2}, 'uid123'),
      'legacy-createdAt'
    );
    // Plain object without Timestamp methods fails `data.createdAt is timestamp` in Firestore Rules
    assert.equal(
      detectLegacyCloudDocIssue(
        {ownerId: 'uid123', version: 2, createdAt: {seconds: 1700000000, nanoseconds: 0}},
        'uid123'
      ),
      'legacy-createdAt'
    );
    assert.equal(
      detectLegacyCloudDocIssue({ownerId: 'uid123', version: 1, createdAt: fakeTimestamp}, 'uid123'),
      'legacy-version(1)'
    );
    assert.equal(
      detectLegacyCloudDocIssue({ownerId: 'other', version: 2, createdAt: fakeTimestamp}, 'uid123'),
      'legacy-ownerId'
    );
  });

  it('reports schema-ok-check-rules when both existing doc and payload satisfy all rules', () => {
    const state = createDefaultState('2026-12-06');
    const payload = buildMutableProgressPayload(state);
    const existing = {
      ownerId: 'uid123',
      version: 2,
      createdAt: fakeTimestamp,
    };
    assert.equal(diagnoseProgressRuleFailure(existing, payload, 'uid123'), 'schema-ok-check-rules');
  });

  it('omits optional compatibility keys cleanly without mutating the source payload', () => {
    const state = createDefaultState('2026-12-06');
    const payload = buildMutableProgressPayload(state);
    const withoutSyncMeta = omitPayloadKeys(payload as unknown as Record<string, unknown>, ['syncMeta']);
    assert.equal('syncMeta' in withoutSyncMeta, false);
    assert.equal('xp' in withoutSyncMeta, true);
    assert.equal('syncMeta' in payload, true);
  });

  it('computes minimal canonical delta between server snapshot and outgoing mutable fields', () => {
    const state = createDefaultState('2026-12-06');
    state.xp = 150;
    state.profile = {displayName: 'Ziedna Bro', avatarColor: '#0284c7'};
    const payload = buildMutableProgressPayload(state) as unknown as Record<string, unknown>;

    // Identical data with reversed nested key order produces empty delta (0 writes needed)
    const serverCopy: Record<string, unknown> = {
      ...payload,
      profile: {avatarColor: '#0284c7', displayName: 'Ziedna Bro'},
    };
    assert.deepEqual(diffMutableProgressFields(serverCopy, payload), {});

    // Changing only xp & masteredKanji sends ONLY those 2 keys instead of all 28
    const updatedState = {...state, xp: 175, masteredKanji: ['k1']};
    const nextPayload = buildMutableProgressPayload(updatedState) as unknown as Record<string, unknown>;
    const delta = diffMutableProgressFields(serverCopy, nextPayload);
    assert.deepEqual(Object.keys(delta).sort(), ['masteredKanji', 'xp']);
    assert.equal(delta.xp, 175);
    assert.deepEqual(delta.masteredKanji, ['k1']);
  });

  it('formats non-PII field shape summaries cleanly for diagnostics', () => {
    assert.equal(describeFieldShape(null), 'null');
    assert.equal(describeFieldShape(['k1', 'k2']), 'list:2:string/string');
    assert.equal(describeFieldShape({a: 1, b: 2}), 'map:2');
    assert.equal(describeFieldShape('hello'), 'str:5');
    assert.equal(describeFieldShape(42), 'int');
    assert.equal(describeFieldShape(2.5), 'flt');
  });
});

