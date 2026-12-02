/**
 * Build-time utility to fetch authentic stroke-order SVG paths from KanjiVG
 * (https://kanjivg.tagaini.net/, Copyright Ulrich Apel, CC BY-SA 3.0)
 * for every single character in KANJI_CHARS.
 *
 * Output: src/data/kanjiStrokePaths.json
 * Format: { [char]: string[] } where each path uses KanjiVG's native 0..109 viewBox.
 */
import fs from 'node:fs';
import path from 'node:path';
import {KANJI_CHARS} from '../src/data/kanjiChars';

const OUT_PATH = path.resolve(process.cwd(), 'src/data/kanjiStrokePaths.json');
const CONCURRENCY = 16;

function toKanjiVGUrl(ch: string): string {
  const hex = ch.codePointAt(0)!.toString(16).toLowerCase().padStart(5, '0');
  return `https://raw.githubusercontent.com/KanjiVG/kanjivg/master/kanji/${hex}.svg`;
}

function extractPaths(svg: string): string[] {
  const paths: string[] = [];
  const re = /<path\b[^>]*\bd="([^"]+)"[^>]*\/?>/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(svg)) !== null) {
    const d = m[1].trim();
    if (d) paths.push(d);
  }
  return paths;
}

async function fetchOne(ch: string): Promise<[string, string[] | null]> {
  const url = toKanjiVGUrl(ch);
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(url);
      if (!res.ok) {
        if (res.status === 404) return [ch, null];
        continue;
      }
      const svg = await res.text();
      const paths = extractPaths(svg);
      if (paths.length > 0) return [ch, paths];
    } catch {
      await new Promise((r) => setTimeout(r, 250 * (attempt + 1)));
    }
  }
  return [ch, null];
}

async function main() {
  const existing: Record<string, string[]> = fs.existsSync(OUT_PATH)
    ? JSON.parse(fs.readFileSync(OUT_PATH, 'utf8'))
    : {};

  const chars = Array.from(new Set(KANJI_CHARS.map((k) => k.char)));
  const todo = chars.filter((c) => !Array.isArray(existing[c]) || existing[c].length === 0);
  console.log(`KanjiVG: total=${chars.length}, cached=${chars.length - todo.length}, fetching=${todo.length}`);

  let idx = 0;
  let fetched = 0;
  let failed = 0;

  async function worker() {
    while (idx < todo.length) {
      const ch = todo[idx++];
      const [, paths] = await fetchOne(ch);
      if (paths && paths.length > 0) {
        existing[ch] = paths;
        fetched++;
      } else {
        failed++;
        console.warn(`Missing KanjiVG for: ${ch}`);
      }
    }
  }

  await Promise.all(Array.from({length: CONCURRENCY}, () => worker()));

  // Sort keys deterministically
  const sorted: Record<string, string[]> = {};
  for (const ch of chars) {
    if (existing[ch]) sorted[ch] = existing[ch];
  }

  fs.writeFileSync(OUT_PATH, JSON.stringify(sorted));
  console.log(`Done! Saved ${Object.keys(sorted).length}/${chars.length} KanjiVG stroke maps (fetched=${fetched}, failed=${failed}).`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
