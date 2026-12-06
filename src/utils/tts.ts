import type {DialogueLine} from '../types';

export function isTtsSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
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

let fallbackAudio: HTMLAudioElement | null = null;
let activeListeningAudio: HTMLAudioElement | null = null;
let activeUtterance: SpeechSynthesisUtterance | null = null;

export const LISTENING_AUDIO_CACHE_NAME = 'n2jago-listening-audio-v1';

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
 * live progress callback (0..1), and automatic cleanup handle.
 */
export function playListeningAudio(
  audioUrl: string,
  options: {
    rate: number;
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
  const audio = new Audio(resolvePublicAssetUrl(audioUrl));
  audio.preload = 'auto';
  audio.playbackRate = Math.max(0.6, Math.min(1.5, options.rate));
  activeListeningAudio = audio;

  const emitProgress = () => {
    if (cancelled) return;
    const duration = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 0;
    const current = Number.isFinite(audio.currentTime) ? audio.currentTime : 0;
    const pct = duration > 0 ? Math.min(1, Math.max(0, current / duration)) : 0;
    options.onProgress?.(pct, current, duration);
  };

  audio.ontimeupdate = emitProgress;
  audio.onloadedmetadata = emitProgress;
  audio.onended = () => {
    if (cancelled) return;
    if (activeListeningAudio === audio) activeListeningAudio = null;
    options.onProgress?.(1, audio.duration || 0, audio.duration || 0);
    options.onComplete?.();
  };
  audio.onerror = () => {
    if (cancelled) return;
    if (activeListeningAudio === audio) activeListeningAudio = null;
    options.onError?.();
  };

  audio.play().catch(() => {
    if (cancelled) return;
    if (activeListeningAudio === audio) activeListeningAudio = null;
    options.onError?.();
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

function playGoogleTtsFallback(text: string, rate = 0.95, onEnd?: () => void): boolean {
  if (typeof window === 'undefined' || typeof Audio === 'undefined') {
    onEnd?.();
    return false;
  }
  try {
    if (fallbackAudio) {
      fallbackAudio.pause();
      fallbackAudio = null;
    }
    const audio = new Audio(
      `https://translate.googleapis.com/translate_tts?client=gtx&ie=UTF-8&tl=ja&dt=t&q=${encodeURIComponent(text)}`
    );
    audio.playbackRate = Math.max(0.6, Math.min(1.4, rate));
    if (onEnd) {
      audio.onended = onEnd;
      audio.onerror = onEnd;
    }
    fallbackAudio = audio;
    audio.play().catch(() => {
      onEnd?.();
    });
    return true;
  } catch {
    onEnd?.();
    return false;
  }
}

export function stopSpeaking(): void {
  activeUtterance = null;
  stopListeningAudio();
  if (fallbackAudio) {
    try {
      fallbackAudio.pause();
    } catch {
      // Ignore pause error
    }
    fallbackAudio = null;
  }
  if (!isTtsSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore synthesis cancel errors
  }
}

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

  const rate = options?.rate ?? 0.92;
  if (!isTtsSupported()) {
    return playGoogleTtsFallback(clean, rate, options?.onEnd);
  }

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
  let started = false;
  u.onstart = () => {
    started = true;
  };
  u.onend = () => {
    options?.onEnd?.();
  };
  u.onerror = () => {
    if (!started) {
      playGoogleTtsFallback(clean, rate, options?.onEnd);
    } else {
      options?.onEnd?.();
    }
  };

  try {
    if (window.speechSynthesis.paused) window.speechSynthesis.resume();
    window.speechSynthesis.speak(u);
    if (!female && !male && !narrator) {
      setTimeout(() => {
        if (activeUtterance === u && !started && !window.speechSynthesis.speaking) {
          playGoogleTtsFallback(clean, rate, options?.onEnd);
        }
      }, 550);
    }
  } catch {
    return playGoogleTtsFallback(clean, rate, options?.onEnd);
  }
  return true;
}

/**
 * Plays a multi-speaker JLPT listening dialogue sequentially with distinct voice/pitch
 * per speaker (`F` female, `M` male, `N` narrator) and configurable speed (0.8x / 1.0x).
 */
export function speakDialogue(
  lines: readonly DialogueLine[],
  options: {
    rate: number;
    onLineStart?: (index: number) => void;
    onComplete?: () => void;
  }
): () => void {
  if (!isTtsSupported() || lines.length === 0) {
    options.onComplete?.();
    return () => {};
  }

  stopSpeaking();
  let cancelled = false;
  const {female, male, narrator} = pickJapaneseVoices();

  const playNext = (idx: number) => {
    if (cancelled) return;
    if (idx >= lines.length) {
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

    u.onend = () => {
      if (!cancelled) {
        setTimeout(() => playNext(idx + 1), 240);
      }
    };
    u.onerror = () => {
      if (!cancelled) options.onComplete?.();
    };

    window.speechSynthesis.speak(u);
  };

  playNext(0);

  return () => {
    cancelled = true;
    stopSpeaking();
  };
}
