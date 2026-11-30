import type {AppState, CategoryAccuracyEntry} from '../types';
import {addDays, toDateKey} from './srs';

export interface HeatmapCell {
  date: string;
  reviews: number;
  xp: number;
  level: 0 | 1 | 2 | 3 | 4;
}

/**
 * Generates an N-day activity heatmap series ending on `todayKey` (default 84 days = 12 weeks).
 */
export function buildActivityHeatmap(
  activity: AppState['activity'],
  days: number = 84,
  todayKey: string = toDateKey()
): HeatmapCell[] {
  const cells: HeatmapCell[] = [];
  const startKey = addDays(todayKey, -(days - 1));

  for (let i = 0; i < days; i++) {
    const date = addDays(startKey, i);
    const entry = activity[date];
    const reviews = entry ? entry.reviews : 0;
    const xp = entry ? entry.xp : 0;
    let level: 0 | 1 | 2 | 3 | 4 = 0;
    if (reviews >= 40 || xp >= 200) level = 4;
    else if (reviews >= 20 || xp >= 100) level = 3;
    else if (reviews >= 8 || xp >= 40) level = 2;
    else if (reviews > 0 || xp > 0) level = 1;
    cells.push({date, reviews, xp, level});
  }
  return cells;
}

export interface WeeklyReport {
  activeDays: number;
  totalReviews: number;
  totalNewCards: number;
  totalXp: number;
  totalQuizzes: number;
  prevWeekReviews: number;
  reviewsDeltaPct: number;
  weeklyDaysGoal: number;
  weeklyXpGoal: number;
  daysProgressPct: number;
  xpProgressPct: number;
}

export function buildWeeklyReport(
  state: AppState,
  todayKey: string = toDateKey()
): WeeklyReport {
  let activeDays = 0;
  let totalReviews = 0;
  let totalNewCards = 0;
  let totalXp = 0;
  let totalQuizzes = 0;
  let prevWeekReviews = 0;

  for (let i = 0; i < 7; i++) {
    const d = addDays(todayKey, -i);
    const a = state.activity[d];
    if (a && (a.reviews > 0 || a.xp > 0)) {
      activeDays += 1;
      totalReviews += a.reviews;
      totalNewCards += a.newCards;
      totalXp += a.xp;
      totalQuizzes += a.quizzes;
    }
    const prevD = addDays(todayKey, -(i + 7));
    const prevA = state.activity[prevD];
    if (prevA) prevWeekReviews += prevA.reviews;
  }

  const reviewsDeltaPct =
    prevWeekReviews > 0
      ? Math.round(((totalReviews - prevWeekReviews) / prevWeekReviews) * 100)
      : totalReviews > 0
        ? 100
        : 0;

  const weeklyDaysGoal = Math.max(1, state.examGoal.weeklyDaysGoal || 5);
  const weeklyXpGoal = Math.max(50, state.examGoal.weeklyXpGoal || 500);

  return {
    activeDays,
    totalReviews,
    totalNewCards,
    totalXp,
    totalQuizzes,
    prevWeekReviews,
    reviewsDeltaPct,
    weeklyDaysGoal,
    weeklyXpGoal,
    daysProgressPct: Math.min(100, Math.round((activeDays / weeklyDaysGoal) * 100)),
    xpProgressPct: Math.min(100, Math.round((totalXp / weeklyXpGoal) * 100)),
  };
}

export interface CategoryTrendPoint {
  date: string;
  accuracy: number;
  total: number;
}

export function buildCategoryAccuracySeries(
  history: readonly CategoryAccuracyEntry[],
  category: CategoryAccuracyEntry['category'] | 'all',
  limit: number = 10
): CategoryTrendPoint[] {
  const filtered =
    category === 'all' ? history : history.filter((h) => h.category === category);

  const byDate = new Map<string, {correct: number; total: number}>();
  for (const item of filtered) {
    const cur = byDate.get(item.date) || {correct: 0, total: 0};
    cur.correct += item.correct;
    cur.total += item.total;
    byDate.set(item.date, cur);
  }

  return Array.from(byDate.entries())
    .sort((a, b) => (a[0] < b[0] ? -1 : 1))
    .slice(-limit)
    .map(([date, v]) => ({
      date,
      accuracy: v.total > 0 ? Math.round((v.correct / v.total) * 100) : 0,
      total: v.total,
    }));
}

export interface CategorySummaryStat {
  category: CategoryAccuracyEntry['category'];
  label: string;
  accuracy: number;
  attempts: number;
}

export function summarizeCategoryAccuracy(
  history: readonly CategoryAccuracyEntry[]
): CategorySummaryStat[] {
  const labels: Record<CategoryAccuracyEntry['category'], string> = {
    kanji: 'Kosakata Kanji',
    kotoba: 'Kotoba',
    bunpou: 'Bunpou',
    dokkai: 'Dokkai',
    listening: 'Listening',
  };
  const cats: CategoryAccuracyEntry['category'][] = [
    'kanji',
    'kotoba',
    'bunpou',
    'dokkai',
    'listening',
  ];

  return cats.map((category) => {
    const rows = history.filter((h) => h.category === category);
    const correct = rows.reduce((s, r) => s + r.correct, 0);
    const total = rows.reduce((s, r) => s + r.total, 0);
    return {
      category,
      label: labels[category],
      accuracy: total > 0 ? Math.round((correct / total) * 100) : 0,
      attempts: total,
    };
  });
}
