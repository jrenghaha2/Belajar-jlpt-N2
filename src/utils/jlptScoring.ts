import type {DiagnosticResult, ExamGoal, JlptLevel} from '../types';
import {diffDays, toDateKey} from './srs';

export interface MockSectionRaw {
  correct: number;
  total: number;
}

export interface JlptScoreBreakdown {
  langScore: number; // 0-60
  readingScore: number; // 0-60
  listeningScore: number; // 0-60
  totalScore: number; // 0-180
  langPassed: boolean; // >= 19
  readingPassed: boolean; // >= 19
  listeningPassed: boolean; // >= 19
  totalPassed: boolean; // >= 90 for N2, >= 95 for N3
  passed: boolean;
  passThreshold: number;
  sectionalThreshold: number;
  gradeLabel: string;
}

/**
 * Computes official JLPT scaled scores:
 * - Each of 3 sections scaled 0–60
 * - Total 0–180
 * - Pass requires: total >= 90 (N2) or >= 95 (N3), AND each section >= 19/60
 */
export function calculateJlptScore(
  lang: MockSectionRaw,
  reading: MockSectionRaw,
  listening: MockSectionRaw,
  level: JlptLevel = 'N2'
): JlptScoreBreakdown {
  const scale = (s: MockSectionRaw): number => {
    if (s.total <= 0) return 0;
    return Math.round((Math.max(0, Math.min(s.correct, s.total)) / s.total) * 60);
  };

  const langScore = scale(lang);
  const readingScore = scale(reading);
  const listeningScore = scale(listening);
  const totalScore = langScore + readingScore + listeningScore;

  const sectionalThreshold = 19;
  const passThreshold = level === 'N2' ? 90 : 95;

  const langPassed = langScore >= sectionalThreshold;
  const readingPassed = readingScore >= sectionalThreshold;
  const listeningPassed = listeningScore >= sectionalThreshold;
  const totalPassed = totalScore >= passThreshold;
  const passed = langPassed && readingPassed && listeningPassed && totalPassed;

  let gradeLabel = 'Perlu Penguatan';
  if (passed && totalScore >= 145) gradeLabel = 'Sangat Kuat (Lulus Nyaman)';
  else if (passed && totalScore >= 115) gradeLabel = 'Siap Ujian (Lulus Mantap)';
  else if (passed) gradeLabel = 'Lulus (Batas Aman)';
  else if (totalPassed && !(langPassed && readingPassed && listeningPassed)) {
    gradeLabel = 'Skor Total Cukup, Ada Bagian < 19';
  }

  return {
    langScore,
    readingScore,
    listeningScore,
    totalScore,
    langPassed,
    readingPassed,
    listeningPassed,
    totalPassed,
    passed,
    passThreshold,
    sectionalThreshold,
    gradeLabel,
  };
}

/**
 * Computes written-only JLPT mock score (Language Knowledge 0-60 + Reading 0-60 = 120 total)
 * without TTS robot listening audio.
 * Pass requires: total >= 60/120 (N2) or >= 64/120 (N3), AND each section >= 19/60.
 */
export function calculateWrittenMockScore(
  lang: MockSectionRaw,
  reading: MockSectionRaw,
  level: JlptLevel = 'N2'
): JlptScoreBreakdown & {maxTotal: number} {
  const scale = (s: MockSectionRaw): number => {
    if (s.total <= 0) return 0;
    return Math.round((Math.max(0, Math.min(s.correct, s.total)) / s.total) * 60);
  };

  const langScore = scale(lang);
  const readingScore = scale(reading);
  const totalScore = langScore + readingScore;
  const maxTotal = 120;
  const sectionalThreshold = 19;
  const passThreshold = level === 'N2' ? 60 : 64;

  const langPassed = langScore >= sectionalThreshold;
  const readingPassed = readingScore >= sectionalThreshold;
  const totalPassed = totalScore >= passThreshold;
  const passed = langPassed && readingPassed && totalPassed;

  let gradeLabel = 'Perlu Penguatan';
  if (passed && totalScore >= 98) gradeLabel = 'Sangat Kuat (Lulus Nyaman)';
  else if (passed && totalScore >= 78) gradeLabel = 'Siap Ujian (Lulus Mantap)';
  else if (passed) gradeLabel = 'Lulus (Batas Aman)';
  else if (totalPassed && !(langPassed && readingPassed)) {
    gradeLabel = 'Skor Total Cukup, Ada Bagian < 19';
  }

  return {
    langScore,
    readingScore,
    listeningScore: 0,
    totalScore,
    maxTotal,
    langPassed,
    readingPassed,
    listeningPassed: true,
    totalPassed,
    passed,
    passThreshold,
    sectionalThreshold,
    gradeLabel,
  };
}

