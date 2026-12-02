/**
 * Build-time dual-speaker Japanese MP3 generator for JLPT N2 Listening (聴解).
 *
 * Synthesizes natural Japanese speech per dialogue line, shapes distinct male (`M`),
 * female (`F`), and narrator (`N`) voices with ffmpeg, inserts natural 320ms speaker
 * pauses, loudness-normalizes each track, and outputs compact 24kHz mono 32kbps MP3s
 * into `public/audio/listening/<id>.mp3` so the PWA service worker caches them offline.
 *
 * Usage: npx --yes tsx scripts/generate-listening-audio.ts [--force]
 */
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {LISTENING_QUESTIONS} from '../src/data/listening';
import type {ListeningQuestion} from '../src/types';

const OUT_DIR = path.resolve(process.cwd(), 'public/audio/listening');
const FORCE = process.argv.includes('--force');

/** Split long Japanese text into <=160 char chunks on punctuation boundaries for TTS stability. */
function chunkJapanese(text: string, maxLen = 160): string[] {
  const clean = text.trim();
  if (clean.length <= maxLen) return [clean];
  const parts: string[] = [];
  const sentences = clean.split(/(?<=[。？！?!])/);
  let buf = '';
  for (const s of sentences) {
    if ((buf + s).length <= maxLen) {
      buf += s;
    } else {
      if (buf) parts.push(buf);
      if (s.length <= maxLen) {
        buf = s;
      } else {
        for (let i = 0; i < s.length; i += maxLen) {
          parts.push(s.slice(i, i + maxLen));
        }
        buf = '';
      }
    }
  }
  if (buf) parts.push(buf);
  return parts;
}

async function fetchTtsMp3(text: string): Promise<Buffer> {
  const url = `https://translate.googleapis.com/translate_tts?client=gtx&ie=UTF-8&tl=ja&dt=t&q=${encodeURIComponent(text)}`;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(url, {
        headers: {
          'User-Agent':
            'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36',
          Referer: 'https://translate.google.com/',
        },
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length < 400) throw new Error(`Audio too short (${buf.length} bytes)`);
      return buf;
    } catch (err) {
      if (attempt === 2) throw err;
      await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
    }
  }
  throw new Error('Unreachable');
}

function runFfmpeg(args: string[]): void {
  execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], {
    stdio: ['ignore', 'ignore', 'pipe'],
  });
}

function getSpeakerFilter(speaker: 'F' | 'M' | 'N'): string {
  if (speaker === 'M') {
    // Deeper, warmer male voice while preserving natural tempo
    return 'asetrate=24000*0.82,aresample=24000,atempo=1.22,equalizer=f=180:width_type=o:width=1.5:g=2.5,equalizer=f=3800:width_type=o:width=1.2:g=-1.5';
  }
  if (speaker === 'F') {
    // Clear, slightly brighter natural female voice
    return 'asetrate=24000*1.04,aresample=24000,atempo=0.96,highpass=f=90';
  }
  // Neutral clear broadcast narrator
  return 'aresample=24000,highpass=f=80';
}

async function renderQuestion(q: ListeningQuestion): Promise<{id: string; bytes: number; skipped: boolean}> {
  const outPath = path.join(OUT_DIR, `${q.id}.mp3`);
  if (!FORCE && fs.existsSync(outPath) && fs.statSync(outPath).size > 2000) {
    return {id: q.id, bytes: fs.statSync(outPath).size, skipped: true};
  }

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), `n2jago-${q.id}-`));
  try {
    const segmentWavs: string[] = [];
    const pauseWav = path.join(tmpDir, 'pause.wav');
    runFfmpeg([
      '-f',
      'lavfi',
      '-i',
      'anullsrc=r=24000:cl=mono',
      '-t',
      '0.32',
      '-c:a',
      'pcm_s16le',
      pauseWav,
    ]);

    for (let i = 0; i < q.lines.length; i++) {
      const line = q.lines[i];
      const chunks = chunkJapanese(line.text);
      const chunkMp3s: string[] = [];
      for (let c = 0; c < chunks.length; c++) {
        const buf = await fetchTtsMp3(chunks[c]);
        const rawPath = path.join(tmpDir, `line_${i}_chunk_${c}.mp3`);
        fs.writeFileSync(rawPath, buf);
        chunkMp3s.push(rawPath);
      }

      const rawCombined = path.join(tmpDir, `line_${i}_raw.wav`);
      if (chunkMp3s.length === 1) {
        runFfmpeg(['-i', chunkMp3s[0], '-ar', '24000', '-ac', '1', '-c:a', 'pcm_s16le', rawCombined]);
      } else {
        const listFile = path.join(tmpDir, `line_${i}_chunks.txt`);
        fs.writeFileSync(listFile, chunkMp3s.map((p) => `file '${p.replace(/'/g, "'\\''")}'`).join('\n'));
        runFfmpeg([
          '-f',
          'concat',
          '-safe',
          '0',
          '-i',
          listFile,
          '-ar',
          '24000',
          '-ac',
          '1',
          '-c:a',
          'pcm_s16le',
          rawCombined,
        ]);
      }

      const styledWav = path.join(tmpDir, `line_${i}_styled.wav`);
      runFfmpeg([
        '-i',
        rawCombined,
        '-af',
        getSpeakerFilter(line.speaker),
        '-ar',
        '24000',
        '-ac',
        '1',
        '-c:a',
        'pcm_s16le',
        styledWav,
      ]);

      segmentWavs.push(styledWav);
      if (i < q.lines.length - 1) {
        segmentWavs.push(pauseWav);
      }
    }

    const concatList = path.join(tmpDir, 'concat.txt');
    fs.writeFileSync(concatList, segmentWavs.map((p) => `file '${p.replace(/'/g, "'\\''")}'`).join('\n'));

    runFfmpeg([
      '-f',
      'concat',
      '-safe',
      '0',
      '-i',
      concatList,
      '-af',
      'loudnorm=I=-16:TP=-1.5:LRA=11',
      '-ar',
      '24000',
      '-ac',
      '1',
      '-b:a',
      '32k',
      '-codec:a',
      'libmp3lame',
      outPath,
    ]);

    const bytes = fs.statSync(outPath).size;
    return {id: q.id, bytes, skipped: false};
  } finally {
    fs.rmSync(tmpDir, {recursive: true, force: true});
  }
}

async function main() {
  fs.mkdirSync(OUT_DIR, {recursive: true});
  const concurrency = 4;
  const queue = [...LISTENING_QUESTIONS];
  let done = 0;
  let totalBytes = 0;

  async function worker() {
    while (queue.length > 0) {
      const q = queue.shift();
      if (!q) break;
      const res = await renderQuestion(q);
      done += 1;
      totalBytes += res.bytes;
      const tag = res.skipped ? 'cached' : 'built';
      console.log(`[${done}/${LISTENING_QUESTIONS.length}] ${res.id}.mp3 (${tag}, ${(res.bytes / 1024).toFixed(1)} KB)`);
    }
  }

  await Promise.all(Array.from({length: concurrency}, () => worker()));
  console.log(`\nGenerated ${done} listening tracks — total ${(totalBytes / (1024 * 1024)).toFixed(2)} MB.`);
}

main().catch((err) => {
  console.error('Failed to generate listening audio:', err);
  process.exit(1);
});
