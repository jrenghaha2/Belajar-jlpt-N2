import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {describe, it} from 'node:test';
import {
  LISTENING_AUDIO_CACHE_NAME,
  LISTENING_AUDIO_VERSION,
  playListeningAudio,
  resolveVersionedListeningAudioUrl,
  speakDialogue,
} from './tts';

describe('tts — Local MP3 versioning & Web Speech API only (no external translate_tts)', () => {
  it('uses versioned v2 cache name and appends ?v=2 to listening audio URLs without duplication', () => {
    assert.equal(LISTENING_AUDIO_VERSION, '2');
    assert.equal(LISTENING_AUDIO_CACHE_NAME, 'n2jago-listening-audio-v2');
    assert.equal(
      resolveVersionedListeningAudioUrl('audio/listening/ls_k1.mp3'),
      '/audio/listening/ls_k1.mp3?v=2'
    );
    assert.equal(
      resolveVersionedListeningAudioUrl('/audio/listening/ls_k1.mp3?v=2'),
      '/audio/listening/ls_k1.mp3?v=2'
    );
  });

  it('contains zero runtime dependencies on translate.googleapis.com / translate_tts', () => {
    const source = fs.readFileSync(path.resolve(process.cwd(), 'src/utils/tts.ts'), 'utf8');
    assert.equal(/translate\.googleapis\.com|translate_tts/i.test(source), false);
  });

  it('invokes onError without firing onPlayStart when audio/TTS APIs are unavailable', () => {
    let started = false;
    let errored = false;
    playListeningAudio('audio/listening/ls_k1.mp3', {
      rate: 1.0,
      onPlayStart: () => {
        started = true;
      },
      onError: () => {
        errored = true;
      },
    });
    assert.equal(started, false);
    assert.equal(errored, true);

    let ttsStarted = false;
    let ttsErrored = false;
    speakDialogue([{speaker: 'F', label: '女', text: 'こんにちは', ruby: 'こんにちは'}], {
      rate: 1.0,
      onPlayStart: () => {
        ttsStarted = true;
      },
      onError: () => {
        ttsErrored = true;
      },
    });
    assert.equal(ttsStarted, false);
    assert.equal(ttsErrored, true);
  });
});
