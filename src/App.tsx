import React, {useState} from 'react';
import type {LearnSubTab, MainTab, PracticeSubTab} from './types';
import {useTheme} from './hooks/useTheme';
import {useToast} from './hooks/useToast';
import {usePWAInstall} from './hooks/usePWAInstall';
import {useOnlineStatus} from './hooks/useOnlineStatus';
import {useAppState} from './hooks/useAppState';
import {useFirebaseSync} from './hooks/useFirebaseSync';
import {
  FuriganaModal,
  Header,
  MobileBottomNav,
  ProfileModal,
  RestoreModal,
  ToastHost,
} from './components/ShellComponents';
import {HomeView} from './components/HomeView';
import {SrsFlashcardView} from './components/SrsFlashcardView';
import {KanjiCharView} from './components/KanjiCharView';
import {BunpouView, KontrasView, VocabListView} from './components/BunpouAndVocabView';
import {OnomatopoeiaView} from './components/OnomatopoeiaView';
import {N2TrapsView} from './components/N2TrapsView';
import {CustomDecksView} from './components/CustomDecksView';
import {DokkaiView} from './components/DokkaiView';
import {MultiModelQuizView} from './components/MultiModelQuizView';
import {N2FormatDrillsView} from './components/N2FormatDrillsView';
import {MistakeBankView} from './components/MistakeBankView';
import {DiagnosticView, ProductionDrillsView} from './components/PracticeAndQuizView';
import {MockExamView} from './components/MockExamView';
import {ProgressAnalyticsView} from './components/ProgressAnalyticsView';
import {
  BUNPOU_LIST,
  DIAGNOSTIC_BANK,
  DOKKAI_PASSAGES,
  KONTRAS_GROUPS,
  ONOMATOPOEIA_LIST,
} from './data';

const LEARN_TABS: {id: LearnSubTab; label: string}[] = [
  {id: 'srs', label: 'Flashcard SRS'},
  {id: 'kanji-char', label: 'Kanji Per Karakter'},
  {id: 'vocab-list', label: 'Daftar Kosakata'},
  {id: 'onomatopoeia', label: `Onomatope (${ONOMATOPOEIA_LIST.length})`},
  {id: 'bunpou', label: `Bunpou (${BUNPOU_LIST.length})`},
  {id: 'kontras', label: `Grammar Kontras (${KONTRAS_GROUPS.length})`},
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
    applySyncedState,
    rateSrsCard,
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

  const practiceTabs: {id: PracticeSubTab; label: string; highlight?: boolean}[] = [
    {id: 'n2-formats', label: 'Format JLPT N2'},
    {id: 'quiz', label: 'Kuis 5 Model'},
    {id: 'dokkai', label: `Dokkai (${DOKKAI_PASSAGES.length})`},
    {id: 'mock', label: 'Mock Exam (120)'},
    {
      id: 'mistakes',
      label: `Bank Salah (${state.mistakeBank.length})`,
      highlight: state.mistakeBank.length > 0,
    },
    {id: 'drills', label: 'Latihan Produksi'},
    {id: 'diagnostic', label: `Diagnostik (${DIAGNOSTIC_BANK.length})`},
  ];

  const handleNavigate = (tab: MainTab, sub?: LearnSubTab | PracticeSubTab) => {
    setActiveTab(tab);
    if (tab === 'learn' && sub) setLearnSub(sub as LearnSubTab);
    if (tab === 'practice' && sub) setPracticeSub(sub as PracticeSubTab);
    window.scrollTo({top: 0, behavior: 'smooth'});
  };

  return (
    <div className="min-h-screen bg-slate-50 pb-20 text-slate-900 md:pb-10 dark:bg-slate-950 dark:text-slate-100">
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

            {learnSub === 'srs' && (
              <SrsFlashcardView
                key={srsInitialDeck}
                state={state}
                onRate={rateSrsCard}
                onMarkStatus={markCardStatus}
                onBulkClearStatus={bulkClearStatus}
                onSetCardNote={setCardNote}
                initialDeck={srsInitialDeck}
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
          </div>
        )}

        {activeTab === 'analytics' && (
          <ProgressAnalyticsView
            state={state}
            onUpdateExamGoal={updateExamGoal}
            onUpdateReminder={updateReminder}
            onResetProgress={resetProgress}
            notify={pushToast}
          />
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
  );
}