export interface StudyPlanSummary {
  daysRemaining: number;
  remainingItems: number;
  recommendedDailyNew: number;
  recommendedDailyReviews: number;
  readinessPct: number;
  readinessLabel: string;
  priorityFocus: string[];
}

/**
 * Computes an automatic daily study plan & JLPT readiness prediction from:
 * - target exam date & level
 * - total curriculum items vs already mastered/reviewed items
 * - diagnostic accuracy (if available)
 */
export function computeAutoStudyPlan(params: {
  examGoal: ExamGoal;
  totalCurriculumItems: number;
  masteredCount: number;
  dueTodayCount: number;
  lastDiagnostic: DiagnosticResult | null;
  lastMockScore: number | null;
  todayKey?: string;
}): StudyPlanSummary {
  const todayKey = params.todayKey ?? toDateKey();
  const rawDays = diffDays(todayKey, params.examGoal.examDate);
  const daysRemaining = Math.max(1, rawDays);

  const remainingItems = Math.max(0, params.totalCurriculumItems - params.masteredCount);
  // Aim to finish covering new material with a 14-day review buffer before the exam
  const effectiveLearningDays = Math.max(7, daysRemaining - Math.min(14, Math.floor(daysRemaining * 0.2)));
  const recommendedDailyNew = Math.min(
    45,
    Math.max(5, Math.ceil(remainingItems / effectiveLearningDays))
  );
  const recommendedDailyReviews = Math.max(
    params.dueTodayCount,
    Math.round(recommendedDailyNew * 2.2)
  );

  const coverageRatio =
    params.totalCurriculumItems > 0
      ? Math.min(1, params.masteredCount / params.totalCurriculumItems)
      : 0;

  let diagRatio = 0.5;
  const priorityFocus: string[] = [];

  if (params.lastDiagnostic && params.lastDiagnostic.totalQuestions > 0) {
    diagRatio = params.lastDiagnostic.totalCorrect / params.lastDiagnostic.totalQuestions;
    const catNames: Record<string, string> = {
      n3k: 'Kanji N3',
      n3v: 'Kotoba N3',
      n3g: 'Bunpou N3',
      n2k: 'Kanji N2',
      n2v: 'Kotoba N2',
      n2g: 'Bunpou N2',
    };
    const entries = Object.entries(params.lastDiagnostic.byCategory)
      .filter(([, v]) => v.total > 0)
      .map(([k, v]) => ({key: k, label: catNames[k] || k, acc: v.correct / v.total}))
      .sort((a, b) => a.acc - b.acc);

    for (const item of entries.slice(0, 2)) {
      if (item.acc < 0.75) {
        priorityFocus.push(`${item.label} (${Math.round(item.acc * 100)}%)`);
      }
    }
  } else {
    priorityFocus.push('Ambil Tes Diagnostik untuk pemetaan kelemahan');
  }

  const mockRatio =
    params.lastMockScore !== null ? Math.min(1, params.lastMockScore / 180) : diagRatio;

  const readinessPct = Math.round(
    (coverageRatio * 0.4 + diagRatio * 0.3 + mockRatio * 0.3) * 100
  );

  let readinessLabel = 'Tahap Fondasi';
  if (readinessPct >= 80) readinessLabel = 'Siap Lulus Tinggi';
  else if (readinessPct >= 62) readinessLabel = 'Jalur Tepat';
  else if (readinessPct >= 40) readinessLabel = 'Berkembang';

  return {
    daysRemaining,
    remainingItems,
    recommendedDailyNew,
    recommendedDailyReviews,
    readinessPct,
    readinessLabel,
    priorityFocus: priorityFocus.length > 0 ? priorityFocus : ['Pertahankan ritme review SRS harian'],
  };
}
