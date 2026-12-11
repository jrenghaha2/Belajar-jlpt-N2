import {useEffect, useMemo, useRef, useState} from 'react';
import {AlertTriangle, CheckCircle2, Clock, Headphones, Info, Play, RotateCcw, ShieldAlert, Square, Trash2, Trophy} from 'lucide-react';
import {DIAGNOSTIC_BANK} from '../data/diagnostic';
import {DOKKAI_PASSAGES} from '../data/dokkai';
import {LISTENING_QUESTIONS} from '../data/listening';
import type {AppState, DiagnosticQuestion, DokkaiPassage, ListeningQuestion, MockExamRecord} from '../types';
import {
  clearMockExamDraft,
  computeRemainingSecondsFromDeadline,
  loadMockExamDraft,
  resolveResumedSecondsLeft,
  saveMockExamDraft,
  type MockExamDraft,
  type MockExamScale,
} from '../utils/examDraft';
import {calculateJlptScore, calculateWrittenMockScore} from '../utils/jlptScoring';
import type {MistakeInput} from '../utils/mistakes';
import {stripRubyHtml} from '../utils/ruby';
import {shuffleArray, shuffleOptions} from '../utils/shuffle';
import {playListeningAudio, speakDialogue, stopSpeaking} from '../utils/tts';
import {RubyText} from './ShellComponents';
import {Jp} from './Jp';

type MockStage = 'intro' | 'sec1' | 'sec2' | 'sec3' | 'result';

interface ShuffledDiag extends DiagnosticQuestion {
  shuffled: ReturnType<typeof shuffleOptions>;
}

interface ShuffledDokkai {
  passage: DokkaiPassage;
  qs: (DokkaiPassage['qs'][number] & {shuffled: ReturnType<typeof shuffleOptions>})[];
}

interface ShuffledListening extends ListeningQuestion {
  shuffled: ReturnType<typeof shuffleOptions>;
}

const OFFICIAL_WRITTEN_COMBINED_SEC = 105 * 60; // Official JLPT N2: 105 min combined Language Knowledge + Reading

const SECTION_TIMERS_BY_SCALE: Record<MockExamScale, Record<'sec1' | 'sec2' | 'sec3', number>> = {
  official_n2: {
    sec1: OFFICIAL_WRITTEN_COMBINED_SEC, // Shared 105-min written clock (言語知識 + 読解)
    sec2: OFFICIAL_WRITTEN_COMBINED_SEC,
    sec3: 50 * 60, // Official JLPT N2: 50 min Listening
  },
  full_length: {
    sec1: 40 * 60, // 40 min Language Knowledge (40 items)
    sec2: 35 * 60, // 35 min Reading (7+ passages, 11+ questions)
    sec3: 36 * 60, // 36 min Listening (24 items across all 4 JLPT types)
  },
  mini: {
    sec1: 15 * 60, // 15 min Language Knowledge (15 items)
    sec2: 18 * 60, // 18 min Reading (3 passages)
    sec3: 22 * 60, // 22 min Listening (14 items)
  },
};

const SCALE_LABEL: Record<MockExamScale, string> = {
  official_n2: 'Waktu Resmi JLPT N2 (105+50 mnt)',
  full_length: 'Latihan Panjang',
  mini: 'Latihan Mini',
};

