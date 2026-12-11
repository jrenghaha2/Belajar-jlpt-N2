import React, {useMemo, useState} from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Calendar,
  CheckCircle2,
  Compass,
  FileCheck2,
  FileText,
  Flame,
  Layers,
  PenTool,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Target,
  Timer,
} from 'lucide-react';
import type {AppState, ExamGoal, LearnSubTab, MainTab, PracticeSubTab} from '../types';
import {ALL_STUDY_IDS, CURRICULUM_COUNTS} from '../data/curriculumMeta';
import {buildDueQueue, isStreakFreezeAvailable, toDateKey} from '../utils/srs';
import {computeAutoStudyPlan} from '../utils/jlptScoring';

export function HomeView({
  state,
  onNavigate,
  onUpdateExamGoal,
}: {
  state: AppState;
  onNavigate: (tab: MainTab, sub?: LearnSubTab | PracticeSubTab) => void;
  onUpdateExamGoal: (patch: Partial<ExamGoal>) => void;
}) {
  const [editingGoal, setEditingGoal] = useState(false);
  const [draftDate, setDraftDate] = useState(state.examGoal.examDate);
  const [draftLevel, setDraftLevel] = useState(state.examGoal.targetLevel);
  const [draftDaily, setDraftDaily] = useState(state.examGoal.dailyCardGoal);
  const [draftNew, setDraftNew] = useState(state.examGoal.newCardsPerDay);

  const todayKey = toDateKey();
  const todayAct = state.activity[todayKey] || {reviews: 0, newCards: 0, xp: 0, quizzes: 0};

  const allStudyIds = ALL_STUDY_IDS;

  const dueQueue = useMemo(
    () =>
      buildDueQueue(
        allStudyIds,
        state.srs,
        todayKey,
        state.examGoal.newCardsPerDay,
        todayAct.newCards
      ),
    [allStudyIds, state.srs, todayKey, state.examGoal.newCardsPerDay, todayAct.newCards]
  );

  const masteredTotal =
    state.masteredKanji.length + state.masteredKotoba.length + state.learnedBunpou.length;
  const lastMock =
    state.mockHistory.length > 0 ? state.mockHistory[state.mockHistory.length - 1] : null;

  const studyPlan = useMemo(
    () =>
      computeAutoStudyPlan({
        examGoal: state.examGoal,
        totalCurriculumItems: allStudyIds.length,
        masteredCount: masteredTotal,
        dueTodayCount: dueQueue.dueIds.length,
        lastDiagnostic: state.lastDiagnostic,
        lastMock: lastMock ? {totalScore: lastMock.totalScore, mode: lastMock.mode} : null,
        todayKey,
      }),
    [state.examGoal, allStudyIds.length, masteredTotal, dueQueue.dueIds.length, state.lastDiagnostic, lastMock, todayKey]
  );

  const dailyPct = Math.min(
    100,
    Math.round((todayAct.reviews / Math.max(1, state.examGoal.dailyCardGoal)) * 100)
  );
  const freezeReady = isStreakFreezeAvailable(state.lastFreezeUsedWeek, todayKey);
  const n2KanjiCount = CURRICULUM_COUNTS.kanjiVocabN2;
  const n3KanjiCount = CURRICULUM_COUNTS.kanjiVocabN3;
  const n2BunpouCount = CURRICULUM_COUNTS.bunpouN2;
  const n3BunpouCount = CURRICULUM_COUNTS.bunpouN3;
  const n2FormatCount = CURRICULUM_COUNTS.n2FormatQuestions;

  const saveGoal = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateExamGoal({
      examDate: draftDate,
      targetLevel: draftLevel,
      dailyCardGoal: Math.max(5, Math.min(200, Number(draftDaily) || 25)),
      newCardsPerDay: Math.max(1, Math.min(80, Number(draftNew) || 15)),
    });
    setEditingGoal(false);
  };

  return (
    <div className="space-y-6">
      {/* Top Hero: Exam Countdown + SRS Daily Queue */}
      <section className="grid gap-4 lg:grid-cols-12">
        {/* Daily SRS Queue & Streak Freeze (7 cols) */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold tracking-wider text-sky-600 uppercase dark:text-sky-400">
                Antrean SRS Hari Ini
              </p>
              <h1 className="mt-1 text-xl font-bold tracking-tight text-slate-900 sm:text-2xl dark:text-white">
                {dueQueue.queue.length > 0
                  ? `${dueQueue.dueIds.length} Jatuh Tempo · ${dueQueue.newIds.length} Kartu Baru`
                  : 'Antrean Hari Ini Selesai!'}
              </h1>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                Tantangan Harian menyelesaikan review jatuh tempo SM-2 &amp; kuota kartu baru ({state.examGoal.newCardsPerDay}/hari).
              </p>
            </div>
            <div className="text-right text-xs text-slate-600 tabular dark:text-slate-400">
              <div className="flex items-center justify-end gap-1.5 font-semibold text-amber-600 dark:text-amber-400">
                <Flame className="h-4 w-4" />
                <span>Streak {state.streak} Hari</span>
              </div>
              <div className="mt-1 flex items-center justify-end gap-1">
                <ShieldCheck className={`h-3.5 w-3.5 ${freezeReady ? 'text-emerald-600' : 'text-slate-400'}`} />
                <span>{freezeReady ? 'Freeze 1/minggu siap' : 'Freeze minggu ini terpakai'}</span>
              </div>
            </div>
          </div>

          {/* Daily Target Progress */}
          <div className="mt-5">
            <div className="flex items-center justify-between text-xs font-medium text-slate-600 tabular dark:text-slate-400">
              <span>
                Progres Target Harian: <strong className="text-slate-900 dark:text-white">{todayAct.reviews}</strong> / {state.examGoal.dailyCardGoal} review
              </span>
              <span className="font-semibold text-sky-700 dark:text-sky-400">{dailyPct}%</span>
            </div>
            <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
              <div
                className="h-full rounded-full bg-sky-600 transition-all duration-300"
                style={{width: `${dailyPct}%`}}
              />
            </div>
          </div>

          <div className="mt-5 flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => onNavigate('learn', 'srs')}
              className="inline-flex items-center gap-2 rounded-lg bg-sky-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-sky-700"
            >
              <span>Mulai Review SRS</span>
              <ArrowRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('practice', 'n2-formats')}
              className="inline-flex items-center gap-2 rounded-lg border border-sky-200 bg-sky-50 px-3.5 py-2.5 text-sm font-semibold text-sky-800 transition hover:bg-sky-100 dark:border-sky-800 dark:bg-sky-950/60 dark:text-sky-200 dark:hover:bg-sky-900/60"
            >
              <FileCheck2 className="h-4 w-4 text-sky-600" />
              <span>Format JLPT N2</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('practice', 'mock')}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
            >
              <Timer className="h-4 w-4 text-sky-600" />
              <span>Mock Tulis (120)</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('practice', 'mistakes')}
              className={`inline-flex items-center gap-2 rounded-lg border px-3.5 py-2.5 text-sm font-semibold transition ${
                state.mistakeBank.length > 0
                  ? 'border-rose-300 bg-rose-50 text-rose-800 hover:bg-rose-100 dark:border-rose-700 dark:bg-rose-950/40 dark:text-rose-200'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
              }`}
            >
              <AlertTriangle className="h-4 w-4 text-rose-600" />
              <span>Bank Salah ({state.mistakeBank.length})</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('practice', 'diagnostic')}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Compass className="h-4 w-4 text-emerald-600" />
              <span>Diagnostik</span>
            </button>
          </div>
        </div>

        {/* Exam Goal & Auto Study Plan (5 cols) */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-semibold tracking-wider text-slate-500 uppercase dark:text-slate-400">
                Target Ujian JLPT {state.examGoal.targetLevel}
              </p>
              <div className="mt-1 flex items-baseline gap-2 tabular">
                <span className="text-2xl font-extrabold text-slate-900 dark:text-white">
                  H-{studyPlan.daysRemaining}
                </span>
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  · {state.examGoal.examDate}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setEditingGoal((v) => !v)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>Atur Target</span>
            </button>
          </div>

          {editingGoal ? (
            <form onSubmit={saveGoal} className="mt-4 space-y-3 border-t border-slate-100 pt-3 dark:border-slate-800">
              <div className="grid grid-cols-2 gap-2.5">
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Level Target
                  <select
                    value={draftLevel}
                    onChange={(e) => setDraftLevel(e.target.value as 'N2' | 'N3')}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  >
                    <option value="N2">JLPT N2</option>
                    <option value="N3">JLPT N3</option>
                  </select>
                </label>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Tanggal Ujian
                  <input
                    type="date"
                    value={draftDate}
                    onChange={(e) => setDraftDate(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </label>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Target Review/Hari
                  <input
                    type="number"
                    min={5}
                    max={200}
                    value={draftDaily}
                    onChange={(e) => setDraftDaily(Number(e.target.value))}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </label>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Batas Kartu Baru/Hari
                  <input
                    type="number"
                    min={1}
                    max={80}
                    value={draftNew}
                    onChange={(e) => setDraftNew(Number(e.target.value))}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </label>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingGoal(false)}
                  className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 dark:border-slate-700 dark:text-slate-300"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-700"
                >
                  Simpan Rencana
                </button>
              </div>
            </form>
          ) : (
            <div className="mt-4 space-y-3">
              <div className="grid grid-cols-2 gap-3 rounded-lg bg-slate-50 p-3 dark:bg-slate-800/60">
                <div>
                  <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Indikator Progres (Non-Resmi)
                  </div>
                  <div className="mt-0.5 flex items-baseline gap-1.5 tabular">
                    {studyPlan.readinessPct === null ? (
                      <span className="text-sm font-bold text-slate-700 dark:text-slate-200">
                        {studyPlan.readinessLabel}
                      </span>
                    ) : (
                      <>
                        <span className="text-lg font-bold text-slate-900 dark:text-white">
                          {studyPlan.readinessPct}%
                        </span>
                        <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                          {studyPlan.readinessLabel}
                        </span>
                      </>
                    )}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Rekomendasi Kuota
                  </div>
                  <div className="mt-0.5 text-sm font-bold text-slate-900 tabular dark:text-white">
                    {studyPlan.recommendedDailyNew} baru · {studyPlan.recommendedDailyReviews} review/hari
                  </div>
                </div>
              </div>

              {studyPlan.readinessNote && (
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {studyPlan.readinessNote}
                </p>
              )}

              <div className="text-xs text-slate-600 dark:text-slate-400">
                <span className="font-semibold text-slate-800 dark:text-slate-200">Prioritas: </span>
                {studyPlan.priorityFocus.join(' · ')}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Curriculum & Exam Modules Grid */}
      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            Kurikulum &amp; Modul Ujian
          </h2>
          <span className="text-xs font-medium text-slate-500 tabular dark:text-slate-400">
            {masteredTotal} / {allStudyIds.length} materi dipelajari
          </span>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <ModuleCard
            icon={Layers}
            title="Flashcard SRS & Filter Status"
            meta={`Kosakata Kanji: ${CURRICULUM_COUNTS.kanjiVocab} (N3: ${n3KanjiCount} · N2: ${n2KanjiCount}) · Kotoba: ${CURRICULUM_COUNTS.kotoba}`}
            desc="SM-2 4 rating, filter multi-status (Hafal/Sulit/Belum), Acak + Acak ulang, audio suara & pintasan keyboard."
            onClick={() => onNavigate('learn', 'srs')}
          />
          <ModuleCard
            icon={PenTool}
            title="Kanji Per Karakter (漢字単字)"
            meta={`${CURRICULUM_COUNTS.kanjiChars} karakter inti · Onyomi/Kunyomi · Kanvas Tulis`}
            desc="Pelajari radikal, cara baca, kata turunan, animasi urutan goresan, dan latihan tulis langsung di kanvas."
            onClick={() => onNavigate('learn', 'kanji-char')}
          />
          <ModuleCard
            icon={Sparkles}
            title="Daftar Khusus Onomatope (オノマトペ)"
            meta={`${CURRICULUM_COUNTS.onomatopoeia} kata · 擬態語 · 擬情語 · 擬音語 + Kuis Konteks`}
            desc="Kumpulan onomatope JLPT N2 & N3 lengkap dengan nuansa, pasangan kata kerja (kolokasi), audio, dan kuis."
            onClick={() => onNavigate('learn', 'onomatopoeia')}
          />
          <ModuleCard
            icon={BookOpen}
            title="Bunpou & Grammar Kontras"
            meta={`${CURRICULUM_COUNTS.bunpou} pola (N2: ${n2BunpouCount} · N3: ${n3BunpouCount}) · ${CURRICULUM_COUNTS.kontrasGroups} grup kontras`}
            desc="Dilengkapi sambungan (接続), nuansa, kesalahan umum, catatan pribadi, dan latihan pembeda."
            onClick={() => onNavigate('learn', 'bunpou')}
          />
          <ModuleCard
            icon={FileCheck2}
            title="Format Resmi Ujian JLPT N2"
            meta={`${n2FormatCount} soal · 語形成 · 文章の文法 · 用法 · 言い換え`}
            desc="4 tipe soal khas N2: prefiks/sufiks, tata bahasa wacana (Cloze), pemakaian kata, dan sinonim."
            onClick={() => onNavigate('practice', 'n2-formats')}
          />
          <ModuleCard
            icon={AlertTriangle}
            title="Jebakan N2 (複合動詞 & 似てる漢字)"
            meta={`${CURRICULUM_COUNTS.compoundVerbs} kata kerja majemuk · ${CURRICULUM_COUNTS.confusableKanji} pasang kanji mirip`}
            desc="Kuasai 12 akhiran produktif (〜切る, 〜出す, 〜込む, dst.) dan pembeda radikal kanji yang sering mengecoh."
            onClick={() => onNavigate('learn', 'traps')}
          />
          <ModuleCard
            icon={FileText}
            title={`Dokkai ${CURRICULUM_COUNTS.dokkaiPassages} Bacaan + Mode Stabilo`}
            meta={`${CURRICULUM_COUNTS.dokkaiPassages} teks · Timer kecepatan · Stabilo kalimat`}
            desc="Pendek, Menengah, Panjang, Perbandingan Dua Teks, dan Pencarian Info dengan timer & stabilo."
            onClick={() => onNavigate('practice', 'dokkai')}
          />
          <ModuleCard
            icon={Sparkles}
            title="Kuis 5 Model & Riwayat Jawaban"
            meta="漢→読 · 漢→意 · 読→漢 · 意→漢 · 📖→漢 + Bank Salah"
            desc="Kuis pilihan ganda adaptif dengan jeda review jawaban salah, riwayat sesi, dan statistik performa."
            onClick={() => onNavigate('practice', 'quiz')}
          />
          <ModuleCard
            icon={Target}
            title="Deck Sendiri & Ekspor Anki"
            meta={`${state.customDecks.length} deck · Impor CSV · Ekspor Anki`}
            desc="Tambah kartu manual, impor massal CSV/TSV, latih di SRS, atau ekspor langsung ke Anki."
            onClick={() => onNavigate('learn', 'custom-decks')}
          />
        </div>
      </section>

      {/* Diagnostic & Personal Summary Strip */}
      <section className="grid gap-4 md:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              <span>Rekor Pribadi · {state.profile?.displayName || 'Pembelajar N2'}</span>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('analytics')}
              className="text-xs font-semibold text-sky-600 hover:underline dark:text-sky-400"
            >
              Lihat Analitik →
            </button>
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2 text-center tabular">
            <div className="rounded-lg bg-slate-50 p-2.5 dark:bg-slate-800/60">
              <div className="text-base font-bold text-slate-900 dark:text-white">
                {state.bestStreak}h
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Streak Terbaik</div>
            </div>
            <div className="rounded-lg bg-slate-50 p-2.5 dark:bg-slate-800/60">
              <div className="text-base font-bold text-slate-900 dark:text-white">
                {state.records.bestMockScore} pt
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Skor Mock Tertinggi</div>
            </div>
            <div className="rounded-lg bg-slate-50 p-2.5 dark:bg-slate-800/60">
              <div className="text-base font-bold text-slate-900 dark:text-white">
                {state.records.bestDailyReviews}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Review Terbanyak/Hari</div>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
              <Calendar className="h-4 w-4 text-sky-600" />
              <span>Status Diagnostik (474 Bank Soal)</span>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('practice', 'diagnostic')}
              className="text-xs font-semibold text-sky-600 hover:underline dark:text-sky-400"
            >
              {state.lastDiagnostic ? 'Ulangi Tes →' : 'Mulai Tes →'}
            </button>
          </div>
          {state.lastDiagnostic ? (
            <div className="mt-3 text-xs text-slate-600 dark:text-slate-400">
              <div className="font-semibold text-slate-900 tabular dark:text-white">
                Skor Terakhir ({state.lastDiagnostic.date}): {state.lastDiagnostic.totalCorrect}/
                {state.lastDiagnostic.totalQuestions} (
                {Math.round(
                  (state.lastDiagnostic.totalCorrect / state.lastDiagnostic.totalQuestions) * 100
                )}
                %)
              </div>
              <p className="mt-1">
                Hasil ini otomatis digunakan untuk menghitung kuota belajar dan fokus prioritas menuju ujian.
              </p>
            </div>
          ) : (
            <p className="mt-3 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              Ambil tes diagnostik 24 soal dari bank 474 soal terkurasi untuk memetakan kekuatan N3/N2 di Kanji, Kotoba, dan Bunpou secara akurat.
            </p>
          )}
        </div>
      </section>
    </div>
  );
}

function ModuleCard({
  icon: Icon,
  title,
  meta,
  desc,
  onClick,
}: {
  icon: React.ComponentType<{className?: string}>;
  title: string;
  meta: string;
  desc: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 text-left transition hover:border-sky-300 hover:shadow-xs dark:border-slate-800 dark:bg-slate-900 dark:hover:border-sky-500/50"
    >
      <div>
        <div className="flex items-center justify-between gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 text-sky-700 transition group-hover:bg-sky-50 dark:bg-slate-800 dark:text-sky-400">
            <Icon className="h-4.5 w-4.5" />
          </span>
          <ArrowRight className="h-4 w-4 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-sky-600" />
        </div>
        <h3 className="mt-3 text-sm font-bold text-slate-900 dark:text-white">{title}</h3>
        <p className="mt-0.5 text-[11px] font-medium text-slate-500 tabular dark:text-slate-400">
          {meta}
        </p>
        <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">{desc}</p>
      </div>
    </button>
  );
}
