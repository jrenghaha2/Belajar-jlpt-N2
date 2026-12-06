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
import {LEECH_THRESHOLD, scheduleSrsCard, toDateKey, updateStreakWithFreeze} from '../utils/srs';
import {patchSyncMeta, recordTombstone, touchSyncField} from '../utils/syncMerge';
import {
  MAX_CARD_NOTES,
  MAX_NOTE_LENGTH,
  recordMistakes,
  resolveMistake,
  type MistakeInput,
} from '../utils/mistakes';

export interface CorruptRecoveryInfo {
  backupKey: string;
  raw: string;
  error: string;
}

export function useAppState(notify: (msg: string, tone?: 'info' | 'success' | 'error') => void) {
  const initialLoadRef = useRef<ReturnType<typeof loadAppState> | null>(null);
  if (initialLoadRef.current === null) {
    initialLoadRef.current = loadAppState();
  }

  const [state, setState] = useState<AppState>(() => initialLoadRef.current!.state);
  const [corruptRecovery, setCorruptRecovery] = useState<CorruptRecoveryInfo | null>(() => {
    const loaded = initialLoadRef.current!;
    if (loaded.corruptBackupKey && loaded.corruptRaw !== undefined) {
      return {
        backupKey: loaded.corruptBackupKey,
        raw: loaded.corruptRaw,
        error: loaded.error || 'Format data lokal rusak (JSON tidak valid).',
      };
    }
    return null;
  });

  const stateRef = useRef(state);
  stateRef.current = state;

  const corruptRecoveryRef = useRef(corruptRecovery);
  corruptRecoveryRef.current = corruptRecovery;

  const notifyRef = useRef(notify);
  notifyRef.current = notify;

  // Persist helper with read-back verification and rollback — strictly pure outside React setState updater
  const commit = useCallback((updater: (prev: AppState) => AppState, onSavedMsg?: string) => {
    const prev = stateRef.current;
    const next = updater(prev);
    if (corruptRecoveryRef.current) {
      // Hold changes in memory only so quarantined corrupt storage is never silently clobbered
      stateRef.current = next;
      setState(next);
      notifyRef.current(
        'Mode pemulihan data aktif: perubahan belum menimpa data lokal. Pilih Pulihkan Backup atau Mulai Baru.',
        'info'
      );
      return;
    }
    const res = saveAppStateVerified(next);
    if (!res.ok) {
      notifyRef.current(res.error || 'Gagal menyimpan perubahan ke penyimpanan lokal.', 'error');
      return;
    }
    stateRef.current = next;
    setState(next);
    if (onSavedMsg) notifyRef.current(onSavedMsg, 'success');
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
      let becameLeech = false;
      commit((prev) => {
        const nowMs = Date.now();
        const todayKey = toDateKey();
        const prevCard = prev.srs[id];
        const isNew = !prevCard;
        const scheduled = scheduleSrsCard(prevCard, id, deck, rating, todayKey, {nowMs});
        if ((prevCard?.lapses ?? 0) < LEECH_THRESHOLD && scheduled.lapses >= LEECH_THRESHOLD) {
          becameLeech = true;
        }
        const xpGain = rating === 'again' ? 2 : rating === 'hard' ? 4 : rating === 'good' ? 6 : 8;
        const {next, freezeUsed} = applyActivityAndStreak(prev, {
          xp: xpGain,
          reviews: 1,
          newCards: isNew ? 1 : 0,
        });
        freezeNotified = freezeUsed;

        // Keep legacy summary sets cleanly synced with LWW + tombstones
        let masteredKanji = next.masteredKanji;
        let hardKanji = next.hardKanji;
        let masteredKotoba = next.masteredKotoba;
        let hardKotoba = next.hardKotoba;
        let learnedBunpou = next.learnedBunpou;
        const touch: string[] = [`srs:${id}`];
        const tombstone: string[] = [];

        if (deck === 'kanji') {
          if (rating === 'good' || rating === 'easy') {
            masteredKanji = Array.from(new Set([...masteredKanji, id]));
            hardKanji = hardKanji.filter((x) => x !== id);
            touch.push(`mk:${id}`);
            tombstone.push(`hk:${id}`);
          } else {
            hardKanji = Array.from(new Set([...hardKanji, id]));
            touch.push(`hk:${id}`);
          }
        } else if (deck === 'kotoba') {
          if (rating === 'good' || rating === 'easy') {
            masteredKotoba = Array.from(new Set([...masteredKotoba, id]));
            hardKotoba = hardKotoba.filter((x) => x !== id);
            touch.push(`mw:${id}`);
            tombstone.push(`hw:${id}`);
          } else {
            hardKotoba = Array.from(new Set([...hardKotoba, id]));
            touch.push(`hw:${id}`);
          }
        } else if (deck === 'bunpou' && (rating === 'good' || rating === 'easy')) {
          learnedBunpou = Array.from(new Set([...learnedBunpou, id]));
          touch.push(`bp:${id}`);
        }

        return {
          ...next,
          srs: {...next.srs, [id]: scheduled},
          masteredKanji,
          hardKanji,
          masteredKotoba,
          hardKotoba,
          learnedBunpou,
          syncMeta: patchSyncMeta(next.syncMeta, {touch, tombstone}, nowMs),
        };
      });
      if (freezeNotified) {
        notifyRef.current(
          'Streak Freeze mingguan otomatis dipakai untuk menyelamatkan streak kamu!',
          'info'
        );
      }
      if (becameLeech) {
        notifyRef.current(
          'Kartu ini ditandai Leech (sering lupa ≥4×). Tambahkan catatan mnemonic atau tunda sementara agar fokus terjaga.',
          'info'
        );
      }
    },
    [commit]
  );

  const toggleSuspendSrsCard = useCallback(
    (id: string, deck: SrsCardState['deck']) => {
      let nextSuspended = false;
      commit((prev) => {
        const nowMs = Date.now();
        const todayKey = toDateKey();
        const cur = prev.srs[id] ?? {
          id,
          deck,
          reps: 0,
          interval: 1,
          ease: 2.5,
          lapses: 0,
          due: todayKey,
          lastReviewed: todayKey,
        };
        nextSuspended = !cur.suspended;
        const updated: SrsCardState = {
          ...cur,
          updatedAt: nowMs,
        };
        if (nextSuspended) {
          updated.suspended = true;
        } else {
          delete updated.suspended;
        }
        return {
          ...prev,
          srs: {...prev.srs, [id]: updated},
          syncMeta: touchSyncField(prev.syncMeta, `srs:${id}`, nowMs),
        };
      });
      notifyRef.current(
        nextSuspended
          ? 'Kartu ditunda sementara (tidak muncul di antrean harian sampai diaktifkan lagi).'
          : 'Kartu diaktifkan kembali ke antrean SRS.',
        'info'
      );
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
        const nowMs = Date.now();
        const exists = prev.learnedBunpou.includes(id);
        const learnedBunpou = exists
          ? prev.learnedBunpou.filter((x) => x !== id)
          : [...prev.learnedBunpou, id];
        const {next} = exists
          ? {next: prev}
          : applyActivityAndStreak(prev, {xp: 8, reviews: 1});
        return {
          ...next,
          learnedBunpou,
          syncMeta: exists
            ? recordTombstone(next.syncMeta, `bp:${id}`, nowMs)
            : touchSyncField(next.syncMeta, `bp:${id}`, nowMs),
        };
      });
    },
    [commit]
  );

  const updateExamGoal = useCallback(
    (patch: Partial<ExamGoal>) => {
      commit(
        (prev) => ({
          ...prev,
          examGoal: {...prev.examGoal, ...patch},
          syncMeta: touchSyncField(prev.syncMeta, 'examGoal'),
        }),
        'Target ujian & kuota harian diperbarui.'
      );
    },
    [commit]
  );

  const updateReminder = useCallback(
    (patch: Partial<ReminderSettings>) => {
      commit((prev) => ({
        ...prev,
        reminder: {...prev.reminder, ...patch},
        syncMeta: touchSyncField(prev.syncMeta, 'reminder'),
      }));
    },
    [commit]
  );

  const updateFurigana = useCallback(
    (patch: Partial<AppState['furigana']>) => {
      commit((prev) => ({
        ...prev,
        furigana: {...prev.furigana, ...patch},
        syncMeta: touchSyncField(prev.syncMeta, 'furigana'),
      }));
    },
    [commit]
  );

  const upsertCustomDeck = useCallback(
    (deck: CustomDeck) => {
      commit((prev) => {
        const nowMs = Date.now();
        const idx = prev.customDecks.findIndex((d) => d.id === deck.id);
        const customDecks =
          idx >= 0
            ? prev.customDecks.map((d) => (d.id === deck.id ? deck : d))
            : [...prev.customDecks, deck];
        return {
          ...prev,
          customDecks,
          syncMeta: touchSyncField(prev.syncMeta, `deck:${deck.id}`, nowMs),
        };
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
          syncMeta: recordTombstone(prev.syncMeta, `deck:${deckId}`),
        }),
        'Deck berhasil dihapus.'
      );
    },
    [commit]
  );

  const restoreBackup = useCallback(
    (rawJson: unknown, mode: 'merge' | 'replace') => {
      if (corruptRecoveryRef.current) {
        corruptRecoveryRef.current = null;
        setCorruptRecovery(null);
      }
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
        const nowMs = Date.now();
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
        const touch: string[] = [];
        const tombstone: string[] = [];
        if (status === 'mastered') {
          nextSrs[id] = scheduleSrsCard(nextSrs[id], id, deck, 'good', todayKey, {nowMs});
          touch.push(`srs:${id}`);
        } else if (status === 'hard') {
          nextSrs[id] = scheduleSrsCard(nextSrs[id], id, deck, 'hard', todayKey, {nowMs});
          touch.push(`srs:${id}`);
        } else {
          delete nextSrs[id];
          tombstone.push(`srs:${id}`);
        }

        let masteredKanji = next.masteredKanji;
        let hardKanji = next.hardKanji;
        let masteredKotoba = next.masteredKotoba;
        let hardKotoba = next.hardKotoba;
        let learnedBunpou = next.learnedBunpou;

        if (deck === 'kanji') {
          masteredKanji = masteredKanji.filter((x) => x !== id);
          hardKanji = hardKanji.filter((x) => x !== id);
          if (status === 'mastered') {
            masteredKanji = [...masteredKanji, id];
            touch.push(`mk:${id}`);
            tombstone.push(`hk:${id}`);
          } else if (status === 'hard') {
            hardKanji = [...hardKanji, id];
            touch.push(`hk:${id}`);
            tombstone.push(`mk:${id}`);
          } else {
            tombstone.push(`mk:${id}`, `hk:${id}`);
          }
        } else if (deck === 'kotoba') {
          masteredKotoba = masteredKotoba.filter((x) => x !== id);
          hardKotoba = hardKotoba.filter((x) => x !== id);
          if (status === 'mastered') {
            masteredKotoba = [...masteredKotoba, id];
            touch.push(`mw:${id}`);
            tombstone.push(`hw:${id}`);
          } else if (status === 'hard') {
            hardKotoba = [...hardKotoba, id];
            touch.push(`hw:${id}`);
            tombstone.push(`mw:${id}`);
          } else {
            tombstone.push(`mw:${id}`, `hw:${id}`);
          }
        } else if (deck === 'bunpou') {
          learnedBunpou = learnedBunpou.filter((x) => x !== id);
          if (status === 'mastered') {
            learnedBunpou = [...learnedBunpou, id];
            touch.push(`bp:${id}`);
          } else {
            tombstone.push(`bp:${id}`);
          }
        }

        return {
          ...next,
          srs: nextSrs,
          masteredKanji,
          hardKanji,
          masteredKotoba,
          hardKotoba,
          learnedBunpou,
          syncMeta: patchSyncMeta(next.syncMeta, {touch, tombstone}, nowMs),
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
          const nowMs = Date.now();
          const nextSrs = {...prev.srs};
          const tombstone: string[] = [];
          for (const id of idSet) {
            const card = nextSrs[id];
            if (card) {
              if (
                target === 'mastered' &&
                (card.lastRating === 'good' || card.lastRating === 'easy')
              ) {
                delete nextSrs[id];
                tombstone.push(`srs:${id}`);
              } else if (
                target === 'hard' &&
                (card.lastRating === 'hard' || card.lastRating === 'again')
              ) {
                delete nextSrs[id];
                tombstone.push(`srs:${id}`);
              }
            }
            if (deck === 'kanji') tombstone.push(`${target === 'mastered' ? 'mk' : 'hk'}:${id}`);
            else if (deck === 'kotoba')
              tombstone.push(`${target === 'mastered' ? 'mw' : 'hw'}:${id}`);
            else if (deck === 'bunpou' && target === 'mastered') tombstone.push(`bp:${id}`);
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
            syncMeta: patchSyncMeta(prev.syncMeta, {tombstone}, nowMs),
          };
        },
        target === 'mastered'
          ? 'Daftar hafal di cakupan ini direset.'
          : 'Daftar sulit di cakupan ini dihapus.'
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
            displayName:
              (patch.displayName ?? prev.profile.displayName).trim().slice(0, 40) ||
              'Pembelajar N2',
          },
          syncMeta: touchSyncField(prev.syncMeta, 'profile'),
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
          const nowMs = Date.now();
          const nextNotes = {...prev.cardNotes};
          if (!cleaned) {
            delete nextNotes[cardId];
            return {
              ...prev,
              cardNotes: nextNotes,
              syncMeta: recordTombstone(prev.syncMeta, `note:${cardId}`, nowMs),
            };
          } else {
            if (!(cardId in nextNotes) && Object.keys(nextNotes).length >= MAX_CARD_NOTES) {
              return prev;
            }
            nextNotes[cardId] = cleaned;
            return {
              ...prev,
              cardNotes: nextNotes,
              syncMeta: touchSyncField(prev.syncMeta, `note:${cardId}`, nowMs),
            };
          }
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
        syncMeta: patchSyncMeta(prev.syncMeta, {
          touch: inputs.map((i) => `mistake:${i.id}`),
        }),
      }));
    },
    [commit]
  );

  const resolveMistakeItem = useCallback(
    (id: string) => {
      commit((prev) => ({
        ...prev,
        mistakeBank: resolveMistake(prev.mistakeBank, id),
        syncMeta: recordTombstone(prev.syncMeta, `mistake:${id}`),
      }));
    },
    [commit]
  );

  const clearMistakes = useCallback(() => {
    commit(
      (prev) => ({
        ...prev,
        mistakeBank: [],
        syncMeta: recordTombstone(prev.syncMeta, 'mistakes:all'),
      }),
      'Bank kesalahan berhasil dikosongkan.'
    );
  }, [commit]);

  const applySyncedState = useCallback((next: AppState) => {
    const normalized = validateAndNormalizeState(next);
    if (corruptRecoveryRef.current) {
      corruptRecoveryRef.current = null;
      setCorruptRecovery(null);
    }
    saveAppStateVerified(normalized);
    stateRef.current = normalized;
    setState(normalized);
  }, []);

  const dismissAndResetCorrupt = useCallback(() => {
    const fresh = createDefaultState();
    corruptRecoveryRef.current = null;
    setCorruptRecovery(null);
    const res = saveAppStateVerified(fresh);
    if (!res.ok) {
      notifyRef.current(res.error || 'Gagal mereset penyimpanan lokal.', 'error');
      return;
    }
    stateRef.current = fresh;
    setState(fresh);
    notifyRef.current(
      'Penyimpanan lokal dimulai ulang. Salinan korup tetap diamankan di browser jika dibutuhkan.',
      'success'
    );
  }, []);

  const resetProgress = useCallback(() => {
    if (corruptRecoveryRef.current) {
      corruptRecoveryRef.current = null;
      setCorruptRecovery(null);
    }
    commit(() => createDefaultState(), 'Semua progres berhasil direset.');
  }, [commit]);

  return {
    state,
    corruptRecovery,
    dismissAndResetCorrupt,
    applySyncedState,
    rateSrsCard,
    toggleSuspendSrsCard,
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
