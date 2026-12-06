import React, {useMemo, useState} from 'react';
import {Award, Bell, BellRing, Flame, ShieldCheck, Trash2, TrendingUp} from 'lucide-react';
import type {AppState, CategoryAccuracyEntry, ExamGoal, ReminderSettings} from '../types';
import {
  buildActivityHeatmap,
  buildCategoryAccuracySeries,
  buildWeeklyReport,
  summarizeCategoryAccuracy,
} from '../utils/analytics';
import {isStreakFreezeAvailable, toDateKey} from '../utils/srs';

export function ProgressAnalyticsView({
  state,
  onUpdateExamGoal,
  onUpdateReminder,
  onResetProgress,
  notify,
}: {
  state: AppState;
  onUpdateExamGoal: (patch: Partial<ExamGoal>) => void;
  onUpdateReminder: (patch: Partial<ReminderSettings>) => void;
  onResetProgress: () => void;
  notify: (msg: string, tone?: 'info' | 'success' | 'error') => void;
}) {
  const [chartCat, setChartCat] = useState<'all' | CategoryAccuracyEntry['category']>('all');
  const [confirmReset, setConfirmReset] = useState(false);

  const todayKey = toDateKey();
  const heatmap = useMemo(() => buildActivityHeatmap(state.activity, 84, todayKey), [state.activity, todayKey]);
  const weekly = useMemo(() => buildWeeklyReport(state, todayKey), [state, todayKey]);
  const catSummaries = useMemo(
    () => summarizeCategoryAccuracy(state.accuracyHistory),
    [state.accuracyHistory]
  );
  const trendSeries = useMemo(
    () => buildCategoryAccuracySeries(state.accuracyHistory, chartCat, 10),
    [state.accuracyHistory, chartCat]
  );
  const freezeAvailable = isStreakFreezeAvailable(state.lastFreezeUsedWeek, todayKey);

  const enableReminder = async (checked: boolean) => {
    if (checked && typeof Notification !== 'undefined' && Notification.permission === 'default') {
      try {
        await Notification.requestPermission();
      } catch {
        // Fallback to in-app notification toast
      }
    }
    onUpdateReminder({enabled: checked});
    notify(
      checked
        ? `Pengingat belajar diaktifkan pukul ${state.reminder.time}.`
        : 'Pengingat belajar dimatikan.',
      'info'
    );
  };

  const testReminder = () => {
    const msg = 'Saatnya menyelesaikan antrean SRS JLPT N2 hari ini di N2 Jago!';
    if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      new Notification('Pengingat Belajar N2 Jago', {body: msg, icon: '/pwa-192x192.png'});
      notify('Notifikasi uji coba dikirim ke browser.', 'success');
    } else {
      notify(msg, 'info');
    }
  };

  const levelColors = [
    'bg-slate-100 dark:bg-slate-800',
    'bg-sky-200 dark:bg-sky-900',
    'bg-sky-400 dark:bg-sky-700',
    'bg-sky-600 dark:bg-sky-500',
    'bg-emerald-600 dark:bg-emerald-400',
  ];

  return (
    <div className="space-y-5">
      {/* Personal Records & Weekly Target (No Fake Leaderboard!) */}
      <section className="grid gap-4 lg:grid-cols-12">
        <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Award className="h-4.5 w-4.5 text-sky-600" />
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Rekor Pribadi &amp; Target Mingguan
              </h2>
            </div>
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              100% Data Nyata Kamu
            </span>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4 tabular">
            <div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-800/60">
              <div className="text-xl font-extrabold text-slate-900 dark:text-white">
                {state.xp.toLocaleString('id-ID')}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Total XP</div>
            </div>
            <div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-800/60">
              <div className="text-xl font-extrabold text-amber-600 dark:text-amber-400">
                {state.bestStreak}h
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Rekor Streak</div>
            </div>
            <div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-800/60">
              <div className="text-xl font-extrabold text-emerald-600 dark:text-emerald-400">
                {state.records.bestMockScore} pt
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Rekor Mock Exam</div>
            </div>
            <div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-800/60">
              <div className="text-xl font-extrabold text-sky-600 dark:text-sky-400">
                {state.records.bestDailyReviews}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Review / Hari Max</div>
            </div>
          </div>

          {/* Weekly Goals with editable targets */}
          <div className="mt-5 grid gap-4 border-t border-slate-100 pt-4 sm:grid-cols-2 dark:border-slate-800">
            <div>
              <div className="flex items-center justify-between text-xs tabular">
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  Hari Aktif Minggu Ini
                </span>
                <span className="font-bold text-slate-900 dark:text-white">
                  {weekly.activeDays} / {weekly.weeklyDaysGoal} hari
                </span>
              </div>
              <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                <div
                  className="h-full rounded-full bg-emerald-600"
                  style={{width: `${weekly.daysProgressPct}%`}}
                />
              </div>
              <div className="mt-2 flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                <span>Target hari/minggu:</span>
                <select
                  aria-label="Target hari aktif per minggu"
                  value={state.examGoal.weeklyDaysGoal}
                  onChange={(e) => onUpdateExamGoal({weeklyDaysGoal: Number(e.target.value)})}
                  className="rounded border border-slate-200 bg-white px-1.5 py-0.5 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  {[3, 4, 5, 6, 7].map((d) => (
                    <option key={d} value={d}>
                      {d} hari
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between text-xs tabular">
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  Target XP Minggu Ini
                </span>
                <span className="font-bold text-slate-900 dark:text-white">
                  {weekly.totalXp} / {weekly.weeklyXpGoal} XP
                </span>
              </div>
              <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                <div
                  className="h-full rounded-full bg-sky-600"
                  style={{width: `${weekly.xpProgressPct}%`}}
                />
              </div>
              <div className="mt-2 flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                <span>Target XP/minggu:</span>
                <select
                  aria-label="Target XP per minggu"
                  value={state.examGoal.weeklyXpGoal}
                  onChange={(e) => onUpdateExamGoal({weeklyXpGoal: Number(e.target.value)})}
                  className="rounded border border-slate-200 bg-white px-1.5 py-0.5 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  {[250, 500, 750, 1000, 1500].map((xp) => (
                    <option key={xp} value={xp}>
                      {xp} XP
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        </div>

        {/* Weekly Report + Streak Freeze */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-5 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">Laporan 7 Hari Terakhir</h3>
          <div className="mt-3 space-y-2.5 text-xs tabular">
            <div className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 dark:bg-slate-800/60">
              <span className="text-slate-600 dark:text-slate-400">Total Review Kartu</span>
              <span className="font-bold text-slate-900 dark:text-white">
                {weekly.totalReviews}{' '}
                <span
                  className={
                    weekly.reviewsDeltaPct >= 0 ? 'text-emerald-600' : 'text-rose-600'
                  }
                >
                  ({weekly.reviewsDeltaPct >= 0 ? '+' : ''}
                  {weekly.reviewsDeltaPct}% vs pekan lalu)
                </span>
              </span>
            </div>
            <div className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 dark:bg-slate-800/60">
              <span className="text-slate-600 dark:text-slate-400">Kartu Baru Dipelajari</span>
              <span className="font-bold text-slate-900 dark:text-white">
                {weekly.totalNewCards} kartu
              </span>
            </div>
            <div className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 dark:bg-slate-800/60">
              <span className="text-slate-600 dark:text-slate-400">Sesi Kuis / Ujian</span>
              <span className="font-bold text-slate-900 dark:text-white">
                {weekly.totalQuizzes} sesi
              </span>
            </div>
          </div>

          <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-slate-200 p-3 text-xs dark:border-slate-800">
            <ShieldCheck
              className={`mt-0.5 h-4 w-4 shrink-0 ${
                freezeAvailable ? 'text-emerald-600' : 'text-amber-500'
              }`}
            />
            <div>
              <div className="flex items-center gap-1.5 font-bold text-slate-900 dark:text-white">
                <span>Streak Freeze (1 Hari Ampun / Minggu)</span>
                <Flame className="h-3.5 w-3.5 text-amber-500" />
              </div>
              <p className="mt-0.5 text-slate-600 dark:text-slate-400">
                {freezeAvailable
                  ? 'Aktif & siap digunakan otomatis jika kamu terlewat 1 hari belajar minggu ini.'
                  : 'Freeze minggu ini sudah terpakai dan akan terisi ulang pada Senin depan.'}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Activity Heatmap (12 Weeks = 84 Days) */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Heatmap Aktivitas Belajar (12 Minggu Terakhir)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Intensitas harian berdasarkan jumlah review SRS &amp; XP
            </p>
          </div>
          <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
            <span>Sedikit</span>
            {levelColors.map((cls, i) => (
              <span key={i} className={`h-3 w-3 rounded-xs ${cls}`} />
            ))}
            <span>Tinggi</span>
          </div>
        </div>

        <div className="mt-4 overflow-x-auto pb-1">
          <div className="grid min-w-[540px] grid-flow-col grid-rows-7 gap-1.5">
            {heatmap.map((cell) => (
              <div
                key={cell.date}
                title={`${cell.date}: ${cell.reviews} review · ${cell.xp} XP`}
                className={`h-4 w-4 rounded-xs ${levelColors[cell.level]}`}
              />
            ))}
          </div>
        </div>
      </section>

      {/* Accuracy by Category Over Time Chart + Category Breakdown */}
      <section className="grid gap-4 lg:grid-cols-12">
        <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-sky-600" />
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Tren Akurasi dari Waktu ke Waktu
              </h3>
            </div>
            <select
              aria-label="Filter kategori grafik akurasi"
              value={chartCat}
              onChange={(e) =>
                setChartCat(e.target.value as 'all' | CategoryAccuracyEntry['category'])
              }
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <option value="all">Semua Kategori</option>
              <option value="kanji">Kosakata Kanji</option>
              <option value="kotoba">Kotoba</option>
              <option value="bunpou">Bunpou</option>
              <option value="dokkai">Dokkai</option>
            </select>
          </div>

          {trendSeries.length === 0 ? (
            <div className="mt-6 rounded-lg border border-dashed border-slate-200 py-10 text-center text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
              Selesaikan kuis atau Dokkai untuk melihat grafik tren akurasi harianmu.
            </div>
          ) : (
            <div className="mt-4">
              <svg viewBox="0 0 420 150" className="h-40 w-full" role="img" aria-label="Grafik akurasi per waktu">
                {[0, 50, 100].map((v) => {
                  const y = 125 - v * 1.05;
                  return (
                    <g key={v}>
                      <line x1="34" y1={y} x2="405" y2={y} stroke="#e2e8f0" strokeDasharray="3 3" />
                      <text x="28" y={y + 3} textAnchor="end" fontSize="9" fill="#94a3b8">
                        {v}%
                      </text>
                    </g>
                  );
                })}
                {trendSeries.length > 1 && (
                  <polyline
                    fill="none"
                    stroke="#0284c7"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={trendSeries
                      .map((pt, i) => {
                        const x =
                          44 + (i * 350) / Math.max(1, trendSeries.length - 1);
                        const y = 125 - pt.accuracy * 1.05;
                        return `${x},${y}`;
                      })
                      .join(' ')}
                  />
                )}
                {trendSeries.map((pt, i) => {
                  const x =
                    trendSeries.length === 1
                      ? 215
                      : 44 + (i * 350) / Math.max(1, trendSeries.length - 1);
                  const y = 125 - pt.accuracy * 1.05;
                  return (
                    <g key={pt.date}>
                      <circle cx={x} cy={y} r="4" fill="#0284c7" />
                      <text x={x} y="143" textAnchor="middle" fontSize="8.5" fill="#64748b">
                        {pt.date.slice(5)}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-5 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">Akurasi per Kategori</h3>
          <div className="mt-3 space-y-3">
            {catSummaries
              .filter((c) => c.category !== 'listening' || c.attempts > 0)
              .map((c) => (
              <div key={c.category}>
                <div className="flex items-center justify-between text-xs tabular">
                  <span className="font-medium text-slate-700 dark:text-slate-300">{c.label}</span>
                  <span className="font-bold text-slate-900 dark:text-white">
                    {c.attempts > 0 ? `${c.accuracy}% (${c.attempts} soal)` : 'Belum ada data'}
                  </span>
                </div>
                <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  <div
                    className="h-full rounded-full bg-sky-600"
                    style={{width: `${c.accuracy}%`}}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Study Reminder Settings & Reset Data */}
      <section className="grid gap-4 md:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2">
            {state.reminder.enabled ? (
              <BellRing className="h-4 w-4 text-sky-600" />
            ) : (
              <Bell className="h-4 w-4 text-slate-500" />
            )}
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Pengingat Belajar Harian
            </h3>
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Dapatkan notifikasi browser saat tiba jam belajar rutin untuk menjaga streak SRS.
          </p>
          <p className="mt-1 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
            Catatan: pengingat browser hanya aktif saat tab/aplikasi terbuka (browser tidak
            mendukung notifikasi latar belakang tanpa server push).
          </p>

          <div className="mt-3 flex flex-wrap items-center gap-3">
            <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
              <input
                type="checkbox"
                checked={state.reminder.enabled}
                onChange={(e) => enableReminder(e.target.checked)}
                className="h-4 w-4 rounded text-sky-600"
              />
              <span>Aktifkan Pengingat</span>
            </label>

            <input
              type="time"
              aria-label="Jam pengingat belajar"
              value={state.reminder.time}
              onChange={(e) => onUpdateReminder({time: e.target.value})}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold tabular dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />

            <button
              type="button"
              onClick={testReminder}
              className="rounded-lg border border-slate-200 px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Uji Notifikasi
            </button>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2 text-rose-700 dark:text-rose-400">
            <Trash2 className="h-4 w-4" />
            <h3 className="text-sm font-bold">Reset Progres Lokal</h3>
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Disarankan mengunduh Backup JSON terlebih dahulu sebelum menghapus progres lokal.
          </p>
          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="mt-3 rounded-lg border border-rose-300 px-3.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 dark:border-rose-500/40 dark:text-rose-400 dark:hover:bg-rose-500/10"
            >
              Reset Semua Progres...
            </button>
          ) : (
            <div className="mt-3 flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onResetProgress();
                  setConfirmReset(false);
                }}
                className="rounded-lg bg-rose-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
              >
                Konfirmasi Hapus Semua
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 dark:border-slate-700 dark:text-slate-300"
              >
                Batal
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