export function MockExamView({
  state,
  onFinishMock,
  onAddMistakes,
  onSessionActiveChange,
}: {
  state: AppState;
  onFinishMock: (record: MockExamRecord, wrongCardIds: string[]) => void;
  onAddMistakes?: (items: MistakeInput[]) => void;
  onSessionActiveChange?: (active: boolean) => void;
}) {
  const [examScale, setExamScale] = useState<MockExamScale>('full_length');
  const [examMode, setExamMode] = useState<'written' | 'full'>('written');
  const [stage, setStage] = useState<MockStage>('intro');
  const [seed, setSeed] = useState(0);
  const [savedDraft, setSavedDraft] = useState<MockExamDraft | null>(() => loadMockExamDraft());
  const [sec1Items, setSec1Items] = useState<ShuffledDiag[]>([]);
  const [sec2Items, setSec2Items] = useState<ShuffledDokkai[]>([]);
  const [sec3Items, setSec3Items] = useState<ShuffledListening[]>([]);

  const [sec1Ans, setSec1Ans] = useState<Record<string, number>>({});
  const [sec2Ans, setSec2Ans] = useState<Record<string, number>>({});
  const [sec3Ans, setSec3Ans] = useState<Record<string, number>>({});
  const [sec3Plays, setSec3Plays] = useState<Record<string, number>>({});
  const [audioErrorById, setAudioErrorById] = useState<Record<string, string>>({});
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [rate, setRate] = useState<0.8 | 1.0>(1.0);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [sectionEndsAt, setSectionEndsAt] = useState(0);
  const [startedAt, setStartedAt] = useState(0);
  const [resultSummary, setResultSummary] = useState<{
    record: MockExamRecord;
    breakdown: ReturnType<typeof calculateJlptScore> & {maxTotal?: number};
    wrongIds: string[];
    scale: MockExamScale;
  } | null>(null);

  const cancelAudioRef = useRef<(() => void) | null>(null);
  const timerExpireHandlerRef = useRef<() => void>(() => {});
  const latestDraftPayloadRef = useRef<Omit<MockExamDraft, 'version' | 'savedAt' | 'expiresAt'> | null>(
    null
  );

  useEffect(() => {
    return () => {
      cancelAudioRef.current?.();
      stopSpeaking();
      onSessionActiveChange?.(false);
    };
  }, [onSessionActiveChange]);

  const isActiveStage = stage === 'sec1' || stage === 'sec2' || stage === 'sec3';

  useEffect(() => {
    onSessionActiveChange?.(isActiveStage);
  }, [isActiveStage, onSessionActiveChange]);

  useEffect(() => {
    if (!isActiveStage || sec1Items.length === 0) {
      latestDraftPayloadRef.current = null;
      return;
    }
    const payload: Omit<MockExamDraft, 'version' | 'savedAt' | 'expiresAt'> = {
      examScale,
      examMode,
      stage,
      seed,
      startedAt,
      secondsLeft,
      sectionEndsAt: sectionEndsAt > 0 ? sectionEndsAt : undefined,
      sec1Ids: sec1Items.map((q) => q.id),
      sec2PassageIds: sec2Items.map((b) => b.passage.id),
      sec3Ids: sec3Items.map((l) => l.id),
      sec1Ans,
      sec2Ans,
      sec3Ans,
      sec3Plays,
    };
    latestDraftPayloadRef.current = payload;
  }, [
    isActiveStage,
    examScale,
    examMode,
    stage,
    seed,
    startedAt,
    secondsLeft,
    sectionEndsAt,
    sec1Items,
    sec2Items,
    sec3Items,
    sec1Ans,
    sec2Ans,
    sec3Ans,
    sec3Plays,
  ]);

  // Persist draft immediately on section/answer/play changes
  useEffect(() => {
    if (!latestDraftPayloadRef.current) return;
    const saved = saveMockExamDraft(latestDraftPayloadRef.current);
    if (saved) setSavedDraft(saved);
  }, [stage, sec1Ans, sec2Ans, sec3Ans, sec3Plays, sec1Items, sec2Items, sec3Items]);

  // Persist countdown every 5 seconds & on page hide/unload
  useEffect(() => {
    if (!isActiveStage) return;
    if (secondsLeft > 0 && secondsLeft % 5 === 0 && latestDraftPayloadRef.current) {
      saveMockExamDraft(latestDraftPayloadRef.current);
    }
  }, [isActiveStage, secondsLeft]);

  useEffect(() => {
    if (!isActiveStage) return;
    const flushDraft = () => {
      if (latestDraftPayloadRef.current) {
        saveMockExamDraft(latestDraftPayloadRef.current);
      }
    };
    window.addEventListener('beforeunload', flushDraft);
    window.addEventListener('pagehide', flushDraft);
    return () => {
      window.removeEventListener('beforeunload', flushDraft);
      window.removeEventListener('pagehide', flushDraft);
    };
  }, [isActiveStage]);

  const activeTimers = SECTION_TIMERS_BY_SCALE[examScale];

  const resumeFromDraft = (draft: MockExamDraft) => {
    const diagById = new Map(DIAGNOSTIC_BANK.map((q) => [q.id, q]));
    const dokkaiById = new Map(DOKKAI_PASSAGES.map((p) => [p.id, p]));
    const listenById = new Map(LISTENING_QUESTIONS.map((l) => [l.id, l]));

    const s1: ShuffledDiag[] = draft.sec1Ids
      .map((id) => diagById.get(id))
      .filter((q): q is DiagnosticQuestion => Boolean(q))
      .map((q, i) => ({
        ...q,
        shuffled: shuffleOptions(q.opts, q.a, `mock_s1_${draft.seed}_${i}`),
      }));

    const s2: ShuffledDokkai[] = draft.sec2PassageIds
      .map((id) => dokkaiById.get(id))
      .filter((p): p is DokkaiPassage => Boolean(p))
      .map((passage, pIdx) => ({
        passage,
        qs: passage.qs.map((q, qIdx) => ({
          ...q,
          shuffled: shuffleOptions(q.opts, q.a, `mock_s2_${draft.seed}_${pIdx}_${qIdx}`),
        })),
      }));

    const s3: ShuffledListening[] = draft.sec3Ids
      .map((id) => listenById.get(id))
      .filter((l): l is ListeningQuestion => Boolean(l))
      .map((item, i) => ({
        ...item,
        shuffled: shuffleOptions(item.opts, item.a, `mock_s3_${draft.seed}_${i}`),
      }));

    if (s1.length === 0 || s2.length === 0) {
      clearMockExamDraft();
      setSavedDraft(null);
      return;
    }

    const now = Date.now();
    const resumedSeconds = resolveResumedSecondsLeft(draft, now);
    const resumedEndsAt =
      draft.examScale === 'official_n2' && typeof draft.sectionEndsAt === 'number'
        ? draft.sectionEndsAt
        : now + resumedSeconds * 1000;

    setExamScale(draft.examScale);
    setExamMode(draft.examMode);
    setSeed(draft.seed);
    setSec1Items(s1);
    setSec2Items(s2);
    setSec3Items(s3);
    setSec1Ans(draft.sec1Ans);
    setSec2Ans(draft.sec2Ans);
    setSec3Ans(draft.sec3Ans);
    setSec3Plays(draft.sec3Plays);
    setAudioErrorById({});
    setStartedAt(draft.startedAt);
    setSectionEndsAt(resumedEndsAt);
    setSecondsLeft(resumedSeconds);
    setResultSummary(null);
    setStage(draft.stage);
  };

  const discardDraft = () => {
    clearMockExamDraft();
    setSavedDraft(null);
  };

  const startExam = () => {
    clearMockExamDraft();
    setSavedDraft(null);
    const nextSeed = Date.now();
    const isLongBank = examScale === 'full_length' || examScale === 'official_n2';
    const langCount = isLongBank ? 40 : 15;
    const n2Lang = shuffleArray(
      DIAGNOSTIC_BANK.filter((q) => q.lv === state.examGoal.targetLevel)
    ).slice(0, langCount);
    const s1: ShuffledDiag[] = n2Lang.map((q, i) => ({
      ...q,
      shuffled: shuffleOptions(q.opts, q.a, `mock_s1_${nextSeed}_${i}`),
    }));

    // Pick diverse Dokkai passages: 6 passages (>=10 qs) in Penuh mode, 3 passages in Mini mode
    const shortPool = shuffleArray(DOKKAI_PASSAGES.filter((p) => p.lv === 'Pendek'));
    const midPool = shuffleArray(DOKKAI_PASSAGES.filter((p) => p.lv === 'Menengah'));
    const longPool = shuffleArray(DOKKAI_PASSAGES.filter((p) => p.lv === 'Panjang'));
    const cmpPool = shuffleArray(DOKKAI_PASSAGES.filter((p) => p.lv === 'Perbandingan'));
    const infoPool = shuffleArray(DOKKAI_PASSAGES.filter((p) => p.lv === 'Informasi'));

    let pickedPassages: DokkaiPassage[];
    if (isLongBank) {
      // Ensure >= 10 reading questions across all 5 JLPT N2 reading formats
      pickedPassages = [
        shortPool[0],
        midPool[0],
        midPool[1],
        longPool[0],
        longPool[1],
        cmpPool[0],
        infoPool[0],
      ].filter(Boolean);
      let totalQs = pickedPassages.reduce((sum, p) => sum + p.qs.length, 0);
      const extras = [...shortPool.slice(1), ...midPool.slice(2), ...cmpPool.slice(1), ...infoPool.slice(1)];
      for (const extra of extras) {
        if (totalQs >= 11) break;
        pickedPassages.push(extra);
        totalQs += extra.qs.length;
      }
    } else {
      pickedPassages = [
        shortPool[0],
        shuffleArray([...midPool, ...longPool])[0],
        shuffleArray([...cmpPool, ...infoPool])[0],
      ].filter(Boolean);
    }

    const s2: ShuffledDokkai[] = pickedPassages.map((passage, pIdx) => ({
      passage,
      qs: passage.qs.map((q, qIdx) => ({
        ...q,
        shuffled: shuffleOptions(q.opts, q.a, `mock_s2_${nextSeed}_${pIdx}_${qIdx}`),
      })),
    }));

    // Listening: 24 items (6 per section) in Long/Official mode, 14 items in Mini mode
    const s3Pool = isLongBank
      ? [
          ...shuffleArray(LISTENING_QUESTIONS.filter((l) => l.type === 'kadai')).slice(0, 6),
          ...shuffleArray(LISTENING_QUESTIONS.filter((l) => l.type === 'point')).slice(0, 6),
          ...shuffleArray(LISTENING_QUESTIONS.filter((l) => l.type === 'gaiyou')).slice(0, 6),
          ...shuffleArray(LISTENING_QUESTIONS.filter((l) => l.type === 'sokuji')).slice(0, 6),
        ]
      : [
          ...shuffleArray(LISTENING_QUESTIONS.filter((l) => l.type === 'kadai')).slice(0, 4),
          ...shuffleArray(LISTENING_QUESTIONS.filter((l) => l.type === 'point')).slice(0, 4),
          ...shuffleArray(LISTENING_QUESTIONS.filter((l) => l.type === 'gaiyou')).slice(0, 3),
          ...shuffleArray(LISTENING_QUESTIONS.filter((l) => l.type === 'sokuji')).slice(0, 3),
        ];
    const s3: ShuffledListening[] = s3Pool.map((item, i) => ({
      ...item,
      shuffled: shuffleOptions(item.opts, item.a, `mock_s3_${nextSeed}_${i}`),
    }));

    const startNow = Date.now();
    setSeed(nextSeed);
    setSec1Items(s1);
    setSec2Items(s2);
    setSec3Items(s3);
    setSec1Ans({});
    setSec2Ans({});
    setSec3Ans({});
    setSec3Plays({});
    setAudioErrorById({});
    setResultSummary(null);
    setStartedAt(startNow);
    setSectionEndsAt(startNow + activeTimers.sec1 * 1000);
    setSecondsLeft(activeTimers.sec1);
    setStage('sec1');
  };

  const startSection = (next: 'sec1' | 'sec2' | 'sec3') => {
    cancelAudioRef.current?.();
    stopSpeaking();
    setPlayingId(null);
    // In Official JLPT N2 mode, sec1 (言語知識) and sec2 (読解) share ONE continuous 105-minute clock
    const keepSharedWrittenClock =
      examScale === 'official_n2' &&
      (stage === 'sec1' || stage === 'sec2') &&
      (next === 'sec1' || next === 'sec2');
    if (!keepSharedWrittenClock) {
      const dur = activeTimers[next];
      setSectionEndsAt(Date.now() + dur * 1000);
      setSecondsLeft(dur);
    }
    setStage(next);
  };

  const finishExam = () => {
    cancelAudioRef.current?.();
    stopSpeaking();
    setPlayingId(null);
    clearMockExamDraft();
    setSavedDraft(null);

    const wrongIds: string[] = [];
    const mistakeInputs: MistakeInput[] = [];

    let s1Correct = 0;
    for (const q of sec1Items) {
      if (sec1Ans[q.id] === q.shuffled.correctIndex) {
        s1Correct += 1;
      } else {
        if (q.tags && q.tags.length > 0) wrongIds.push(...q.tags);
        else wrongIds.push(q.id);
        mistakeInputs.push({
          id: `mock_s1_${q.id}`,
          source: 'mock',
          categoryLabel: `Mock 言語知識 · ${q.type}`,
          prompt: q.q,
          options: q.shuffled.options,
          correctIndex: q.shuffled.correctIndex,
          lastPickedIndex: sec1Ans[q.id],
          explanation: q.d || `Jawaban benar: ${q.shuffled.options[q.shuffled.correctIndex]}`,
        });
      }
    }

    let s2Correct = 0;
    let s2Total = 0;
    for (const block of sec2Items) {
      block.qs.forEach((q, qIdx) => {
        s2Total += 1;
        const key = `${block.passage.id}_${qIdx}`;
        if (sec2Ans[key] === q.shuffled.correctIndex) {
          s2Correct += 1;
        } else {
          wrongIds.push(`dokkai_${key}`);
          mistakeInputs.push({
            id: `mock_s2_${key}`,
            source: 'mock',
            categoryLabel: `Mock 読解 · ${block.passage.title}`,
            prompt: stripRubyHtml(q.q),
            options: q.shuffled.options.map(stripRubyHtml),
            correctIndex: q.shuffled.correctIndex,
            lastPickedIndex: sec2Ans[key],
            explanation: stripRubyHtml(q.d),
          });
        }
      });
    }

    let s3Correct = 0;
    if (examMode === 'full') {
      for (const q of sec3Items) {
        if (sec3Ans[q.id] === q.shuffled.correctIndex) {
          s3Correct += 1;
        } else {
          wrongIds.push(q.id);
          mistakeInputs.push({
            id: `mock_s3_${q.id}`,
            source: 'mock',
            categoryLabel: `Mock 聴解 · ${q.typeLabel}`,
            prompt: `${q.situation} — ${q.q}`,
            options: q.shuffled.options,
            correctIndex: q.shuffled.correctIndex,
            lastPickedIndex: sec3Ans[q.id],
            explanation: q.d,
          });
        }
      }
    }

    const breakdown =
      examMode === 'written'
        ? calculateWrittenMockScore(
            {correct: s1Correct, total: sec1Items.length},
            {correct: s2Correct, total: s2Total},
            state.examGoal.targetLevel
          )
        : {
            ...calculateJlptScore(
              {correct: s1Correct, total: sec1Items.length},
              {correct: s2Correct, total: s2Total},
              {correct: s3Correct, total: sec3Items.length},
              state.examGoal.targetLevel
            ),
            maxTotal: 180,
          };

    const uniqueWrong = Array.from(new Set(wrongIds));
    const record: MockExamRecord = {
      id: `mock_${Date.now()}`,
      date: new Date().toISOString().slice(0, 10),
      mode: examMode,
      langScore: breakdown.langScore,
      readingScore: breakdown.readingScore,
      listeningScore: breakdown.listeningScore,
      totalScore: breakdown.totalScore,
      passed: breakdown.passedEligible,
      durationSec: Math.max(1, Math.round((Date.now() - startedAt) / 1000)),
      wrongCount: uniqueWrong.length,
    };

    if (mistakeInputs.length > 0) {
      onAddMistakes?.(mistakeInputs);
    }

    setResultSummary({record, breakdown, wrongIds: uniqueWrong, scale: examScale});
    setStage('result');
    onFinishMock(record, uniqueWrong);
  };

  useEffect(() => {
    timerExpireHandlerRef.current = () => {
      if (examScale === 'official_n2' && (stage === 'sec1' || stage === 'sec2')) {
        if (examMode === 'written') finishExam();
        else startSection('sec3');
        return;
      }
      if (stage === 'sec1') startSection('sec2');
      else if (stage === 'sec2') {
        if (examMode === 'written') finishExam();
        else startSection('sec3');
      } else if (stage === 'sec3') {
        finishExam();
      }
    };
  });

  // Drift-free wall-clock countdown (stays accurate even when tab is backgrounded)
  useEffect(() => {
    if (stage !== 'sec1' && stage !== 'sec2' && stage !== 'sec3') return;
    if (sectionEndsAt <= 0) return;

    const syncClock = () => {
      const rem = computeRemainingSecondsFromDeadline(sectionEndsAt, Date.now());
      setSecondsLeft(rem);
      if (rem <= 0) {
        timerExpireHandlerRef.current();
      }
    };

    syncClock();
    const interval = window.setInterval(syncClock, 500);
    window.addEventListener('visibilitychange', syncClock);
    window.addEventListener('focus', syncClock);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('visibilitychange', syncClock);
      window.removeEventListener('focus', syncClock);
    };
  }, [stage, sectionEndsAt]);

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const playListeningMock = (item: ShuffledListening) => {
    if (playingId === item.id) {
      cancelAudioRef.current?.();
      setPlayingId(null);
      return;
    }
    const used = sec3Plays[item.id] || 0;
    if (used >= 1) return; // Official JLPT strict 1x play limit in Mock Exam!

    setAudioErrorById((prev) => {
      if (!prev[item.id]) return prev;
      const next = {...prev};
      delete next[item.id];
      return next;
    });
    setPlayingId(item.id);

    let playQuotaConsumed = false;
    const consumePlayQuotaOnce = () => {
      if (playQuotaConsumed) return;
      playQuotaConsumed = true;
      setSec3Plays((p) => ({...p, [item.id]: (p[item.id] || 0) + 1}));
    };

    const handleAudioFailed = () => {
      setPlayingId(null);
      setAudioErrorById((prev) => ({
        ...prev,
        [item.id]:
          'Audio gagal diputar (MP3 & suara perangkat tidak tersedia). Kuota 1x putar tidak dikurangi — silakan coba lagi.',
      }));
    };

    const startTtsFallback = () => {
      cancelAudioRef.current = speakDialogue(item.lines, {
        rate,
        onPlayStart: consumePlayQuotaOnce,
        onComplete: () => setPlayingId(null),
        onError: handleAudioFailed,
      });
    };

    if (item.audioUrl) {
      cancelAudioRef.current = playListeningAudio(item.audioUrl, {
        rate,
        onPlayStart: consumePlayQuotaOnce,
        onComplete: () => setPlayingId(null),
        onError: startTtsFallback,
      });
    } else {
      startTtsFallback();
    }
  };

  const totalSec2Qs = useMemo(
    () => sec2Items.reduce((sum, b) => sum + b.qs.length, 0),
    [sec2Items]
  );

  if (stage === 'intro') {
    const isWritten = examMode === 'written';
    const isOfficialN2 = examScale === 'official_n2';
    const isFullLength = examScale === 'full_length';
    const isLongBank = isOfficialN2 || isFullLength;
    const passText = isWritten
      ? state.examGoal.targetLevel === 'N2'
        ? '≥60/120'
        : '≥64/120'
      : state.examGoal.targetLevel === 'N2'
        ? '≥90/180'
        : '≥95/180';

    return (
      <div className="mx-auto max-w-3xl space-y-4">
        {savedDraft && (
          <div
            role="region"
            aria-label="Lanjutkan ujian Mock Exam"
            className="rounded-xl border border-amber-300 bg-amber-50/90 p-4 shadow-2xs dark:border-amber-600/60 dark:bg-amber-950/50"
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="flex items-center gap-1.5 text-sm font-bold text-amber-950 dark:text-amber-100">
                  <RotateCcw className="h-4 w-4 text-amber-700 dark:text-amber-300" />
                  <span>Lanjutkan ujian</span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-amber-900 dark:text-amber-200">
                  Sesi Mock Exam ({SCALE_LABEL[savedDraft.examScale]} ·{' '}
                  {savedDraft.examMode === 'full' ? '180 Poin' : '120 Poin'}) tersimpan pada{' '}
                  <strong>
                    {savedDraft.stage === 'sec1'
                      ? 'Bagian 1 (言語知識)'
                      : savedDraft.stage === 'sec2'
                        ? 'Bagian 2 (読解)'
                        : 'Bagian 3 (聴解)'}
                  </strong>{' '}
                  · Sisa waktu {formatTimer(resolveResumedSecondsLeft(savedDraft))} ·{' '}
                  {Object.keys(savedDraft.sec1Ans).length +
                    Object.keys(savedDraft.sec2Ans).length +
                    Object.keys(savedDraft.sec3Ans).length}{' '}
                  jawaban terjawab.{' '}
                  <span className="opacity-85">
                    {savedDraft.examScale === 'official_n2'
                      ? '(Timer real-time tetap berjalan saat halaman ditutup)'
                      : '(Timer dijeda saat halaman ditutup)'}
                  </span>
                </p>
              </div>
              <div className="flex shrink-0 flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => resumeFromDraft(savedDraft)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-amber-700"
                >
                  <Play className="h-3.5 w-3.5" />
                  <span>Lanjutkan Ujian</span>
                </button>
                <button
                  type="button"
                  onClick={discardDraft}
                  className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-white px-3 py-2 text-xs font-semibold text-amber-900 transition hover:bg-amber-100 dark:border-amber-700 dark:bg-amber-900/40 dark:text-amber-100"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Hapus Draf</span>
                </button>
              </div>
            </div>
          </div>
        )}

        <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs font-semibold tracking-wider text-sky-600 uppercase dark:text-sky-400">
            {isOfficialN2
              ? 'Mode Waktu Resmi JLPT N2 (105 mnt Tulis + 50 mnt Listening)'
              : isFullLength
                ? 'Latihan Panjang (Estimasi Linear Non-IRT)'
                : 'Latihan Mini (Cepat · Skor Indikatif)'}
            {' · '}
            {isWritten ? '2 Bagian · 120 Poin' : '3 Bagian + Audio · 180 Poin'}
          </div>
          <h2 className="mt-1 text-xl font-bold text-slate-900 dark:text-white">
            Mock Exam JLPT {state.examGoal.targetLevel} (<span className="jp" lang="ja">模擬試験</span>)
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            {isOfficialN2
              ? `Mengikuti struktur waktu resmi JLPT N2: 105 menit gabungan untuk 言語知識 & 読解 (bebas berpindah antar dua bagian) serta 50 menit untuk 聴解. Timer berjalan real-time. Batas referensi ${passText} & tiap bagian ≥19/60.`
              : isFullLength
                ? `Paket latihan panjang dengan jumlah soal diperbesar agar tiap soal menggeser skor ±1,5–5 poin (batas referensi ${passText} serta tiap bagian ≥19/60). Semua soal salah otomatis masuk SRS & Bank Salah.`
                : `Latihan singkat untuk pemanasan. Karena jumlah soal terbatas, hasil Latihan Mini hanya menampilkan skor indikatif.`}
          </p>

          {/* Scale Selector: Waktu Resmi JLPT N2 vs Latihan Panjang vs Latihan Mini */}
          <div className="mt-4 space-y-2.5">
            <div>
              <div className="mb-1.5 text-[11px] font-bold tracking-wide text-slate-500 uppercase dark:text-slate-400">
                1. Pilih Mode Waktu &amp; Panjang Paket
              </div>
              <div className="flex flex-wrap gap-2" role="group" aria-label="Pilih panjang paket Mock Exam">
                <button
                  type="button"
                  onClick={() => setExamScale('official_n2')}
                  className={`rounded-lg border px-3.5 py-2 text-xs font-bold transition ${
                    isOfficialN2
                      ? 'border-sky-600 bg-sky-600 text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  Waktu Resmi JLPT N2 · 105 + 50 Menit
                </button>
                <button
                  type="button"
                  onClick={() => setExamScale('full_length')}
                  className={`rounded-lg border px-3.5 py-2 text-xs font-bold transition ${
                    isFullLength
                      ? 'border-sky-600 bg-sky-600 text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  Latihan Panjang · Estimasi Linear
                </button>
                <button
                  type="button"
                  onClick={() => setExamScale('mini')}
                  className={`rounded-lg border px-3.5 py-2 text-xs font-semibold transition ${
                    examScale === 'mini'
                      ? 'border-sky-600 bg-sky-600 text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  Latihan Mini · Cepat (Indikatif)
                </button>
              </div>
            </div>

            <div>
              <div className="mb-1.5 text-[11px] font-bold tracking-wide text-slate-500 uppercase dark:text-slate-400">
                2. Pilih Format Bagian
              </div>
              <div className="flex flex-wrap gap-2" role="group" aria-label="Pilih mode Mock Exam">
                <button
                  type="button"
                  onClick={() => setExamMode('written')}
                  className={`rounded-lg border px-3.5 py-2 text-xs font-bold transition ${
                    isWritten
                      ? 'border-slate-900 bg-slate-900 text-white dark:border-sky-500 dark:bg-sky-500/20 dark:text-sky-200'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  Ujian Tulis · 2 Bagian (120 Poin)
                </button>
                <button
                  type="button"
                  onClick={() => setExamMode('full')}
                  className={`rounded-lg border px-3.5 py-2 text-xs font-semibold transition ${
                    !isWritten
                      ? 'border-slate-900 bg-slate-900 text-white dark:border-sky-500 dark:bg-sky-500/20 dark:text-sky-200'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  Lengkap + Audio · 3 Bagian (180 Poin)
                </button>
              </div>
            </div>
          </div>

          <div className={`mt-5 grid gap-3 ${isWritten ? 'sm:grid-cols-2' : 'sm:grid-cols-3'}`}>
            <div className="rounded-lg border border-slate-200 p-3.5 dark:border-slate-800">
              <div className="jp text-xs font-bold text-slate-900 dark:text-white" lang="ja">
                1. 言語知識 (文字・語彙・文法)
              </div>
              <div className="mt-1 text-xs text-slate-500 tabular dark:text-slate-400">
                {isOfficialN2
                  ? '40 soal · 105 menit gabungan dengan 読解'
                  : isFullLength
                    ? '40 soal · 40 menit · ±1,5 poin/soal'
                    : '15 soal · 15 menit · ±4,0 poin/soal'}
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 p-3.5 dark:border-slate-800">
              <div className="jp text-xs font-bold text-slate-900 dark:text-white" lang="ja">
                2. 読解 (Reading)
              </div>
              <div className="mt-1 text-xs text-slate-500 tabular dark:text-slate-400">
                {isOfficialN2
                  ? '7 bacaan (11+ soal) · berbagi timer 105 menit'
                  : isFullLength
                    ? '7 bacaan (11+ soal) · 35 menit · ±5 poin/soal'
                    : '3 bacaan (~5 soal) · 18 menit · ±12 poin/soal'}
              </div>
            </div>
            {!isWritten && (
              <div className="rounded-lg border border-slate-200 p-3.5 dark:border-slate-800">
                <div className="jp text-xs font-bold text-slate-900 dark:text-white" lang="ja">
                  3. 聴解 (Audio Dua Suara)
                </div>
                <div className="mt-1 text-xs text-slate-500 tabular dark:text-slate-400">
                  {isOfficialN2
                    ? '24 soal (4 tipe JLPT) · 1x putar · 50 menit'
                    : isLongBank
                      ? '24 soal (4 tipe JLPT) · 1x putar · 36 menit'
                      : '14 soal (4 tipe JLPT) · 1x putar · 22 menit'}
                </div>
              </div>
            )}
          </div>

          {/* Linear Estimate Disclaimer */}
          <div className="mt-4 flex items-start gap-2 rounded-lg border border-slate-200/80 bg-slate-50/90 px-3.5 py-2.5 text-xs leading-relaxed text-slate-600 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-300">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400" />
            <span>
              <strong>Catatan Penilaian Estimasi Linear (Belum Terkalibrasi):</strong> Skor dihitung
              secara proporsional (jumlah benar ÷ total soal × 60). Ujian JLPT resmi menggunakan
              penyetaraan statistik (IRT/equating), sehingga hasil di sini bukan sertifikasi atau
              prediksi kelulusan resmi.
            </span>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={startExam}
              className="rounded-lg bg-sky-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-sky-700"
            >
              Mulai {SCALE_LABEL[examScale]} ({isWritten ? '120 Poin' : '180 Poin'})
            </button>
            <span className="text-xs text-slate-500 tabular dark:text-slate-400">
              Riwayat ujian: {state.mockHistory.length}x · Skor tertinggi: {state.records.bestMockScore}
            </span>
          </div>
        </div>
      </div>
    );
  }

  if (stage === 'result' && resultSummary) {
    const {record, breakdown, wrongIds} = resultSummary;
    const isWrittenResult = record.mode === 'written';
    const maxTotal = breakdown.maxTotal ?? (isWrittenResult ? 120 : 180);
    const sections = isWrittenResult
      ? [
          {
            label: '言語知識 (Bahasa)',
            score: breakdown.langScore,
            ok: breakdown.langPassed,
            step: breakdown.sectionSteps.lang,
          },
          {
            label: '読解 (Membaca)',
            score: breakdown.readingScore,
            ok: breakdown.readingPassed,
            step: breakdown.sectionSteps.reading,
          },
        ]
      : [
          {
            label: '言語知識 (Bahasa)',
            score: breakdown.langScore,
            ok: breakdown.langPassed,
            step: breakdown.sectionSteps.lang,
          },
          {
            label: '読解 (Membaca)',
            score: breakdown.readingScore,
            ok: breakdown.readingPassed,
            step: breakdown.sectionSteps.reading,
          },
          {
            label: '聴解 (Menyimak)',
            score: breakdown.listeningScore,
            ok: breakdown.listeningPassed,
            step: breakdown.sectionSteps.listening,
          },
        ];

    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
            <div>
              <div className="flex items-center gap-2">
                {breakdown.isIndicativeOnly ? (
                  <Info className="h-5 w-5 text-sky-600" />
                ) : breakdown.passedEligible ? (
                  <Trophy className="h-5 w-5 text-emerald-600" />
                ) : (
                  <ShieldAlert className="h-5 w-5 text-rose-600" />
                )}
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                  {breakdown.isIndicativeOnly
                    ? 'LATIHAN MINI SELESAI — SKOR INDIKATIF'
                    : breakdown.passedEligible
                      ? isWrittenResult
                        ? 'ESTIMASI LINEAR: MEMENUHI BATAS TULIS'
                        : 'ESTIMASI LINEAR: MEMENUHI BATAS JLPT'
                      : 'ESTIMASI LINEAR: BELUM MEMENUHI BATAS'}
                </h2>
              </div>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {breakdown.gradeLabel} · Referensi: Total ≥{breakdown.passThreshold}/{maxTotal} &amp; tiap bagian ≥{breakdown.sectionalThreshold}/60
              </p>
            </div>
            <div className="text-right tabular">
              <div className="text-3xl font-extrabold text-slate-900 dark:text-white">
                {breakdown.totalScore}
                <span className="text-base font-medium text-slate-400"> / {maxTotal}</span>
              </div>
              <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Estimasi Linear (bukan IRT)
              </div>
            </div>
          </div>

          {breakdown.isIndicativeOnly && (
            <div className="mt-4 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50/80 p-3 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                Latihan Mini memiliki jumlah soal terbatas sehingga 1 soal menggeser skor cukup besar.
                Gunakan <strong>Waktu Resmi JLPT N2 (105+50 mnt)</strong> atau{' '}
                <strong>Latihan Panjang</strong> untuk simulasi yang lebih stabil.
              </span>
            </div>
          )}

          <div className={`mt-4 grid gap-3 ${isWrittenResult ? 'sm:grid-cols-2' : 'sm:grid-cols-3'}`}>
            {sections.map((s) => (
              <div
                key={s.label}
                className={`rounded-lg border p-3.5 ${
                  breakdown.isIndicativeOnly
                    ? 'border-slate-200 bg-slate-50/60 dark:border-slate-700 dark:bg-slate-800/40'
                    : s.ok
                      ? 'border-emerald-200 bg-emerald-50/50 dark:border-emerald-500/30 dark:bg-emerald-500/10'
                      : 'border-rose-200 bg-rose-50/50 dark:border-rose-500/30 dark:bg-rose-500/10'
                }`}
              >
                <div className="jp text-xs font-semibold text-slate-700 dark:text-slate-300" lang="ja">
                  {s.label}
                </div>
                <div className="mt-1 flex items-baseline justify-between tabular">
                  <span className="text-2xl font-bold text-slate-900 dark:text-white">
                    {s.score}/60
                  </span>
                  <span
                    className={`text-xs font-bold ${
                      breakdown.isIndicativeOnly
                        ? 'text-slate-600 dark:text-slate-300'
                        : s.ok
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-rose-700 dark:text-rose-400'
                    }`}
                  >
                    {breakdown.isIndicativeOnly
                      ? 'Indikatif'
                      : s.ok
                        ? '✓ ≥19'
                        : '✗ <19'}
                  </span>
                </div>
                <div className="mt-1 text-[11px] text-slate-500 tabular dark:text-slate-400">
                  Margin sensitivitas: ±{s.step} poin / 1 soal
                </div>
              </div>
            ))}
          </div>

          <div className="mt-4 flex items-center gap-2 rounded-lg bg-slate-50 p-3 text-xs text-slate-700 dark:bg-slate-800/60 dark:text-slate-300">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-sky-600" />
            <span>
              {wrongIds.length > 0
                ? `${wrongIds.length} butir yang salah otomatis dimasukkan ke antrean SRS jatuh tempo hari ini dan Bank Salah.`
                : 'Sempurna! Tidak ada jawaban salah pada simulasi ini.'}
            </span>
          </div>

          <div className="mt-5 flex justify-end">
            <button
              type="button"
              onClick={() => setStage('intro')}
              className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white dark:bg-sky-600"
            >
              Kembali ke Menu Mock Exam
            </button>
          </div>
        </div>
      </div>
    );
  }

  const totalSections = examMode === 'written' ? 2 : 3;

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      {/* Section Header + Independent Countdown Timer */}
      <div className="sticky top-16 z-30 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white/95 px-4 py-3 shadow-xs backdrop-blur dark:border-slate-800 dark:bg-slate-900/95">
        <div>
          <div className="text-xs font-bold text-sky-700 dark:text-sky-400">
            {stage === 'sec1'
              ? `Bagian 1 / ${totalSections} · 言語知識 (文字・語彙・文法)`
              : stage === 'sec2'
                ? `Bagian 2 / ${totalSections} · 読解 (Reading)`
                : 'Bagian 3 / 3 · 聴解 (Listening — 1x Putar)'}
          </div>
          <div className="text-[11px] text-slate-500 tabular dark:text-slate-400">
            Terjawab:{' '}
            {stage === 'sec1'
              ? `${Object.keys(sec1Ans).length}/${sec1Items.length}`
              : stage === 'sec2'
                ? `${Object.keys(sec2Ans).length}/${totalSec2Qs}`
                : `${Object.keys(sec3Ans).length}/${sec3Items.length}`}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {examScale === 'official_n2' && (stage === 'sec1' || stage === 'sec2') && (
            <div
              className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[11px] font-bold dark:border-slate-700 dark:bg-slate-800"
              role="group"
              aria-label="Navigasi bagian tulis 105 menit"
            >
              <button
                type="button"
                onClick={() => startSection('sec1')}
                className={`rounded-md px-2.5 py-1 transition ${
                  stage === 'sec1'
                    ? 'bg-sky-600 text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
                }`}
              >
                1. 言語知識
              </button>
              <button
                type="button"
                onClick={() => startSection('sec2')}
                className={`rounded-md px-2.5 py-1 transition ${
                  stage === 'sec2'
                    ? 'bg-sky-600 text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
                }`}
              >
                2. 読解
              </button>
            </div>
          )}

          <div
            className={`mono flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm font-bold ${
              secondsLeft <= 120
                ? 'border-rose-300 bg-rose-50 text-rose-700 dark:border-rose-500/40 dark:bg-rose-500/10 dark:text-rose-300'
                : 'border-slate-200 bg-slate-50 text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white'
            }`}
          >
            <Clock className="h-4 w-4" />
            <span>{formatTimer(secondsLeft)}</span>
          </div>

          {stage === 'sec1' && (
            <button
              type="button"
              onClick={() => startSection('sec2')}
              className="rounded-lg bg-sky-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-sky-700"
            >
              Lanjut ke 読解 →
            </button>
          )}
          {stage === 'sec2' && examMode === 'written' && (
            <button
              type="button"
              onClick={finishExam}
              className="rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              Selesai &amp; Hitung Skor (120)
            </button>
          )}
          {stage === 'sec2' && examMode === 'full' && (
            <button
              type="button"
              onClick={() => startSection('sec3')}
              className="rounded-lg bg-sky-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-sky-700"
            >
              Lanjut ke 聴解 →
            </button>
          )}
          {stage === 'sec3' && (
            <button
              type="button"
              onClick={finishExam}
              className="rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              Selesai &amp; Hitung Skor (180)
            </button>
          )}
        </div>
      </div>

      {/* SECTION 1: Language Knowledge */}
      {stage === 'sec1' && (
        <div className="space-y-3">
          {sec1Items.map((q, idx) => (
            <div
              key={q.id}
              className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Soal {idx + 1} · {q.type}
              </div>
              <Jp as="p" className="mt-1 text-sm font-bold text-slate-900 dark:text-white">
                <RubyText html={q.q} showFurigana={state.furigana.quiz} />
              </Jp>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {q.shuffled.options.map((opt, oIdx) => {
                  const selected = sec1Ans[q.id] === oIdx;
                  return (
                    <button lang="ja"
                      key={oIdx}
                      type="button"
                      onClick={() => setSec1Ans((a) => ({...a, [q.id]: oIdx}))}
                      className={`jp rounded-lg border px-3 py-2 text-left text-xs font-medium transition ${
                        selected
                          ? 'border-sky-600 bg-sky-50 text-sky-900 dark:border-sky-400 dark:bg-sky-500/15 dark:text-sky-200'
                          : 'border-slate-200 text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800'
                      }`}
                    >
                      {String.fromCharCode(65 + oIdx)}.{' '}
                      <RubyText html={opt} showFurigana={state.furigana.quiz} />
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* SECTION 2: Reading */}
      {stage === 'sec2' && (
        <div className="space-y-5">
          {sec2Items.map((block, bIdx) => (
            <div
              key={block.passage.id}
              className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="text-xs font-bold text-sky-700 dark:text-sky-400">
                Bacaan {bIdx + 1} · {block.passage.lv} ({block.passage.kind})
              </div>
              <Jp as="h3" className="mt-1 text-base font-bold text-slate-900 dark:text-white">
                <RubyText
                  html={block.passage.titleRuby || block.passage.title}
                  showFurigana={state.furigana.dokkai}
                />
              </Jp>

              <div className="mt-3 space-y-2.5 text-sm leading-7 text-slate-800 dark:text-slate-200">
                {block.passage.paras.map((p, i) => (
                  <p key={i}>
                    <RubyText html={p} showFurigana={state.furigana.dokkai} />
                  </p>
                ))}
                {block.passage.parasB && (
                  <div className="mt-3 rounded-lg bg-slate-50 p-3 dark:bg-slate-800/60">
                    <div className="mb-1 text-xs font-bold text-emerald-700 dark:text-emerald-400">
                      {block.passage.labelB || 'Teks B'}
                    </div>
                    {block.passage.parasB.map((p, i) => (
                      <p key={i}>
                        <RubyText html={p} showFurigana={state.furigana.dokkai} />
                      </p>
                    ))}
                  </div>
                )}
              </div>

              {block.passage.infoTable && (
                <div className="mt-3 overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-700">
                  <table lang="ja" className="jp w-full text-left text-xs">
                    <thead className="bg-slate-100 dark:bg-slate-800">
                      <tr>
                        {block.passage.infoTable.headers.map((h, hIdx) => (
                          <th key={hIdx} className="px-2.5 py-1.5 font-bold">
                            <RubyText html={h} showFurigana={state.furigana.dokkai} />
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                      {block.passage.infoTable.rows.map((r, ri) => (
                        <tr key={ri}>
                          {r.map((c, ci) => (
                            <td key={ci} className="px-2.5 py-1.5">
                              <RubyText html={c} showFurigana={state.furigana.dokkai} />
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <div className="mt-4 space-y-3 border-t border-slate-100 pt-4 dark:border-slate-800">
                {block.qs.map((q, qIdx) => {
                  const key = `${block.passage.id}_${qIdx}`;
                  return (
                    <div key={key} className="space-y-2">
                      <Jp as="p" className="text-xs font-bold text-slate-900 dark:text-white">
                        問{qIdx + 1}. <RubyText html={q.q} showFurigana={state.furigana.dokkai} />
                      </Jp>
                      <div className="space-y-1.5">
                        {q.shuffled.options.map((opt, oIdx) => {
                          const selected = sec2Ans[key] === oIdx;
                          return (
                            <button lang="ja"
                              key={oIdx}
                              type="button"
                              onClick={() => setSec2Ans((a) => ({...a, [key]: oIdx}))}
                              className={`jp block w-full rounded-lg border px-3 py-2 text-left text-xs font-medium ${
                                selected
                                  ? 'border-sky-600 bg-sky-50 text-sky-900 dark:border-sky-400 dark:bg-sky-500/15 dark:text-sky-200'
                                  : 'border-slate-200 text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200'
                              }`}
                            >
                              {String.fromCharCode(65 + oIdx)}.{' '}
                              <RubyText html={opt} showFurigana={state.furigana.dokkai} />
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* SECTION 3: Listening (1x replay limit) */}
      {stage === 'sec3' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-2.5 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
            <span className="flex items-center gap-1.5 font-medium">
              <AlertTriangle className="h-4 w-4" />
              Mode Ujian Listening: setiap audio hanya dapat diputar 1 kali seperti ujian JLPT asli.
            </span>
            <div className="flex items-center gap-1">
              <span>Kecepatan:</span>
              {([0.8, 1.0] as const).map((spd) => (
                <button
                  key={spd}
                  type="button"
                  onClick={() => setRate(spd)}
                  className={`rounded px-2 py-0.5 font-bold ${
                    rate === spd ? 'bg-amber-800 text-white' : 'bg-white/70 text-amber-900'
                  }`}
                >
                  {spd}x
                </button>
              ))}
            </div>
          </div>

          {sec3Items.map((item, idx) => {
            const playsUsed = sec3Plays[item.id] || 0;
            const isPlaying = playingId === item.id;
            return (
              <div
                key={item.id}
                className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white">
                    <Headphones className="h-4 w-4 text-sky-600" />
                    <span>
                      Soal {idx + 1} · {item.typeLabel}
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={!isPlaying && playsUsed >= 1}
                    onClick={() => playListeningMock(item)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-700 disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    {isPlaying ? <Square className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                    <span>
                      {isPlaying ? 'Stop' : playsUsed >= 1 ? 'Sudah Diputar (1/1)' : 'Putar Audio (1x)'}
                    </span>
                  </button>
                </div>

                {audioErrorById[item.id] && (
                  <div
                    role="alert"
                    className="mt-2 flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs text-rose-800 dark:border-rose-500/40 dark:bg-rose-500/10 dark:text-rose-200"
                  >
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                    <span>{audioErrorById[item.id]}</span>
                  </div>
                )}

                <Jp as="p" className="mt-2 text-xs text-slate-600 dark:text-slate-400">
                  <RubyText html={item.situation} showFurigana={state.furigana.quiz} />
                </Jp>
                <Jp as="p" className="mt-1.5 text-sm font-bold text-slate-900 dark:text-white">
                  <RubyText html={item.q} showFurigana={state.furigana.quiz} />
                </Jp>

                <div className="mt-3 space-y-1.5">
                  {item.shuffled.options.map((opt, oIdx) => {
                    const selected = sec3Ans[item.id] === oIdx;
                    return (
                      <button lang="ja"
                        key={oIdx}
                        type="button"
                        onClick={() => setSec3Ans((a) => ({...a, [item.id]: oIdx}))}
                        className={`jp block w-full rounded-lg border px-3 py-2 text-left text-xs font-medium ${
                          selected
                            ? 'border-sky-600 bg-sky-50 text-sky-900 dark:border-sky-400 dark:bg-sky-500/15 dark:text-sky-200'
                            : 'border-slate-200 text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200'
                        }`}
                      >
                        {String.fromCharCode(65 + oIdx)}.{' '}
                        <RubyText html={opt} showFurigana={state.furigana.quiz} />
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
