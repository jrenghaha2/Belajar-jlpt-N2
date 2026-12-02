import {describe, it} from 'node:test';
import assert from 'node:assert/strict';
import {
  LEECH_THRESHOLD,
  applyIntervalJitter,
  buildDueQueue,
  getIsoWeekKey,
  isLeechCard,
  isStreakFreezeAvailable,
  scheduleSrsCard,
  updateStreakWithFreeze,
} from './srs.ts';

describe('SM-2 SRS scheduler, interval jitter & leech handling', () => {
  it('progresses intervals across again/hard/good/easy ratings', () => {
    const today = '2026-11-30';
    const c1 = scheduleSrsCard(undefined, 'k1', 'kanji', 'good', today);
    assert.equal(c1.reps, 1);
    assert.equal(c1.interval, 1);
    assert.equal(c1.due, '2026-12-01');
    assert.ok(typeof c1.updatedAt === 'number' && c1.updatedAt > 0);

    const c2 = scheduleSrsCard(c1, 'k1', 'kanji', 'good', '2026-12-01');
    assert.equal(c2.reps, 2);
    assert.equal(c2.interval, 3);
    assert.equal(c2.due, '2026-12-04');

    const c3 = scheduleSrsCard(c2, 'k1', 'kanji', 'easy', '2026-12-04');
    assert.ok(c3.interval > c2.interval);
    assert.ok(c3.ease > c2.ease);

    const lapse = scheduleSrsCard(c3, 'k1', 'kanji', 'again', '2026-12-12');
    assert.equal(lapse.reps, 0);
    assert.equal(lapse.interval, 1);
    assert.equal(lapse.lapses, 1);
    assert.ok(lapse.ease < c3.ease);
  });

  it('applies deterministic ±5% jitter only for intervals >= 4 days to spread review spikes', () => {
    // No jitter below 4 days
    assert.equal(applyIntervalJitter(1, 'k1_2026-12-01'), 1);
    assert.equal(applyIntervalJitter(3, 'k1_2026-12-01'), 3);

    // Deterministic for same seed
    const j1 = applyIntervalJitter(20, 'k42_2026-12-01_good');
    const j2 = applyIntervalJitter(20, 'k42_2026-12-01_good');
    assert.equal(j1, j2);

    // Bounded within ±5% (min ±1 day for interval >= 7) across many seeds
    const observed = new Set<number>();
    for (let i = 0; i < 60; i++) {
      const val = applyIntervalJitter(20, `card_${i}_2026-12-01`);
      assert.ok(val >= 19 && val <= 21, `Expected 19..21 for interval 20, got ${val}`);
      observed.add(val);
    }
    assert.ok(observed.size >= 2, 'Jitter should vary across different card seeds');
  });

  it('detects leech cards at LEECH_THRESHOLD lapses and excludes suspended cards from due queue', () => {
    const today = '2026-11-30';
    const allIds = ['k1', 'k2', 'k3', 'k4', 'k5', 'k6'];
    const srsMap = {
      k1: {
        id: 'k1',
        deck: 'kanji' as const,
        reps: 2,
        interval: 3,
        ease: 2.5,
        lapses: 0,
        due: '2026-12-05',
        lastReviewed: '2026-11-29',
      },
      k2: {
        id: 'k2',
        deck: 'kanji' as const,
        reps: 1,
        interval: 1,
        ease: 1.5,
        lapses: LEECH_THRESHOLD,
        due: '2026-11-28',
        lastReviewed: '2026-11-27',
      },
      k3: {
        id: 'k3',
        deck: 'kanji' as const,
        reps: 1,
        interval: 1,
        ease: 2.0,
        lapses: 5,
        due: '2026-11-30',
        lastReviewed: '2026-11-29',
        suspended: true,
      },
    };

    assert.equal(isLeechCard(srsMap.k1), false);
    assert.equal(isLeechCard(srsMap.k2), true);
    assert.equal(isLeechCard(srsMap.k3), true);

    const q = buildDueQueue(allIds, srsMap, today, 5, 3);
    assert.deepEqual(q.dueIds, ['k2']);
    assert.deepEqual(q.suspendedIds, ['k3']);
    assert.deepEqual(q.leechIds, ['k2', 'k3']);
    assert.equal(q.remainingNewAllowance, 2);
    assert.deepEqual(q.newIds, ['k4', 'k5']);
    assert.deepEqual(q.queue, ['k2', 'k4', 'k5']);
  });
});

describe('Weekly Streak Freeze', () => {
  it('allows exactly 1 missed day per ISO week without resetting streak', () => {
    const r1 = updateStreakWithFreeze(
      {streak: 6, bestStreak: 6, lastStudyDate: '2026-11-30', lastFreezeUsedWeek: '', freezeCountUsed: 0},
      '2026-12-02'
    );
    assert.equal(r1.streak, 7);
    assert.equal(r1.usedFreezeNow, true);
    assert.equal(r1.freezeCountUsed, 1);
    assert.equal(r1.lastFreezeUsedWeek, getIsoWeekKey('2026-12-02'));
    assert.equal(isStreakFreezeAvailable(r1.lastFreezeUsedWeek, '2026-12-03'), false);

    const r2 = updateStreakWithFreeze(r1, '2026-12-04');
    assert.equal(r2.streak, 1);
    assert.equal(r2.usedFreezeNow, false);
    assert.equal(r2.bestStreak, 7);

    assert.equal(isStreakFreezeAvailable(r1.lastFreezeUsedWeek, '2026-12-09'), true);
  });
});
