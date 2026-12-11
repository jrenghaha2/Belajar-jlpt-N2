import {Suspense, lazy, useEffect, useState} from 'react';
import type {LearnSubTab, MainTab, PracticeSubTab} from './types';
import {useTheme} from './hooks/useTheme';
import {useToast} from './hooks/useToast';
import {usePWAInstall} from './hooks/usePWAInstall';
import {useOnlineStatus} from './hooks/useOnlineStatus';
import {useAppState} from './hooks/useAppState';
import {useFirebaseSync} from './hooks/useFirebaseSync';
import {applyPwaUpdate, getPwaUpdateAvailable, subscribePwaUpdate} from './utils/pwaUpdate';
import {
  FuriganaModal,
  Header,
  MobileBottomNav,
  ProfileModal,
  RestoreModal,
  ToastHost,
} from './components/ShellComponents';
import {HomeView} from './components/HomeView';
import {JapaneseBackdrop} from './components/JapaneseBackdrop';
import {UpdateBanner} from './components/UpdateBanner';

const SrsFlashcardView = lazy(() =>
  import('./components/SrsFlashcardView').then((m) => ({default: m.SrsFlashcardView}))
);
const KanjiCharView = lazy(() =>
  import('./components/KanjiCharView').then((m) => ({default: m.KanjiCharView}))
);
const VocabListView = lazy(() =>
  import('./components/BunpouAndVocabView').then((m) => ({default: m.VocabListView}))
);
const BunpouView = lazy(() =>
  import('./components/BunpouAndVocabView').then((m) => ({default: m.BunpouView}))
);
const KontrasView = lazy(() =>
  import('./components/BunpouAndVocabView').then((m) => ({default: m.KontrasView}))
);
const OnomatopoeiaView = lazy(() =>
  import('./components/OnomatopoeiaView').then((m) => ({default: m.OnomatopoeiaView}))
);
const N2TrapsView = lazy(() =>
  import('./components/N2TrapsView').then((m) => ({default: m.N2TrapsView}))
);
const CustomDecksView = lazy(() =>
  import('./components/CustomDecksView').then((m) => ({default: m.CustomDecksView}))
);
const DokkaiView = lazy(() =>
  import('./components/DokkaiView').then((m) => ({default: m.DokkaiView}))
);
const ListeningView = lazy(() =>
  import('./components/ListeningView').then((m) => ({default: m.ListeningView}))
);
const MultiModelQuizView = lazy(() =>
  import('./components/MultiModelQuizView').then((m) => ({default: m.MultiModelQuizView}))
);
const N2FormatDrillsView = lazy(() =>
  import('./components/N2FormatDrillsView').then((m) => ({default: m.N2FormatDrillsView}))
);
const MistakeBankView = lazy(() =>
  import('./components/MistakeBankView').then((m) => ({default: m.MistakeBankView}))
);
const DiagnosticView = lazy(() =>
  import('./components/PracticeAndQuizView').then((m) => ({default: m.DiagnosticView}))
);
const ProductionDrillsView = lazy(() =>
  import('./components/PracticeAndQuizView').then((m) => ({default: m.ProductionDrillsView}))
);
const MockExamView = lazy(() =>
  import('./components/MockExamView').then((m) => ({default: m.MockExamView}))
);
const ProgressAnalyticsView = lazy(() =>
  import('./components/ProgressAnalyticsView').then((m) => ({default: m.ProgressAnalyticsView}))
);

function ViewLoadingFallback() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-[260px] items-center justify-center rounded-2xl border border-slate-200 bg-white p-8 text-sm font-medium text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400"
    >
      Memuat materi…
    </div>
  );
}

const LEARN_TABS: {id: LearnSubTab; label: string}[] = [
  {id: 'srs', label: 'Flashcard SRS'},
  {id: 'kanji-char', label: 'Kanji Per Karakter'},
  {id: 'vocab-list', label: 'Daftar Kosakata'},
  {id: 'onomatopoeia', label: 'Onomatope'},
  {id: 'bunpou', label: 'Bunpou (180)'},
  {id: 'kontras', label: 'Grammar Kontras'},
  {id: 'traps', label: 'Jebakan N2'},
  {id: 'custom-decks', label: 'Deck Sendiri'},
];

