import {useCallback, useEffect, useRef, useState} from 'react';
import type {
  AppState,
  CategoryAccuracyEntry,
  CustomDeck,
  DiagnosticResult,
  ExamGoal,
  MockExamRecord,
  QuizSessionRecord,
  ReminderSettings,
  SrsCardState,
  SrsRating,
  UserProfile,
} from '../types';
import {
  createDefaultState,
  loadAppState,
  mergeAppStates,
  saveAppStateVerified,
  validateAndNormalizeState,
} from '../utils/storage';
import {scheduleSrsCard, toDateKey, updateStreakWithFreeze} from '../utils/srs';
import {
  MAX_CARD_NOTES,
  MAX_NOTE_LENGTH,
  recordMistakes,
  resolveMistake,
  type MistakeInput,
} from '../utils/mistakes';

export function useAppState(notify: (msg: string, tone?: 'info' | 'success' | 'error') => void) {
  const [state, setState] = useState<AppState>(() => {
    const loaded = loadAppState();
    return loaded.state;
  });

  const notifyRef = useRef(notify);
  notifyRef.current = notify;

  // Persist helper with read-back verification and rollback
  const commit = useCallback((updater: (prev: AppState) => AppState, onSavedMsg?: string) => {
    setState((prev) => {
      const next = updater(prev);
      const res = saveAppStateVerified(next);
      if (!res.ok) {
        notifyRef.current(res.error || 'Gagal menyimpan perubahan ke penyimpanan lokal.', 'error');
        return prev;
      }
      if (onSavedMsg) notifyRef.current(onSavedMsg, 'success');
      return next;
    });
  }, []);

  // Study Reminder check every 60 seconds when enabled
  useEffect(() => {
    if (!state.reminder.enabled) return;

    const checkReminder = () => {
      const now = new Date();
      const todayKey = toDateKey(now);
      const currentHHMM = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      if (currentHHMM >= state.reminder.time && state.reminder.lastNotifiedDate !== todayKey) {
        const dueCount = Object.values(state.srs).filter((c) => c.due <= todayKey).length;
        const body =
          dueCount > 0
            ? `Ada ${dueCount} kartu SRS jatuh tempo hari ini. Yuk jaga streak belajarmu!`
            : 'Waktunya sesi belajar harian JLPT N2 di N2 Jago!';
        if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
          try {
            new Notification('Pengingat Belajar N2 Jago', {
              body,
              icon: `${import.meta.env.BASE_URL}pwa-192x192.png`,
            });
          } catch {
            notifyRef.current(body, 'info');
          }
        } else {
          notifyRef.current(body, 'info');
        }
        commit((prev) => ({
          ...prev,
          reminder: {...prev.reminder, lastNotifiedDate: todayKey},
        }));
      }
    };

    checkReminder();
    const timer = window.setInterval(checkReminder, 60_000);
    return () => window.clearInterval(timer);
  }, [state.reminder.enabled, state.reminder.time, state.reminder.lastNotifiedDate, state.srs, commit]);

  const applyActivityAndStreak = (
    prev: AppState,
    delta: {xp: number; reviews?: number; newCards?: number; quizzes?: number}
  ): {next: AppState; freezeUsed: boolean} => {
    const todayKey = toDateKey();
    const streakRes = updateStreakWithFreeze(
      {
        streak: prev.streak,
        bestStreak: prev.bestStreak,
        lastStudyDate: prev.lastStudyDate,
        lastFreezeUsedWeek: prev.lastFreezeUsedWeek,
        freezeCountUsed: prev.freezeCountUsed,
      },
      todayKey
    );

    const prevAct = prev.activity[todayKey] || {
      date: todayKey,
      reviews: 0,
      newCards: 0,
      xp: 0,
      quizzes: 0,
    };
    const nextAct = {
      date: todayKey,
      reviews: prevAct.reviews + (delta.reviews ?? 0),
      newCards: prevAct.newCards + (delta.newCards ?? 0),
      xp: prevAct.xp + delta.xp,
      quizzes: prevAct.quizzes + (delta.quizzes ?? 0),
    };

    const next: AppState = {
      ...prev,
      xp: prev.xp + delta.xp,
      streak: streakRes.streak,
      bestStreak: streakRes.bestStreak,
      lastStudyDate: streakRes.lastStudyDate,
      lastFreezeUsedWeek: streakRes.lastFreezeUsedWeek,
      freezeCountUsed: streakRes.freezeCountUsed,
      activity: {
        ...prev.activity,
        [todayKey]: nextAct,
      },
      records: {
        ...prev.records,
        bestDailyReviews: Math.max(prev.records.bestDailyReviews, nextAct.reviews),
      },
    };
    return {next, freezeUsed: streakRes.usedFreezeNow};
  };

  const rateSrsCard = useCallback(
    (id: string, deck: SrsCardState['deck'], rating: SrsRating) => {
      let freezeNotified = false;
      commit((prev) => {
        const todayKey = toDateKey();
        const isNew = !prev.srs[id];
        const scheduled = scheduleSrsCard(prev.srs[id], id, deck, rating, todayKey);
        const xpGain = rating === 'again' ? 2 : rating === 'hard' ? 4 : rating === 'good' ? 6 : 8;
        const {next, freezeUsed} = applyActivityAndStreak(prev, {
          xp: xpGain,
          reviews: 1,
          newCards: isNew ? 1 : 0,
        });
        freezeNotified = freezeUsed;

        // Keep legacy summary sets cleanly synced
        let masteredKanji = next.masteredKanji;
        let hardKanji = next.hardKanji;
        let masteredKotoba = next.masteredKotoba;
        let hardKotoba = next.hardKotoba;
        let learnedBunpou = next.learnedBunpou;

        if (deck === 'kanji') {
          if (rating === 'good' || rating === 'easy') {
            masteredKanji = Array.from(new Set([...masteredKanji, id]));
            hardKanji = hardKanji.filter((x) => x !== id);
          } else {
            hardKanji = Array.from(new Set([...hardKanji, id]));
          }
        } else if (deck === 'kotoba') {
          if (rating === 'good' || rating === 'easy') {
            masteredKotoba = Array.from(new Set([...masteredKotoba, id]));
            hardKotoba = hardKotoba.filter((x) => x !== id);
          } else {
            hardKotoba = Array.from(new Set([...hardKotoba, id]));
          }
        } else if (deck === 'bunpou' && (rating === 'good' || rating === 'easy')) {
          learnedBunpou = Array.from(new Set([...learnedBunpou, id]));
        }

        return {
          ...next,
          srs: {...next.srs, [id]: scheduled},
          masteredKanji,
          hardKanji,
          masteredKotoba,
          hardKotoba,
          learnedBunpou,
        };
      });
      if (freezeNotified) {
        notifyRef.current('Streak Freeze mingguan otomatis dipakai untuk menyelamatkan streak kamu!', 'info');
      }
    },
    [commit]
  );

  const enqueueWrongToSrs = useCallback(
    (ids: string[], deck: SrsCardState['deck'] = 'error') => {
      if (ids.length === 0) return;
      commit((prev) => {
        const todayKey = toDateKey();
        const nextSrs = {...prev.srs};
        for (const id of ids) {
          nextSrs[id] = scheduleSrsCard(nextSrs[id], id, deck, 'again', todayKey);
          nextSrs[id].due = todayKey; // Make immediately reviewable
        }
        return {...prev, srs: nextSrs};
      });
    },
    [commit]
  );

  const recordQuizSession = useCallback(
    (
      category: CategoryAccuracyEntry['category'],
      correct: number,
      total: number,
      xpGain: number,
      completedId?: string
    ) => {
      if (total <= 0) return;
      commit((prev) => {
        const todayKey = toDateKey();
        const accPct = Math.round((correct / total) * 100);
        const {next} = applyActivityAndStreak(prev, {
          xp: xpGain,
          reviews: total,
          quizzes: 1,
        });
        const completedDokkai =
          category === 'dokkai' && completedId
            ? Array.from(new Set([...next.completedDokkai, completedId]))
            : next.completedDokkai;
        const completedListening =
          category === 'listening' && completedId
            ? Array.from(new Set([...next.completedListening, completedId]))
            : next.completedListening;

        return {
          ...next,
          completedDokkai,
          completedListening,
          accuracyHistory: [
            ...next.accuracyHistory,
            {date: todayKey, category, correct, total},
          ].slice(-300),
          records: {
            ...next.records,
            bestQuizAccuracy: Math.max(next.records.bestQuizAccuracy, accPct),
            totalSessions: next.records.totalSessions + 1,
          },
        };
      });
    },
    [commit]
  );

  const recordMockExam = useCallback(
    (record: MockExamRecord, wrongCardIds: string[]) => {
      commit((prev) => {
        const todayKey = toDateKey();
        const {next} = applyActivityAndStreak(prev, {
          xp: Math.max(40, Math.round(record.totalScore * 0.8)),
          reviews: 30,
          quizzes: 1,
        });

        const nextSrs = {...next.srs};
        for (const id of wrongCardIds) {
          const card = scheduleSrsCard(nextSrs[id], id, 'error', 'again', todayKey);
          card.due = todayKey;
          nextSrs[id] = card;
        }

        return {
          ...next,
          srs: nextSrs,
          mockHistory: [...next.mockHistory, record].slice(-50),
          records: {
            ...next.records,
            bestMockScore: Math.max(next.records.bestMockScore, record.totalScore),
            totalSessions: next.records.totalSessions + 1,
          },
        };
      });
    },
    [commit]
  );

  const recordDiagnostic = useCallback(
    (result: DiagnosticResult) => {
      commit((prev) => {
        const {next} = applyActivityAndStreak(prev, {
          xp: 50,
          reviews: result.totalQuestions,
          quizzes: 1,
        });
        return {
          ...next,
          lastDiagnostic: result,
          records: {...next.records, totalSessions: next.records.totalSessions + 1},
        };
      });
    },
    [commit]
  );

  const toggleLearnedBunpou = useCallback(
    (id: string) => {
      commit((prev) => {
        const exists = prev.learnedBunpou.includes(id);
        const learnedBunpou = exists
          ? prev.learnedBunpou.filter((x) => x !== id)
          : [...prev.learnedBunpou, id];
        const {next} = exists
          ? {next: prev}
          : applyActivityAndStreak(prev, {xp: 8, reviews: 1});
        return {...next, learnedBunpou};
      });
    },
    [commit]
  );

  const updateExamGoal = useCallback(
    (patch: Partial<ExamGoal>) => {
      commit(
        (prev) => ({...prev, examGoal: {...prev.examGoal, ...patch}}),
        'Target ujian & kuota harian diperbarui.'
      );
    },
    [commit]
  );

  const updateReminder = useCallback(
    (patch: Partial<ReminderSettings>) => {
      commit((prev) => ({...prev, reminder: {...prev.reminder, ...patch}}));
    },
    [commit]
  );

  const updateFurigana = useCallback(
    (patch: Partial<AppState['furigana']>) => {
      commit((prev) => ({...prev, furigana: {...prev.furigana, ...patch}}));
    },
    [commit]
  );

  const upsertCustomDeck = useCallback(
    (deck: CustomDeck) => {
      commit((prev) => {
        const idx = prev.customDecks.findIndex((d) => d.id === deck.id);
        const customDecks =
          idx >= 0
            ? prev.customDecks.map((d) => (d.id === deck.id ? deck : d))
            : [...prev.customDecks, deck];
        return {...prev, customDecks};
      });
    },
    [commit]
  );

  const deleteCustomDeck = useCallback(
    (deckId: string) => {
      commit(
        (prev) => ({
          ...prev,
          customDecks: prev.customDecks.filter((d) => d.id !== deckId),
        }),
        'Deck berhasil dihapus.'
      );
    },
    [commit]
  );

  const restoreBackup = useCallback(
    (rawJson: unknown, mode: 'merge' | 'replace') => {
      commit(
        (prev) =>
          mode === 'merge' ? mergeAppStates(prev, rawJson) : validateAndNormalizeState(rawJson),
        mode === 'merge'
          ? 'Backup berhasil digabungkan (XP, streak & riwayat tertinggi dipertahankan).'
          : 'Data berhasil ditimpa dari file backup.'
      );
    },
    [commit]
  );

  const markCardStatus = useCallback(
    (
      id: string,
      deck: 'kanji' | 'kotoba' | 'bunpou' | 'custom',
      status: 'mastered' | 'hard' | 'unmarked'
    ) => {
      commit((prev) => {
        const todayKey = toDateKey();
        let next = prev;
        if (status !== 'unmarked') {
          const applied = applyActivityAndStreak(prev, {
            xp: status === 'mastered' ? 6 : 3,
            reviews: 1,
          });
          next = applied.next;
        }

        const nextSrs = {...next.srs};
        if (status === 'mastered') {
          nextSrs[id] = scheduleSrsCard(nextSrs[id], id, deck, 'good', todayKey);
        } else if (status === 'hard') {
          nextSrs[id] = scheduleSrsCard(nextSrs[id], id, deck, 'hard', todayKey);
        } else {
          delete nextSrs[id];
        }

        let masteredKanji = next.masteredKanji;
        let hardKanji = next.hardKanji;
        let masteredKotoba = next.masteredKotoba;
        let hardKotoba = next.hardKotoba;
        let learnedBunpou = next.learnedBunpou;

        if (deck === 'kanji') {
          masteredKanji = masteredKanji.filter((x) => x !== id);
          hardKanji = hardKanji.filter((x) => x !== id);
          if (status === 'mastered') masteredKanji = [...masteredKanji, id];
          if (status === 'hard') hardKanji = [...hardKanji, id];
        } else if (deck === 'kotoba') {
          masteredKotoba = masteredKotoba.filter((x) => x !== id);
          hardKotoba = hardKotoba.filter((x) => x !== id);
          if (status === 'mastered') masteredKotoba = [...masteredKotoba, id];
          if (status === 'hard') hardKotoba = [...hardKotoba, id];
        } else if (deck === 'bunpou') {
          learnedBunpou = learnedBunpou.filter((x) => x !== id);
          if (status === 'mastered') learnedBunpou = [...learnedBunpou, id];
        }

        return {
          ...next,
          srs: nextSrs,
          masteredKanji,
          hardKanji,
          masteredKotoba,
          hardKotoba,
          learnedBunpou,
        };
      });
    },
    [commit]
  );

  const bulkClearStatus = useCallback(
    (ids: string[], deck: 'kanji' | 'kotoba' | 'bunpou', target: 'mastered' | 'hard') => {
      if (ids.length === 0) return;
      const idSet = new Set(ids);
      commit(
        (prev) => {
          const nextSrs = {...prev.srs};
          for (const id of idSet) {
            const card = nextSrs[id];
            if (!card) continue;
            if (target === 'mastered' && (card.lastRating === 'good' || card.lastRating === 'easy')) {
              delete nextSrs[id];
            } else if (target === 'hard' && (card.lastRating === 'hard' || card.lastRating === 'again')) {
              delete nextSrs[id];
            }
          }
          return {
            ...prev,
            srs: nextSrs,
            masteredKanji:
              deck === 'kanji' && target === 'mastered'
                ? prev.masteredKanji.filter((x) => !idSet.has(x))
                : prev.masteredKanji,
            hardKanji:
              deck === 'kanji' && target === 'hard'
                ? prev.hardKanji.filter((x) => !idSet.has(x))
                : prev.hardKanji,
            masteredKotoba:
              deck === 'kotoba' && target === 'mastered'
                ? prev.masteredKotoba.filter((x) => !idSet.has(x))
                : prev.masteredKotoba,
            hardKotoba:
              deck === 'kotoba' && target === 'hard'
                ? prev.hardKotoba.filter((x) => !idSet.has(x))
                : prev.hardKotoba,
            learnedBunpou:
              deck === 'bunpou' && target === 'mastered'
                ? prev.learnedBunpou.filter((x) => !idSet.has(x))
                : prev.learnedBunpou,
          };
        },
        target === 'mastered' ? 'Daftar hafal di cakupan ini direset.' : 'Daftar sulit di cakupan ini dihapus.'
      );
    },
    [commit]
  );

  const recordDetailedQuizSession = useCallback(
    (session: QuizSessionRecord) => {
      if (session.total <= 0) return;
      commit((prev) => {
        const todayKey = toDateKey();
        const xpGain = session.correct * 5 + 10;
        const {next} = applyActivityAndStreak(prev, {
          xp: xpGain,
          reviews: session.total,
          quizzes: 1,
        });
        return {
          ...next,
          quizSessions: [session, ...next.quizSessions].slice(0, 40),
          accuracyHistory: [
            ...next.accuracyHistory,
            {
              date: todayKey,
              category: session.dataset,
              correct: session.correct,
              total: session.total,
            },
          ].slice(-300),
          records: {
            ...next.records,
            bestQuizAccuracy: Math.max(next.records.bestQuizAccuracy, session.score),
            totalSessions: next.records.totalSessions + 1,
          },
        };
      });
    },
    [commit]
  );

  const clearQuizSessions = useCallback(() => {
    commit((prev) => ({...prev, quizSessions: []}), 'Riwayat sesi kuis berhasil dihapus.');
  }, [commit]);

  const updateProfile = useCallback(
    (patch: Partial<UserProfile>) => {
      commit(
        (prev) => ({
          ...prev,
          profile: {
            ...prev.profile,
            ...patch,
            displayName: (patch.displayName ?? prev.profile.displayName).trim().slice(0, 40) || 'Pembelajar N2',
          },
        }),
        'Profil pembelajar diperbarui.'
      );
    },
    [commit]
  );

  const setCardNote = useCallback(
    (cardId: string, note: string) => {
      const cleaned = note.trim().slice(0, MAX_NOTE_LENGTH);
      commit(
        (prev) => {
          const nextNotes = {...prev.cardNotes};
          if (!cleaned) {
            delete nextNotes[cardId];
          } else {
            if (!(cardId in nextNotes) && Object.keys(nextNotes).length >= MAX_CARD_NOTES) {
              return prev;
            }
            nextNotes[cardId] = cleaned;
          }
          return {...prev, cardNotes: nextNotes};
        },
        cleaned ? 'Catatan pribadi tersimpan.' : 'Catatan pribadi dihapus.'
      );
    },
    [commit]
  );

  const addMistakes = useCallback(
    (inputs: MistakeInput[]) => {
      if (!inputs || inputs.length === 0) return;
      commit((prev) => ({
        ...prev,
        mistakeBank: recordMistakes(prev.mistakeBank, inputs),
      }));
    },
    [commit]
  );

  const resolveMistakeItem = useCallback(
    (id: string) => {
      commit((prev) => ({
        ...prev,
        mistakeBank: resolveMistake(prev.mistakeBank, id),
      }));
    },
    [commit]
  );

  const clearMistakes = useCallback(() => {
    commit((prev) => ({...prev, mistakeBank: []}), 'Bank kesalahan berhasil dikosongkan.');
  }, [commit]);

  const applySyncedState = useCallback((next: AppState) => {
    const normalized = validateAndNormalizeState(next);
    saveAppStateVerified(normalized);
    setState(normalized);
  }, []);

  const resetProgress = useCallback(() => {
    commit(() => createDefaultState(), 'Semua progres berhasil direset.');
  }, [commit]);

  return {
    state,
    applySyncedState,
    rateSrsCard,
    markCardStatus,
    bulkClearStatus,
    enqueueWrongToSrs,
    recordQuizSession,
    recordDetailedQuizSession,
    clearQuizSessions,
    recordMockExam,
    recordDiagnostic,
    toggleLearnedBunpou,
    setCardNote,
    addMistakes,
    resolveMistakeItem,
    clearMistakes,
    updateExamGoal,
    updateReminder,
    updateFurigana,
    updateProfile,
    upsertCustomDeck,
    deleteCustomDeck,
    restoreBackup,
    resetProgress,
  };
}
