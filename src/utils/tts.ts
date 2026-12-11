import type {DialogueLine} from '../types';

export function isTtsSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof SpeechSynthesisUtterance !== 'undefined'
  );
}

function pickJapaneseVoices(): {
  female: SpeechSynthesisVoice | null;
  male: SpeechSynthesisVoice | null;
  narrator: SpeechSynthesisVoice | null;
} {
  if (!isTtsSupported()) return {female: null, male: null, narrator: null};
  const voices = window.speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().startsWith('ja'));
  if (voices.length === 0) return {female: null, male: null, narrator: null};

  const female =
    voices.find((v) => /kyoko|haruka|nanami|ayumi|o-ren|female|google 日本語/i.test(v.name)) ||
    voices[0];
  const male =
    voices.find((v) => /otoya|ichiro|keita|hattori|male/i.test(v.name)) ||
    voices.find((v) => v !== female) ||
    voices[0];
  const narrator = voices[0];
  return {female, male, narrator};
}

let activeListeningAudio: HTMLAudioElement | null = null;
let activeUtterance: SpeechSynthesisUtterance | null = null;

export const LISTENING_AUDIO_VERSION = '2';
export const LISTENING_AUDIO_CACHE_PREFIX = 'n2jago-listening-audio-';
export const LISTENING_AUDIO_CACHE_NAME = `${LISTENING_AUDIO_CACHE_PREFIX}v${LISTENING_AUDIO_VERSION}`;

export function resolvePublicAssetUrl(relativePath: string): string {
  if (/^https?:\/\//i.test(relativePath) || relativePath.startsWith('/')) {
    return relativePath;
  }
  const base =
    (typeof import.meta !== 'undefined' &&
      (import.meta as unknown as {env?: {BASE_URL?: string}}).env?.BASE_URL) ||
    '/';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  return `${normalizedBase}${relativePath.replace(/^\/+/, '')}`;
}

/**
 * Resolves a bundled listening MP3 URL with an explicit cache-busting version param
 * matching `LISTENING_AUDIO_CACHE_NAME` so regenerated audio assets replace stale copies.
 */
export function resolveVersionedListeningAudioUrl(relativePath: string): string {
  const baseUrl = resolvePublicAssetUrl(relativePath);
  if (/[?&]v=/.test(baseUrl)) return baseUrl;
  const sep = baseUrl.includes('?') ? '&' : '?';
  return `${baseUrl}${sep}v=${LISTENING_AUDIO_VERSION}`;
}

/**
 * Deletes stale listening audio cache buckets from older audio versions.
 */
export async function cleanupOldListeningAudioCaches(): Promise<number> {
  if (typeof window === 'undefined' || !('caches' in window)) return 0;
  try {
    const keys = await window.caches.keys();
    const stale = keys.filter(
      (k) => k.startsWith(LISTENING_AUDIO_CACHE_PREFIX) && k !== LISTENING_AUDIO_CACHE_NAME
    );
    await Promise.all(stale.map((k) => window.caches.delete(k)));
    return stale.length;
  } catch {
    return 0;
  }
}

export function stopListeningAudio(): void {
  if (!activeListeningAudio) return;
  try {
    activeListeningAudio.pause();
    activeListeningAudio.currentTime = 0;
  } catch {
    // Ignore pause error
  }
  activeListeningAudio = null;
}

/**
 * Plays a pre-rendered dual-speaker listening MP3 track with playback speed,
 * live progress callback (0..1), confirmed start callback, and cleanup handle.
 */
export function playListeningAudio(
  audioUrl: string,
  options: {
    rate: number;
    onPlayStart?: () => void;
    onProgress?: (progress: number, currentSec: number, durationSec: number) => void;
    onComplete?: () => void;
    onError?: () => void;
  }
): () => void {
  stopSpeaking();
  if (typeof window === 'undefined' || typeof Audio === 'undefined') {
    options.onError?.();
    return () => {};
  }

  let cancelled = false;
  let errorReported = false;
  let playStartReported = false;
  const audio = new Audio(resolveVersionedListeningAudioUrl(audioUrl));
  audio.preload = 'auto';
  audio.playbackRate = Math.max(0.6, Math.min(1.5, options.rate));
  activeListeningAudio = audio;

  const reportError = () => {
    if (cancelled || errorReported) return;
    errorReported = true;
    if (activeListeningAudio === audio) activeListeningAudio = null;
    options.onError?.();
  };

  const reportStart = () => {
    if (cancelled || playStartReported) return;
    playStartReported = true;
    options.onPlayStart?.();
  };

  const emitProgress = () => {
    if (cancelled) return;
    const duration = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 0;
    const current = Number.isFinite(audio.currentTime) ? audio.currentTime : 0;
    const pct = duration > 0 ? Math.min(1, Math.max(0, current / duration)) : 0;
    options.onProgress?.(pct, current, duration);
  };

  audio.ontimeupdate = emitProgress;
  audio.onloadedmetadata = emitProgress;
  audio.onplaying = reportStart;
  audio.onended = () => {
    if (cancelled) return;
    if (activeListeningAudio === audio) activeListeningAudio = null;
    options.onProgress?.(1, audio.duration || 0, audio.duration || 0);
    options.onComplete?.();
  };
  audio.onerror = reportError;

  audio
    .play()
    .then(() => {
      reportStart();
    })
    .catch(() => {
      reportError();
    });

  return () => {
    cancelled = true;
    try {
      audio.pause();
      audio.currentTime = 0;
    } catch {
      // Ignore cleanup error
    }
    if (activeListeningAudio === audio) {
      activeListeningAudio = null;
    }
  };
}