export default function App() {
  const {dark, toggleTheme} = useTheme();
  const {toasts, pushToast, dismissToast} = useToast();
  const {canInstall, installApp} = usePWAInstall();
  const isOnline = useOnlineStatus();

  const {
    state,
    corruptRecovery,
    dismissAndResetCorrupt,
    applySyncedState,
    rateSrsCard,
    toggleSuspendSrsCard,
    markCardStatus,
    bulkClearStatus,
    recordQuizSession,
    recordDetailedQuizSession,
    clearQuizSessions,
    recordMockExam,
    recordDiagnostic,
    toggleLearnedBunpou,
    updateExamGoal,
    updateReminder,
    updateFurigana,
    updateProfile,
    upsertCustomDeck,
    deleteCustomDeck,
    setCardNote,
    addMistakes,
    resolveMistakeItem,
    clearMistakes,
    restoreBackup,
    resetProgress,
  } = useAppState(pushToast);

  const firebaseSync = useFirebaseSync({
    state,
    applySyncedState,
    notify: pushToast,
  });

  const [activeTab, setActiveTab] = useState<MainTab>('home');
  const [learnSub, setLearnSub] = useState<LearnSubTab>('srs');
  const [practiceSub, setPracticeSub] = useState<PracticeSubTab>('n2-formats');
  const [srsInitialDeck, setSrsInitialDeck] = useState<string>('kanji');
  const [furiOpen, setFuriOpen] = useState(false);
  const [backupOpen, setBackupOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [updateAvailable, setUpdateAvailable] = useState<boolean>(() => getPwaUpdateAvailable());
  const [updateDismissed, setUpdateDismissed] = useState(false);
  const [mockSessionBusy, setMockSessionBusy] = useState(false);
  const [quizSessionBusy, setQuizSessionBusy] = useState(false);
  const [srsSessionBusy, setSrsSessionBusy] = useState(false);

  useEffect(() => {
    return subscribePwaUpdate((avail) => {
      setUpdateAvailable(avail);
      if (avail) setUpdateDismissed(false);
    });
  }, []);

  const isSessionBusy =
    (activeTab === 'practice' && practiceSub === 'mock' && mockSessionBusy) ||
    (activeTab === 'practice' && practiceSub === 'quiz' && quizSessionBusy) ||
    (activeTab === 'learn' && learnSub === 'srs' && srsSessionBusy);

  const practiceTabs: {id: PracticeSubTab; label: string; highlight?: boolean}[] = [
    {id: 'n2-formats', label: 'Format JLPT N2'},
    {id: 'quiz', label: 'Kuis 5 Model'},
    {id: 'dokkai', label: 'Dokkai (34)'},
    {id: 'listening', label: 'Choukai Audio (36)'},
    {id: 'mock', label: 'Mock Exam (120/180)'},
    {
      id: 'mistakes',
      label: `Bank Salah (${state.mistakeBank.length})`,
      highlight: state.mistakeBank.length > 0,
    },
    {id: 'drills', label: 'Latihan Produksi'},
    {id: 'diagnostic', label: 'Diagnostik'},
  ];

  const handleNavigate = (tab: MainTab, sub?: LearnSubTab | PracticeSubTab) => {
    setActiveTab(tab);
    if (tab === 'learn' && sub) setLearnSub(sub as LearnSubTab);
    if (tab === 'practice' && sub) setPracticeSub(sub as PracticeSubTab);
    window.scrollTo({top: 0, behavior: 'smooth'});
  };

  return (
    <div className="jp-sakura-stage relative min-h-screen pb-20 text-slate-900 md:pb-10 dark:text-slate-100">
      <JapaneseBackdrop dark={dark} />
      <div className="relative z-10">
      <Header
        activeTab={activeTab}
        onTabChange={(t) => handleNavigate(t)}
        state={state}
        dark={dark}
        onToggleTheme={toggleTheme}
        onOpenFurigana={() => setFuriOpen(true)}
        onOpenBackup={() => setBackupOpen(true)}
        onOpenProfile={() => setProfileOpen(true)}
        canInstall={canInstall}
        onInstall={async () => {
          const accepted = await installApp();
          if (accepted) pushToast('N2 Jago berhasil di-install sebagai aplikasi!', 'success');
        }}
        isOnline={isOnline}
        firebaseUser={firebaseSync.user}
        syncStatus={firebaseSync.syncStatus}
        onSignInGoogle={firebaseSync.signInWithGoogle}
      />

      <main className="mx-auto max-w-6xl px-4 py-5">
        <UpdateBanner
          available={updateAvailable && !updateDismissed}
          suppressed={isSessionBusy}
          onUpdate={() => void applyPwaUpdate()}
          onDismiss={() => setUpdateDismissed(true)}
        />

        {corruptRecovery && (
          <div
            role="alert"
            className="mb-4 rounded-2xl border border-amber-300 bg-amber-50/95 p-4 text-sm text-amber-950 shadow-sm dark:border-amber-700/70 dark:bg-amber-950/60 dark:text-amber-100"
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="space-y-1">
                <p className="font-bold">Data lokal tidak terbaca — otomatis diamankan</p>
                <p className="text-xs leading-relaxed text-amber-900 dark:text-amber-200">
                  Data tersimpan sebelumnya rusak ({corruptRecovery.error}). Salinan mentah telah
                  dikarantina di browser pada kunci{' '}
                  <code className="rounded bg-amber-200/70 px-1 py-0.5 font-mono text-[11px] dark:bg-amber-900/80">
                    {corruptRecovery.backupKey}
                  </code>{' '}
                  dan penyimpanan otomatis dijeda agar tidak menimpa data lamamu.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const blob = new Blob([corruptRecovery.raw], {
                      type: 'application/json;charset=utf-8',
                    });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = `${corruptRecovery.backupKey}.json`;
                    a.click();
                    URL.revokeObjectURL(url);
                  }}
                  className="rounded-lg border border-amber-400 bg-white px-3 py-1.5 text-xs font-semibold text-amber-900 transition hover:bg-amber-100 dark:border-amber-600 dark:bg-amber-900/40 dark:text-amber-100"
                >
                  Unduh Data Korup (.json)
                </button>
                <button
                  type="button"
                  onClick={() => setBackupOpen(true)}
                  className="rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-sky-700"
                >
                  Pulihkan dari Backup
                </button>
                <button
                  type="button"
                  onClick={dismissAndResetCorrupt}
                  className="rounded-lg border border-rose-300 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-800 transition hover:bg-rose-100 dark:border-rose-700 dark:bg-rose-950/50 dark:text-rose-200"
                >
                  Mulai Baru (Reset)
                </button>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'home' && (
          <HomeView
            state={state}
            onNavigate={handleNavigate}
            onUpdateExamGoal={updateExamGoal}
          />
        )}

        {activeTab === 'learn' && (
          <div className="space-y-4">
            <div
              role="tablist"
              aria-label="Submenu Belajar"
              className="flex gap-1.5 overflow-x-auto pb-1"
            >
              {LEARN_TABS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={learnSub === t.id}
                  onClick={() => setLearnSub(t.id)}
                  className={`shrink-0 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                    learnSub === t.id
                      ? 'bg-slate-900 text-white dark:bg-sky-600'
                      : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <Suspense fallback={<ViewLoadingFallback />}>
              {learnSub === 'srs' && (
                <SrsFlashcardView
                  key={srsInitialDeck}
                  state={state}
                  onRate={rateSrsCard}
                  onMarkStatus={markCardStatus}
                  onBulkClearStatus={bulkClearStatus}
                  onSetCardNote={setCardNote}
                  onToggleSuspendCard={toggleSuspendSrsCard}
                  initialDeck={srsInitialDeck}
                  onSessionActiveChange={setSrsSessionBusy}
                />
              )}
              {learnSub === 'kanji-char' && <KanjiCharView />}
              {learnSub === 'vocab-list' && (
                <VocabListView
                  state={state}
                  onMarkStatus={markCardStatus}
                  onSetCardNote={setCardNote}
                />
              )}
              {learnSub === 'onomatopoeia' && (
                <OnomatopoeiaView
                  state={state}
                  onMarkStatus={markCardStatus}
                  onRecordQuiz={(correct, total) => {
                    recordQuizSession('kotoba', correct, total, correct * 8 + 5);
                    pushToast(`Kuis Onomatope selesai: ${correct}/${total} benar!`, 'success');
                  }}
                />
              )}
              {learnSub === 'bunpou' && (
                <BunpouView
                  state={state}
                  onToggleLearned={toggleLearnedBunpou}
                  onSetCardNote={setCardNote}
                />
              )}
              {learnSub === 'kontras' && (
                <KontrasView
                  showFurigana={state.furigana.examples}
                  onRecordQuiz={(correct, total) => {
                    recordQuizSession('bunpou', correct, total, correct * 8 + 5);
                    pushToast(`Grammar Kontras selesai: ${correct}/${total} benar!`, 'success');
                  }}
                />
              )}
              {learnSub === 'traps' && (
                <N2TrapsView
                  state={state}
                  onRecordQuiz={(cat, correct, total) => {
                    recordQuizSession(cat, correct, total, correct * 8 + 5);
                    pushToast(`Latihan Jebakan N2 selesai: ${correct}/${total} benar!`, 'success');
                  }}
                  onAddMistakes={addMistakes}
                />
              )}
              {learnSub === 'custom-decks' && (
                <CustomDecksView
                  decks={state.customDecks}
                  onUpsertDeck={upsertCustomDeck}
                  onDeleteDeck={deleteCustomDeck}
                  onStudyDeck={(deckId) => {
                    setSrsInitialDeck(`custom:${deckId}`);
                    setLearnSub('srs');
                  }}
                  notify={pushToast}
                />
              )}
            </Suspense>
          </div>
        )}

        {activeTab === 'practice' && (
          <div className="space-y-4">
            <div
              role="tablist"
              aria-label="Submenu Latihan dan Ujian"
              className="flex gap-1.5 overflow-x-auto pb-1"
            >
              {practiceTabs.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={practiceSub === t.id}
                  onClick={() => setPracticeSub(t.id)}
                  className={`shrink-0 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                    practiceSub === t.id
                      ? 'bg-slate-900 text-white dark:bg-sky-600'
                      : t.highlight
                        ? 'border border-rose-300 bg-rose-50 text-rose-800 hover:bg-rose-100 dark:border-rose-700 dark:bg-rose-950/50 dark:text-rose-200'
                        : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <Suspense fallback={<ViewLoadingFallback />}>
              {practiceSub === 'n2-formats' && (
                <N2FormatDrillsView
                  state={state}
                  onRecordResult={(cat, correct, total) => {
                    recordQuizSession(cat, correct, total, correct * 10 + 3);
                  }}
                  onAddMistakes={addMistakes}
                />
              )}
              {practiceSub === 'dokkai' && (
                <DokkaiView
                  state={state}
                  onCompletePassage={(passageId, correct, total) => {
                    recordQuizSession('dokkai', correct, total, correct * 10 + 10, passageId);
                    pushToast(`Dokkai selesai: ${correct}/${total} benar.`, 'success');
                  }}
                  onAddMistakes={addMistakes}
                />
              )}
              {practiceSub === 'listening' && (
                <ListeningView
                  state={state}
                  onCompleteItem={(itemId, correct) => {
                    recordQuizSession('listening', correct ? 1 : 0, 1, correct ? 10 : 3, itemId);
                    pushToast(
                      correct ? 'Jawaban Choukai tepat! (+10 XP)' : 'Cek transkrip & pembahasan di bawah.',
                      correct ? 'success' : 'info'
                    );
                  }}
                />
              )}
              {practiceSub === 'mock' && (
                <MockExamView
                  state={state}
                  onFinishMock={(record, wrongIds) => {
                    recordMockExam(record, wrongIds);
                    const maxPts = record.mode === 'full' ? 180 : 120;
                    pushToast(
                      `Mock Exam selesai: ${record.totalScore}/${maxPts} (${record.passed ? 'Estimasi Lulus' : 'Perlu Penguatan'}).`,
                      record.passed ? 'success' : 'info'
                    );
                  }}
                  onAddMistakes={addMistakes}
                  onSessionActiveChange={setMockSessionBusy}
                />
              )}
              {practiceSub === 'mistakes' && (
                <MistakeBankView
                  state={state}
                  onResolveMistake={(id) => {
                    resolveMistakeItem(id);
                    pushToast('Soal tuntas & dihapus dari Bank Salah!', 'success');
                  }}
                  onClearMistakes={() => {
                    clearMistakes();
                    pushToast('Bank Salah dikosongkan.', 'info');
                  }}
                  onNavigatePractice={(sub) => setPracticeSub(sub)}
                />
              )}
              {practiceSub === 'drills' && (
                <ProductionDrillsView
                  showFurigana={state.furigana.quiz}
                  onRecordResult={(correct) => {
                    recordQuizSession('bunpou', correct ? 1 : 0, 1, correct ? 10 : 3);
                  }}
                />
              )}
              {practiceSub === 'quiz' && (
                <MultiModelQuizView
                  state={state}
                  onSaveSession={(session) => {
                    recordDetailedQuizSession(session);
                    pushToast(
                      `Kuis selesai: ${session.correct}/${session.total} (${session.score}%) tersimpan di Riwayat!`,
                      'success'
                    );
                  }}
                  onClearHistory={clearQuizSessions}
                  onMarkHard={(id, deck) => {
                    markCardStatus(id, deck, 'hard');
                    pushToast('Ditandai Sulit & dijadwalkan ulang di SRS.', 'info');
                  }}
                  onToggleQuizFurigana={(enabled) => updateFurigana({quiz: enabled})}
                  onAddMistakes={addMistakes}
                  onSessionActiveChange={setQuizSessionBusy}
                />
              )}
              {practiceSub === 'diagnostic' && (
                <DiagnosticView
                  state={state}
                  onComplete={(res) => {
                    recordDiagnostic(res);
                    pushToast(
                      `Diagnostik selesai (${res.totalCorrect}/${res.totalQuestions}). Rencana belajar otomatis diperbarui!`,
                      'success'
                    );
                  }}
                  onAddMistakes={addMistakes}
                />
              )}
            </Suspense>
          </div>
        )}

        {activeTab === 'analytics' && (
          <Suspense fallback={<ViewLoadingFallback />}>
            <ProgressAnalyticsView
              state={state}
              onUpdateExamGoal={updateExamGoal}
              onUpdateReminder={updateReminder}
              onResetProgress={resetProgress}
              notify={pushToast}
            />
          </Suspense>
        )}
      </main>

      <MobileBottomNav activeTab={activeTab} onTabChange={(t) => handleNavigate(t)} />

      <FuriganaModal
        open={furiOpen}
        onClose={() => setFuriOpen(false)}
        furigana={state.furigana}
        onUpdate={updateFurigana}
      />

      <RestoreModal
        open={backupOpen}
        onClose={() => setBackupOpen(false)}
        state={state}
        onRestore={restoreBackup}
        notify={pushToast}
      />

      <ProfileModal
        open={profileOpen}
        onClose={() => setProfileOpen(false)}
        profile={state.profile}
        onSave={updateProfile}
        firebaseUser={firebaseSync.user}
        authReady={firebaseSync.authReady}
        syncStatus={firebaseSync.syncStatus}
        lastSyncedAt={firebaseSync.lastSyncedAt}
        syncError={firebaseSync.syncError}
        onSignInGoogle={firebaseSync.signInWithGoogle}
        onSignOut={firebaseSync.signOutUser}
        onSyncNow={firebaseSync.syncNow}
      />

      <ToastHost toasts={toasts} onDismiss={dismissToast} />
      </div>
    </div>
  );
}
