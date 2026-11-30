import {describe, it} from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDueQueue,
  getIsoWeekKey,
  isStreakFreezeAvailable,
  scheduleSrsCard,
  updateStreakWithFreeze,
} from './srs.ts';

describe('SM-2 SRS scheduler', () => {
  it('progresses intervals across again/hard/good/easy ratings', () => {
    const today = '2026-11-30';
    const c1 = scheduleSrsCard(undefined, 'k1', 'kanji', 'good', today);
    assert.equal(c1.reps, 1);
    assert.equal(c1.interval, 1);
    assert.equal(c1.due, '2026-12-01');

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

  it('builds due-today queue prioritizing oldest due cards and capping new cards per day', () => {
    const today = '2026-11-30';
    const allIds = ['k1', 'k2', 'k3', 'k4', 'k5', 'k6'];
    const srsMap = {
      k1: {id: 'k1', deck: 'kanji' as const, reps: 2, interval: 3, ease: 2.5, lapses: 0, due: '2026-12-05', lastReviewed: '2026-11-29'},
      k2: {id: 'k2', deck: 'kanji' as const, reps: 1, interval: 1, ease: 2.3, lapses: 1, due: '2026-11-28', lastReviewed: '2026-11-27'},
      k3: {id: 'k3', deck: 'kanji' as const, reps: 1, interval: 1, ease: 2.5, lapses: 0, due: '2026-11-30', lastReviewed: '2026-11-29'},
    };

    const q = buildDueQueue(allIds, srsMap, today, 5, 3);
    assert.deepEqual(q.dueIds, ['k2', 'k3']);
    assert.equal(q.remainingNewAllowance, 2);
    assert.deepEqual(q.newIds, ['k4', 'k5']);
    assert.deepEqual(q.queue, ['k2', 'k3', 'k4', 'k5']);
  });
});

describe('Weekly Streak Freeze', () => {
  it('allows exactly 1 missed day per ISO week without resetting streak', () => {
    // Miss 1 day (gap = 2 days): 2026-11-30 -> 2026-12-02 (same ISO week)
    const r1 = updateStreakWithFreeze(
      {streak: 6, bestStreak: 6, lastStudyDate: '2026-11-30', lastFreezeUsedWeek: '', freezeCountUsed: 0},
      '2026-12-02'
    );
    assert.equal(r1.streak, 7);
    assert.equal(r1.usedFreezeNow, true);
    assert.equal(r1.freezeCountUsed, 1);
    assert.equal(r1.lastFreezeUsedWeek, getIsoWeekKey('2026-12-02'));
    assert.equal(isStreakFreezeAvailable(r1.lastFreezeUsedWeek, '2026-12-03'), false);

    // Miss another day within the SAME ISO week: streak resets to 1
    const r2 = updateStreakWithFreeze(r1, '2026-12-04');
    assert.equal(r2.streak, 1);
    assert.equal(r2.usedFreezeNow, false);
    assert.equal(r2.bestStreak, 7);

    // Next ISO week freeze becomes available again
    assert.equal(isStreakFreezeAvailable(r1.lastFreezeUsedWeek, '2026-12-09'), true);
  });
});