export function stopSpeaking(): void {
  activeUtterance = null;
  stopListeningAudio();
  if (!isTtsSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore synthesis cancel errors
  }
}

/**
 * Speaks Japanese text using only the browser's built-in Web Speech API
 * (no external runtime TTS endpoint dependency).
 */
export function speakJapanese(
  text: string,
  options?: {rate?: number; pitch?: number; speaker?: 'F' | 'M' | 'N'; onEnd?: () => void}
): boolean {
  stopSpeaking();
  const clean = text
    .replace(/<rt>.*?<\/rt>/g, '')
    .replace(/<[^>]+>/g, '')
    .replace(/[()（）]/g, '')
    .trim();
  if (!clean) {
    options?.onEnd?.();
    return false;
  }

  if (!isTtsSupported()) {
    options?.onEnd?.();
    return false;
  }

  const rate = options?.rate ?? 0.92;
  const u = new SpeechSynthesisUtterance(clean);
  u.lang = 'ja-JP';
  u.rate = rate;

  const {female, male, narrator} = pickJapaneseVoices();
  const speaker = options?.speaker ?? 'N';
  if (speaker === 'F') {
    if (female) u.voice = female;
    u.pitch = options?.pitch ?? 1.12;
  } else if (speaker === 'M') {
    if (male) u.voice = male;
    u.pitch = options?.pitch ?? 0.84;
  } else {
    if (narrator) u.voice = narrator;
    u.pitch = options?.pitch ?? 1.0;
  }

  activeUtterance = u;
  let finished = false;
  const finish = () => {
    if (finished) return;
    finished = true;
    if (activeUtterance === u) activeUtterance = null;
    options?.onEnd?.();
  };
  u.onend = finish;
  u.onerror = finish;

  try {
    if (window.speechSynthesis.paused) window.speechSynthesis.resume();
    window.speechSynthesis.speak(u);
    return true;
  } catch {
    finish();
    return false;
  }
}

/**
 * Plays a multi-speaker JLPT listening dialogue sequentially via Web Speech API
 * with distinct voice/pitch per speaker (`F` female, `M` male, `N` narrator)
 * and confirmed start/error callbacks.
 */
export function speakDialogue(
  lines: readonly DialogueLine[],
  options: {
    rate: number;
    onPlayStart?: () => void;
    onLineStart?: (index: number) => void;
    onComplete?: () => void;
    onError?: () => void;
  }
): () => void {
  if (!isTtsSupported() || lines.length === 0) {
    options.onError?.();
    return () => {};
  }

  stopSpeaking();
  let cancelled = false;
  let startedAny = false;
  let watchdogTimer: ReturnType<typeof setTimeout> | null = null;
  const {female, male, narrator} = pickJapaneseVoices();

  const clearWatchdog = () => {
    if (watchdogTimer !== null) {
      clearTimeout(watchdogTimer);
      watchdogTimer = null;
    }
  };

  const playNext = (idx: number) => {
    if (cancelled) return;
    if (idx >= lines.length) {
      clearWatchdog();
      options.onComplete?.();
      return;
    }

    options.onLineStart?.(idx);
    const line = lines[idx];
    const u = new SpeechSynthesisUtterance(line.text);
    u.lang = 'ja-JP';
    u.rate = options.rate;

    if (line.speaker === 'F') {
      if (female) u.voice = female;
      u.pitch = 1.14;
    } else if (line.speaker === 'M') {
      if (male) u.voice = male;
      u.pitch = 0.82;
    } else {
      if (narrator) u.voice = narrator;
      u.pitch = 1.0;
    }

    u.onstart = () => {
      if (cancelled) return;
      clearWatchdog();
      if (!startedAny) {
        startedAny = true;
        options.onPlayStart?.();
      }
    };

    u.onend = () => {
      clearWatchdog();
      if (!cancelled) {
        setTimeout(() => playNext(idx + 1), 240);
      }
    };
    u.onerror = () => {
      clearWatchdog();
      if (cancelled) return;
      if (!startedAny) {
        options.onError?.();
      } else {
        options.onComplete?.();
      }
    };

    try {
      if (window.speechSynthesis.paused) window.speechSynthesis.resume();
      window.speechSynthesis.speak(u);
      if (idx === 0) {
        watchdogTimer = setTimeout(() => {
          if (!cancelled && !startedAny && !window.speechSynthesis.speaking) {
            cancelled = true;
            stopSpeaking();
            options.onError?.();
          }
        }, 1500);
      }
    } catch {
      clearWatchdog();
      if (!cancelled) {
        if (!startedAny) options.onError?.();
        else options.onComplete?.();
      }
    }
  };

  playNext(0);

  return () => {
    cancelled = true;
    clearWatchdog();
    stopSpeaking();
  };
}
