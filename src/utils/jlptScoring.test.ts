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

  it('marks mini-length exams as indicative-only and suppresses passedEligible', () => {
    const mini = calculateJlptScore(
      {correct: 15, total: 15}, // 60, ±4.0/q
      {correct: 5, total: 5}, // 60, ±12.0/q
      {correct: 14, total: 14}, // 60, ±4.3/q
      'N2'
    );
    assert.equal(mini.scoringMethod, 'linear-estimate');
    assert.equal(mini.isIndicativeOnly, true);
    assert.equal(mini.passed, true);
    assert.equal(mini.passedEligible, false);
    assert.equal(mini.sectionSteps.lang, 4);
    assert.equal(mini.sectionSteps.reading, 12);
    assert.ok(mini.gradeLabel.includes('Indikatif'));
  });

  it('grants passedEligible when full-length thresholds and cutoffs are met', () => {
    const full = calculateJlptScore(
      {correct: 28, total: 40}, // 42, ±1.5/q
      {correct: 8, total: 12}, // 40, ±5.0/q
      {correct: 16, total: 24}, // 40, ±2.5/q
      'N2'
    );
    assert.equal(full.isIndicativeOnly, false);
    assert.equal(full.passedEligible, true);
    assert.equal(full.sectionSteps.lang, 1.5);
    assert.equal(full.sectionSteps.reading, 5);
    assert.equal(full.sectionSteps.listening, 2.5);
  });

  it('scores 120-point written-only mock exam with >= 60 total and >= 19 per section', () => {
    const pass = calculateWrittenMockScore({correct: 28, total: 40}, {correct: 7, total: 11}, 'N2');
    assert.equal(pass.langScore, 42);
    assert.equal(pass.readingScore, 38);
    assert.equal(pass.totalScore, 80);
    assert.equal(pass.maxTotal, 120);
    assert.equal(pass.passed, true);
    assert.equal(pass.isIndicativeOnly, false);
    assert.equal(pass.passedEligible, true);

    const failCutoff = calculateWrittenMockScore({correct: 40, total: 40}, {correct: 2, total: 11}, 'N2');
    assert.equal(failCutoff.readingPassed, false);
    assert.equal(failCutoff.passed, false);
    assert.equal(failCutoff.passedEligible, false);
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
      lastMock: {totalScore: 108, mode: 'full'},
      todayKey: '2026-11-30',
    });

    assert.equal(plan.daysRemaining, 90);
    assert.equal(plan.remainingItems, 600);
    assert.ok(plan.recommendedDailyNew >= 5 && plan.recommendedDailyNew <= 45);
    assert.ok(plan.readinessPct !== null && plan.readinessPct > 0 && plan.readinessPct <= 100);
    assert.ok(plan.priorityFocus.some((f) => f.includes('Kotoba N2') || f.includes('Bunpou N2')));
  });

  it('normalizes written mock (120/120) identically to full mock (180/180) and flags listening caveat', () => {
    const baseGoal = {
      targetLevel: 'N2' as const,
      examDate: '2027-02-28',
      dailyCardGoal: 25,
      newCardsPerDay: 15,
      weeklyDaysGoal: 5,
      weeklyXpGoal: 500,
    };
    const diag = {
      date: '2026-11-30',
      totalCorrect: 24,
      totalQuestions: 24,
      byCategory: {
        n3k: {correct: 4, total: 4},
        n3v: {correct: 4, total: 4},
        n3g: {correct: 4, total: 4},
        n2k: {correct: 4, total: 4},
        n2v: {correct: 4, total: 4},
        n2g: {correct: 4, total: 4},
      },
      weakTags: [],
    };

    const writtenPerfect = computeAutoStudyPlan({
      examGoal: baseGoal,
      totalCurriculumItems: 800,
      masteredCount: 800,
      dueTodayCount: 0,
      lastDiagnostic: diag,
      lastMock: {totalScore: 120, mode: 'written'},
      todayKey: '2026-11-30',
    });
    const fullPerfect = computeAutoStudyPlan({
      examGoal: baseGoal,
      totalCurriculumItems: 800,
      masteredCount: 800,
      dueTodayCount: 0,
      lastDiagnostic: diag,
      lastMock: {totalScore: 180, mode: 'full'},
      todayKey: '2026-11-30',
    });

    assert.equal(writtenPerfect.readinessPct, 100);
    assert.equal(fullPerfect.readinessPct, 100);
    assert.equal(writtenPerfect.readinessLabel, 'Progres Sangat Baik');
    assert.ok(writtenPerfect.readinessNote?.includes('listening'));
    assert.equal(fullPerfect.readinessNote, null);
  });

  it('returns null readiness ("Belum cukup data") for brand-new account instead of fake 30%', () => {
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
      masteredCount: 0,
      dueTodayCount: 0,
      lastDiagnostic: null,
      lastMock: null,
      todayKey: '2026-11-30',
    });

    assert.equal(plan.readinessPct, null);
    assert.equal(plan.readinessLabel, 'Belum cukup data');
    assert.ok(plan.readinessNote);
  });

  it('computes weighted readiness without injecting fake 0.5 mock score when only diagnostic exists', () => {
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
      masteredCount: 0,
      dueTodayCount: 0,
      lastDiagnostic: {
        date: '2026-11-30',
        totalCorrect: 0,
        totalQuestions: 24,
        byCategory: {
          n3k: {correct: 0, total: 4},
          n3v: {correct: 0, total: 4},
          n3g: {correct: 0, total: 4},
          n2k: {correct: 0, total: 4},
          n2v: {correct: 0, total: 4},
          n2g: {correct: 0, total: 4},
        },
        weakTags: [],
      },
      lastMock: null,
      todayKey: '2026-11-30',
    });

    assert.equal(plan.readinessPct, 0);
    assert.equal(plan.readinessLabel, 'Tahap Awal');
  });
});
