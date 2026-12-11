import {useEffect, useMemo, useRef, useState} from 'react';
import {CheckCircle2, Download, Eye, Headphones, Loader2, Lock, Play, Square} from 'lucide-react';
import {LISTENING_QUESTIONS} from '../data/listening';
import type {AppState, ListeningType} from '../types';
import {shuffleOptions} from '../utils/shuffle';
import {
  cleanupOldListeningAudioCaches,
  LISTENING_AUDIO_CACHE_NAME,
  playListeningAudio,
  resolveVersionedListeningAudioUrl,
  speakDialogue,
  stopSpeaking,
} from '../utils/tts';
import {RubyText} from './ShellComponents';
import {Jp} from './Jp';

const TYPES: {id: 'ALL' | ListeningType; label: string}[] = [
  {id: 'ALL', label: `Semua (${LISTENING_QUESTIONS.length})`},
  {id: 'kadai', label: '課題理解 (Task)'},
  {id: 'point', label: 'ポイント理解 (Key Point)'},
  {id: 'gaiyou', label: '概要理解 (Main Idea)'},
  {id: 'sokuji', label: '即時応答 (Quick Response)'},
];

function formatAudioTime(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function ListeningView({
  state,
  onCompleteItem,
}: {
  state: AppState;
  onCompleteItem: (id: string, correct: boolean) => void;
}) {
  const [typeFilter, setTypeFilter] = useState<'ALL' | ListeningType>('ALL');
  const [idx, setIdx] = useState(0);
  const [rate, setRate] = useState<0.8 | 1.0>(1.0);
  const [examMode, setExamMode] = useState(true); // limits replay to 2x like exam practice
  const [playCount, setPlayCount] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [audioProgress, setAudioProgress] = useState(0);
  const [audioClock, setAudioClock] = useState({current: 0, duration: 0});
  const [usingFallbackTts, setUsingFallbackTts] = useState(false);
  const [activeLine, setActiveLine] = useState<number>(-1);
  const [picked, setPicked] = useState<number | null>(null);
  const [showTranscript, setShowTranscript] = useState(false);
  const [attemptSeed, setAttemptSeed] = useState(1);
  const cancelRef = useRef<(() => void) | null>(null);
  const [cachedAudioCount, setCachedAudioCount] = useState<number | null>(null);
  const [downloadingAudio, setDownloadingAudio] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState<{
    done: number;
    total: number;
    failed: number;
  } | null>(null);

  const allAudioUrls = useMemo(
    () =>
      LISTENING_QUESTIONS.map((q) => q.audioUrl)
        .filter((u): u is string => Boolean(u))
        .map((u) => resolveVersionedListeningAudioUrl(u)),
    []
  );

  const cacheSupported = typeof window !== 'undefined' && 'caches' in window;

  useEffect(() => {
    if (!cacheSupported || allAudioUrls.length === 0) return;
    let cancelled = false;
    void (async () => {
      try {
        await cleanupOldListeningAudioCaches();
        const cache = await window.caches.open(LISTENING_AUDIO_CACHE_NAME);
        let hits = 0;
        for (const url of allAudioUrls) {
          const match = await cache.match(url);
          if (match) hits += 1;
        }
        if (!cancelled) setCachedAudioCount(hits);
      } catch {
        // Cache Storage unavailable in restricted contexts
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [cacheSupported, allAudioUrls]);

  const handleDownloadAllAudio = async () => {
    if (!cacheSupported || downloadingAudio || allAudioUrls.length === 0) return;
    setDownloadingAudio(true);
    setDownloadProgress({done: 0, total: allAudioUrls.length, failed: 0});
    let done = 0;
    let failed = 0;
    try {
      const cache = await window.caches.open(LISTENING_AUDIO_CACHE_NAME);
      const batchSize = 4;
      for (let i = 0; i < allAudioUrls.length; i += batchSize) {
        const batch = allAudioUrls.slice(i, i + batchSize);
        await Promise.all(
          batch.map(async (url) => {
            try {
              const existing = await cache.match(url);
              if (!existing) {
                const res = await fetch(url);
                if (!res.ok) throw new Error(`HTTP ${res.status}`);
                await cache.put(url, res);
              }
            } catch {
              failed += 1;
            } finally {
              done += 1;
              setDownloadProgress({done, total: allAudioUrls.length, failed});
            }
          })
        );
      }
      setCachedAudioCount(allAudioUrls.length - failed);
    } finally {
      setDownloadingAudio(false);
    }
  };

  const filtered = useMemo(
    () =>
      typeFilter === 'ALL'
        ? LISTENING_QUESTIONS
        : LISTENING_QUESTIONS.filter((q) => q.type === typeFilter),
    [typeFilter]
  );

  const item = filtered[Math.min(idx, Math.max(0, filtered.length - 1))] || LISTENING_QUESTIONS[0];
  const maxReplays = examMode ? 2 : 99;

  const shuffled = useMemo(
    () => shuffleOptions(item.opts, item.a, `${item.id}_${attemptSeed}`),
    [item, attemptSeed]
  );

  useEffect(() => {
    return () => {
      cancelRef.current?.();
      stopSpeaking();
    };
  }, []);

  const resetQuestionState = () => {
    cancelRef.current?.();
    stopSpeaking();
    setPlaying(false);
    setAudioProgress(0);
    setAudioClock({current: 0, duration: 0});
    setUsingFallbackTts(false);
    setActiveLine(-1);
    setPicked(null);
    setPlayCount(0);
    setShowTranscript(false);
  };

  const handlePlay = () => {
    if (playing) {
      cancelRef.current?.();
      setPlaying(false);
      setActiveLine(-1);
      return;
    }
    if (examMode && picked === null && playCount >= maxReplays) return;

    setPlaying(true);
    setAudioProgress(0);
    setPlayCount((c) => c + 1);

    const startTtsFallback = () => {
      setUsingFallbackTts(true);
      cancelRef.current = speakDialogue(item.lines, {
        rate,
        onLineStart: (lineIdx) => {
          setActiveLine(lineIdx);
          setAudioProgress((lineIdx + 1) / Math.max(1, item.lines.length));
        },
        onComplete: () => {
          setPlaying(false);
          setActiveLine(-1);
          setAudioProgress(1);
        },
      });
    };

    if (item.audioUrl) {
      setUsingFallbackTts(false);
      cancelRef.current = playListeningAudio(item.audioUrl, {
        rate,
        onProgress: (pct, current, duration) => {
          setAudioProgress(pct);
          setAudioClock({current, duration});
        },
        onComplete: () => {
          setPlaying(false);
          setActiveLine(-1);
        },
        onError: () => {
          startTtsFallback();
        },
      });
    } else {
      startTtsFallback();
    }
  };

  const handleAnswer = (optIdx: number) => {
    if (picked !== null) return;
    setPicked(optIdx);
    setShowTranscript(true);
    onCompleteItem(item.id, optIdx === shuffled.correctIndex);
  };

  const canPlayAgain = !examMode || picked !== null || playCount < maxReplays;

  return (
    <div className="space-y-4">
      {/* Top Filter & Audio Settings */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap gap-1.5">
          {TYPES.map((t) => (
            <button lang="ja"
              key={t.id}
              type="button"
              onClick={() => {
                setTypeFilter(t.id);
                setIdx(0);
                resetQuestionState();
              }}
              className={`jp rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                typeFilter === t.id
                  ? 'bg-sky-600 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div className="inline-flex rounded-lg border border-slate-200 p-0.5 dark:border-slate-700">
            {([0.8, 1.0] as const).map((spd) => (
              <button
                key={spd}
                type="button"
                onClick={() => setRate(spd)}
                className={`rounded-md px-2.5 py-1 font-semibold tabular ${
                  rate === spd
                    ? 'bg-slate-900 text-white dark:bg-sky-600'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {spd === 0.8 ? '0.8x' : '1.0x'}
              </button>
            ))}
          </div>

          <label className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 font-medium text-slate-700 dark:border-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={examMode}
              onChange={(e) => setExamMode(e.target.checked)}
              className="rounded text-sky-600"
            />
            <span>Mode Ujian (Maks 2x Putar)</span>
          </label>

          {cacheSupported && allAudioUrls.length > 0 && (
            cachedAudioCount === allAudioUrls.length && !downloadingAudio ? (
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 font-semibold text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>Audio Offline Siap ({allAudioUrls.length}/{allAudioUrls.length})</span>
              </span>
            ) : (
              <button
                type="button"
                disabled={downloadingAudio}
                onClick={handleDownloadAllAudio}
                className="inline-flex items-center gap-1.5 rounded-lg border border-sky-200 bg-sky-50 px-2.5 py-1.5 font-semibold text-sky-700 transition hover:bg-sky-100 disabled:opacity-60 dark:border-sky-500/30 dark:bg-sky-500/10 dark:text-sky-300 dark:hover:bg-sky-500/20"
              >
                {downloadingAudio ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span className="tabular">
                      Mengunduh {downloadProgress?.done ?? 0}/{downloadProgress?.total ?? allAudioUrls.length}...
                    </span>
                  </>
                ) : (
                  <>
                    <Download className="h-3.5 w-3.5" />
                    <span>
                      {cachedAudioCount && cachedAudioCount > 0
                        ? `Unduh Audio Offline (${cachedAudioCount}/${allAudioUrls.length})`
                        : `Unduh Semua Audio Offline (${allAudioUrls.length} file · ~5,7 MB)`}
                    </span>
                  </>
                )}
              </button>
            )
          )}
        </div>
      </div>

      {/* Main Listening Card */}
      <div className="mx-auto max-w-3xl rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <Headphones className="h-4 w-4 text-sky-600" />
            <Jp className="text-xs font-bold text-slate-900 dark:text-white">
              {item.typeLabel}
            </Jp>
            <span className="text-xs text-slate-500 tabular dark:text-slate-400">
              · Soal {idx + 1} / {filtered.length}
              {state.completedListening.includes(item.id) ? ' · ✓ Selesai' : ''}
            </span>
          </div>
          <span className="text-xs font-medium text-slate-500 tabular dark:text-slate-400">
            Diputar: {playCount}
            {examMode && picked === null ? ` / ${maxReplays}` : 'x'}
          </span>
        </div>

        <Jp as="p" className="mt-4 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
          <RubyText html={item.situation} showFurigana={state.furigana.quiz} />
        </Jp>

        {/* Audio Player Bar */}
        <div className="mt-4 space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800/60">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                disabled={!playing && !canPlayAgain}
                onClick={handlePlay}
                className="inline-flex items-center gap-2 rounded-lg bg-sky-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-sky-700 disabled:cursor-not-allowed disabled:opacity-45"
              >
                {playing ? (
                  <>
                    <Square className="h-4 w-4" />
                    <span>Stop Audio</span>
                  </>
                ) : (
                  <>
                    <Play className="h-4 w-4" />
                    <span>{playCount > 0 ? 'Putar Ulang Audio' : 'Putar Audio Dialog'}</span>
                  </>
                )}
              </button>
              <div className="text-xs text-slate-600 dark:text-slate-400">
                <div className="font-semibold text-slate-800 dark:text-slate-200">
                  {playing
                    ? usingFallbackTts
                      ? `Memutar baris ${activeLine + 1} / ${item.lines.length} (${item.lines[activeLine]?.label || ''})`
                      : `Sedang diputar · ${formatAudioTime(audioClock.current)}${audioClock.duration > 0 ? ` / ${formatAudioTime(audioClock.duration)}` : ''}`
                    : !canPlayAgain
                      ? 'Batas putar ulang ujian tercapai — pilih jawaban di bawah'
                      : `Kecepatan ${rate}x · ${item.lines.length} baris dialog`}
                </div>
                <div className="text-[11px]">
                  {usingFallbackTts
                    ? 'Fallback TTS perangkat (offline tanpa cache audio)'
                    : 'Audio MP3 dua suara (pria & wanita) · otomatis tersimpan offline'}
                </div>
              </div>
            </div>

            {picked === null && !showTranscript && (
              <button
                type="button"
                onClick={() => setShowTranscript(true)}
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
              >
                <Eye className="h-3.5 w-3.5" />
                <span>Intip Transkrip</span>
              </button>
            )}
          </div>

          <div
            className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700"
            role="progressbar"
            aria-label="Progres audio dialog"
            aria-valuenow={Math.round(audioProgress * 100)}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div
              className="h-full rounded-full bg-sky-600 transition-all duration-150"
              style={{width: `${Math.round(audioProgress * 100)}%`}}
            />
          </div>
        </div>

        {/* Question & Shuffled Options */}
        <div className="mt-5">
          <Jp as="h3" className="text-base font-bold text-slate-900 dark:text-white">
            <RubyText html={item.q} showFurigana={state.furigana.quiz} />
          </Jp>
          <div className="mt-3 space-y-2">
            {shuffled.options.map((opt, optIdx) => {
              const isCorrect = optIdx === shuffled.correctIndex;
              const isPicked = picked === optIdx;
              let cls =
                'border-slate-200 bg-white text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200';
              if (picked !== null) {
                if (isCorrect)
                  cls =
                    'border-emerald-500 bg-emerald-50 text-emerald-900 dark:bg-emerald-500/15 dark:text-emerald-200';
                else if (isPicked)
                  cls =
                    'border-rose-500 bg-rose-50 text-rose-900 dark:bg-rose-500/15 dark:text-rose-200';
              }
              return (
                <button lang="ja"
                  key={optIdx}
                  type="button"
                  disabled={picked !== null}
                  onClick={() => handleAnswer(optIdx)}
                  className={`jp flex w-full items-start gap-2.5 rounded-lg border px-3.5 py-2.5 text-left text-sm font-medium transition ${cls}`}
                >
                  <span className="font-mono font-bold">{String.fromCharCode(65 + optIdx)}.</span>
                  <RubyText html={opt} showFurigana={state.furigana.quiz} />
                </button>
              );
            })}
          </div>
        </div>

        {/* Transcript & Explanation (Hidden until answered or explicitly opened) */}
        {showTranscript ? (
          <div className="mt-5 space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800/50">
            <div className="text-xs font-bold tracking-wider text-slate-500 uppercase dark:text-slate-400">
              Transkrip Dialog
            </div>
            <div className="space-y-2 text-sm">
              {item.lines.map((ln, i) => (
                <div
                  key={i}
                  className={`flex gap-2 rounded-md p-1.5 ${
                    activeLine === i ? 'bg-sky-100/70 dark:bg-sky-500/20' : ''
                  }`}
                >
                  <Jp className="shrink-0 font-bold text-sky-700 dark:text-sky-400">
                    {ln.label}:
                  </Jp>
                  <RubyText
                    html={ln.ruby}
                    showFurigana={state.furigana.quiz}
                    className="leading-relaxed text-slate-900 dark:text-slate-100"
                  />
                </div>
              ))}
            </div>
            {picked !== null && (
              <div className="border-t border-slate-200 pt-3 text-xs leading-relaxed text-slate-700 dark:border-slate-700 dark:text-slate-300">
                <strong className="text-slate-900 dark:text-white">Pembahasan: </strong>
                <RubyText html={item.d} showFurigana={state.furigana.quiz} />
              </div>
            )}
          </div>
        ) : (
          <div className="mt-4 flex items-center gap-2 text-xs text-slate-400">
            <Lock className="h-3.5 w-3.5" />
            <span>Transkrip otomatis terbuka setelah kamu memilih jawaban.</span>
          </div>
        )}

        {/* Navigation Footer */}
        <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4 dark:border-slate-800">
          <button
            type="button"
            disabled={idx <= 0}
            onClick={() => {
              setIdx((i) => Math.max(0, i - 1));
              resetQuestionState();
            }}
            className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 disabled:opacity-40 dark:border-slate-700 dark:text-slate-300"
          >
            ← Sebelumnya
          </button>

          <div className="flex items-center gap-1.5 text-xs text-slate-500 tabular">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
            <span>{state.completedListening.length} / {LISTENING_QUESTIONS.length} selesai</span>
          </div>

          <button
            type="button"
            onClick={() => {
              setIdx((i) => (i + 1 < filtered.length ? i + 1 : 0));
              setAttemptSeed((s) => s + 1);
              resetQuestionState();
            }}
            className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-sky-600 dark:hover:bg-sky-500"
          >
            Soal Berikutnya →
          </button>
        </div>
      </div>
    </div>
  );
}
