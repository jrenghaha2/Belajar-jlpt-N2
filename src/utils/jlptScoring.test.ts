import {describe, it} from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateJlptScore,
  calculateWrittenMockScore,
  computeAutoStudyPlan,
} from './jlptScoring.ts';

describe('JLPT N2 scaled scoring (0-60 per section, 180 total & 120 written)', () => {
  it('passes when total >= 90 and every section >= 19', () => {
    const res = calculateJlptScore(
      {correct: 14, total: 20}, // 42
      {correct: 6, total: 10}, // 36
      {correct: 4, total: 10}, // 24
      'N2'
    );
    assert.equal(res.langScore, 42);
    assert.equal(res.readingScore, 36);
    assert.equal(res.listeningScore, 24);
    assert.equal(res.totalScore, 102);
    assert.equal(res.passed, true);
  });

  it('fails if total >= 90 but one section falls below 19/60 (sectional cutoff)', () => {
    const res = calculateJlptScore(
      {correct: 20, total: 20}, // 60
      {correct: 9, total: 10}, // 54
      {correct: 2, total: 10}, // 12 (< 19)
      'N2'
    );
    assert.equal(res.totalScore, 126);
    assert.equal(res.totalPassed, true);
    assert.equal(res.listeningPassed, false);
    assert.equal(res.passed, false);
  });

  it('scores 120-point written-only mock exam with >= 60 total and >= 19 per section', () => {
    const pass = calculateWrittenMockScore({correct: 12, total: 18}, {correct: 6, total: 10}, 'N2');
    assert.equal(pass.langScore, 40);
    assert.equal(pass.readingScore, 36);
    assert.equal(pass.totalScore, 76);
    assert.equal(pass.maxTotal, 120);
    assert.equal(pass.passed, true);

    const failCutoff = calculateWrittenMockScore({correct: 18, total: 18}, {correct: 2, total: 10}, 'N2');
    assert.equal(failCutoff.totalScore, 72);
    assert.equal(failCutoff.readingPassed, false);
    assert.equal(failCutoff.passed, false);
  });
});

describe('Exam goal & auto study plan calculator', () => {
  it('computes countdown, daily quota, and priority focus from diagnostic results', () => {
    const plan = computeAutoStudyPlan({
      examGoal: {
        targetLevel: 'N2',
        examDate: '2027-02-28',
        dailyCardGoal: 25,
        newCardsPerDay: 15,
        weeklyDaysGoal: 5,
        weeklyXpGoal: 500,
      },
      totalCurriculumItems: 800,
      masteredCount: 200,
      dueTodayCount: 18,
      lastDiagnostic: {
        date: '2026-11-30',
        totalCorrect: 14,
        totalQuestions: 24,
        byCategory: {
          n3k: {correct: 4, total: 4},
          n3v: {correct: 3, total: 4},
          n3g: {correct: 3, total: 4},
          n2k: {correct: 2, total: 4},
          n2v: {correct: 1, total: 4},
          n2g: {correct: 1, total: 4},
        },
        weakTags: [],
      },
      lastMockScore: 108,
      todayKey: '2026-11-30',
    });

    assert.equal(plan.daysRemaining, 90);
    assert.equal(plan.remainingItems, 600);
    assert.ok(plan.recommendedDailyNew >= 5 && plan.recommendedDailyNew <= 45);
    assert.ok(plan.readinessPct > 0 && plan.readinessPct <= 100);
    assert.ok(plan.priorityFocus.some((f) => f.includes('Kotoba N2') || f.includes('Bunpou N2')));
  });
});
