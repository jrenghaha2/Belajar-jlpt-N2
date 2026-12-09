import fs from 'node:fs';
import path from 'node:path';
import kuromoji from 'kuromoji';
import {stripRubyHtml} from '../src/utils/ruby';

const KANJI_CHAR_RE = /[\u4e00-\u9faf々ヶヵ]/;
const KANJI_GLOBAL_RE = /[\u4e00-\u9faf々ヶヵ]/g;

/**
 * Words/tokens with genuinely ambiguous readings in Japanese or special jukujikun
 * that must NOT be auto-applied without human review (unless the token IS the card's
 * own headword `k`, in which case its reading is authoritative from field `r`).
 */
const AMBIGUOUS_READINGS: Record<string, string[]> = {
  // Special jukujikun / dual-reading time & people words
  今日: ['きょう', 'こんにち'],
  明日: ['あした', 'あす', 'みょうにち'],
  昨日: ['きのう', 'さくじつ'],
  今年: ['ことし', 'こんねん'],
  大人: ['おとな', 'たいじん'],
  人気: ['にんき', 'ひとけ'],
  一日: ['いちにち', 'ついたち'],
  一時: ['いちじ', 'ひととき'],
  日本: ['にほん', 'にっぽん'],
  市場: ['しじょう', 'いちば'],
  生物: ['せいぶつ', 'なまもの'],
  上手: ['じょうず', 'うわて', 'かみて'],
  下手: ['へた', 'したて', 'しもて'],
  工夫: ['くふう', 'こうふ'],
  仮名: ['かな', 'かめい'],
  文書: ['ぶんしょ', 'もんじょ'],
  大家: ['おおや', 'たいか'],
  利益: ['りえき', 'りやく'],
  紅葉: ['こうよう', 'もみじ'],
  梅雨: ['つゆ', 'ばいう'],
  早急: ['さっきゅう', 'そうきゅう'],
  重複: ['ちょうふく', 'じゅうふく'],
  代替: ['だいたい', 'だいがえ'],
  相殺: ['そうさい', 'そうさつ'],
  最中: ['さいちゅう', 'もなか'],
  大事: ['だいじ', 'おおごと'],
  十分: ['じゅうぶん', 'じゅっぷん'],
  一言: ['ひとこと', 'いちごん'],
  一見: ['いっけん', 'いちげん'],
  風邪: ['かぜ'],
  二十歳: ['はたち'],
  一人: ['ひとり', 'いちにん'],
  二人: ['ふたり', 'ににん'],
  一方: ['いっぽう', 'ひとかた'],
  一斉: ['いっせい'],
  // Ambiguous standalone single-kanji tokens with multiple common readings
  何: ['なに', 'なん'],
  方: ['かた', 'ほう'],
  間: ['あいだ', 'ま', 'かん'],
  中: ['なか', 'ちゅう', 'じゅう'],
  上: ['うえ', 'じょう', 'かみ'],
  下: ['した', 'もと', 'か', 'げ'],
  後: ['あと', 'ご', 'うしろ', 'のち'],
  前: ['まえ', 'ぜん'],
  先: ['さき', 'せん'],
  風: ['かぜ', 'ふう'],
  体: ['からだ', 'たい'],
  角: ['かど', 'つの', 'かく'],
  表: ['おもて', 'ひょう'],
  額: ['がく', 'ひたい'],
  柄: ['がら', 'え'],
  月: ['つき', 'がつ', 'げつ'],
  日: ['ひ', 'にち', 'か'],
  人: ['ひと', 'にん', 'じん'],
  年: ['とし', 'ねん'],
  分: ['ぶん', 'ふん', 'ぷん'],
  気: ['き', 'け'],
  目: ['め', 'もく'],
  手: ['て', 'しゅ'],
  名: ['な', 'めい'],
  場: ['ば', 'じょう'],
  所: ['ところ', 'しょ'],
  者: ['もの', 'しゃ'],
  物: ['もの', 'ぶつ'],
  事: ['こと', 'じ'],
  色: ['いろ', 'しょく'],
  音: ['おと', 'おん'],
  声: ['こえ', 'せい'],
  度: ['ど', 'たび'],
  // Ambiguous verbs / adjectives (same kanji+okurigana, different readings/meanings)
  開く: ['ひらく', 'あく'],
  開い: ['ひらい', 'あい'],
  開け: ['あけ', 'ひらけ'],
  空く: ['あく', 'すく'],
  空い: ['あい', 'すい'],
  止める: ['とめる', 'やめる'],
  止め: ['とめ', 'やめ'],
  止まる: ['とまる', 'やまる'],
  避ける: ['さける', 'よける'],
  避け: ['さけ', 'よけ'],
  辛い: ['つらい', 'からい'],
  辛く: ['つらく', 'からく'],
  辛かっ: ['つらかっ', 'からかっ'],
  行く: ['いく', 'ゆく'],
  行っ: ['いっ', 'おこなっ'],
  行わ: ['おこなわ'],
  弾く: ['ひく', 'はじく'],
  弾い: ['ひい', 'はじい'],
  通う: ['かよう'],
  通る: ['とおる'],
  通っ: ['とおっ', 'かよっ'],
  着く: ['つく'],
  着い: ['つい'],
  省く: ['はぶく'],
  省み: ['かえりみ'],
  表す: ['あらわす'],
  表れ: ['あらわれ'],
  定める: ['さだめる'],
  設ける: ['もうける'],
  向く: ['むく'],
  向い: ['むい', 'むかい'],
  要る: ['いる'],
  要っ: ['いっ'],
  被る: ['かぶる', 'こうむる'],
  被っ: ['かぶっ', 'こうむっ'],
  経つ: ['たつ'],
  経っ: ['たっ'],
  経る: ['へる'],
  経て: ['へて'],
};

// Entries in AMBIGUOUS_READINGS that actually have >1 candidate or special jukujikun
const REVIEW_TRIGGERS: Record<string, string[]> = Object.fromEntries(
  Object.entries(AMBIGUOUS_READINGS).filter(([word, cands]) => {
    if (cands.length > 1) return true;
    // Also require manual review for special jukujikun like 風邪 / 二十歳
    return word === '風邪' || word === '二十歳';
  })
);

function katakanaToHiragana(str: string): string {
  return str.replace(/[\u30a1-\u30f6]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0x60));
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Aligns kanji runs and kana runs in a token so okurigana ALWAYS stays outside <ruby>.
 * Returns null if alignment fails or produces non-kana reading.
 */
function buildRubyWithOkuriganaOutside(surface: string, hiraReading: string): string | null {
  if (!KANJI_CHAR_RE.test(surface)) return surface;
  if (!hiraReading || !/^[\u3040-\u309f\u30a0-\u30ffー]+$/.test(hiraReading)) return null;

  // Split surface into alternating kanji and non-kanji runs
  const parts = surface.match(/([\u4e00-\u9faf々ヶヵ]+|[^\u4e00-\u9faf々ヶヵ]+)/g);
  if (!parts) return null;

  // Pure kanji run
  if (parts.length === 1) {
    return `<ruby>${surface}<rt>${hiraReading}</rt></ruby>`;
  }

  // Build regex matching kana runs verbatim (in hiragana) and capturing kanji readings
  let regexStr = '^';
  const isKanjiPart: boolean[] = [];
  for (const p of parts) {
    if (KANJI_CHAR_RE.test(p)) {
      regexStr += '(.+?)';
      isKanjiPart.push(true);
    } else {
      regexStr += escapeRegExp(katakanaToHiragana(p));
      isKanjiPart.push(false);
    }
  }
  regexStr += '$';

  const m = hiraReading.match(new RegExp(regexStr));
  if (!m) return null;

  let capIdx = 1;
  let result = '';
  for (let i = 0; i < parts.length; i++) {
    if (isKanjiPart[i]) {
      const rt = m[capIdx++];
      if (!rt || !/^[\u3040-\u309f\u30a0-\u30ffー]+$/.test(rt)) return null;
      result += `<ruby>${parts[i]}<rt>${rt}</rt></ruby>`;
    } else {
      result += parts[i];
    }
  }
  return result;
}

interface ReviewItem {
  id: string;
  field: string;
  token: string;
  sentence: string;
  candidates: string;
}

interface RubySpan {
  plainStart: number;
  plainEnd: number;
  rawHtml: string;
}

/**
 * Parses an HTML string containing optional <ruby>...</ruby> blocks into:
 * - `plain`: the full stripped plain text (same as stripRubyHtml)
 * - `existingSpans`: character ranges in `plain` that already have `<ruby>...</ruby>`
 */
function parseExistingRuby(html: string): {plain: string; existingSpans: RubySpan[]} {
  const existingSpans: RubySpan[] = [];
  let plain = '';
  const rubyRe = /<ruby>([\s\S]*?)<\/ruby>/g;
  let lastIdx = 0;
  let match: RegExpExecArray | null;

  while ((match = rubyRe.exec(html)) !== null) {
    if (match.index > lastIdx) {
      plain += html.slice(lastIdx, match.index);
    }
    const innerPlain = match[1].replace(/<rt>[\s\S]*?<\/rt>/g, '').replace(/<rp>[\s\S]*?<\/rp>/g, '');
    const start = plain.length;
    plain += innerPlain;
    const end = plain.length;
    existingSpans.push({plainStart: start, plainEnd: end, rawHtml: match[0]});
    lastIdx = match.index + match[0].length;
  }
  if (lastIdx < html.length) {
    plain += html.slice(lastIdx);
  }
  return {plain, existingSpans};
}

interface AnnotateContext {
  id: string;
  field: string;
  headwordK?: string;
  headwordR?: string;
}

function loadTokenizer(): Promise<kuromoji.Tokenizer<kuromoji.IpadicFeatures>> {
  const dicPath = path.resolve(process.cwd(), 'node_modules/kuromoji/dict');
  return new Promise((resolve, reject) => {
    kuromoji.builder({dicPath}).build((err, tokenizer) => {
      if (err) reject(err);
      else resolve(tokenizer);
    });
  });
}

function countOutsideRuby(html: string): number {
  const stripped = html.replace(/<ruby>[\s\S]*?<\/ruby>/g, '');
  return (stripped.match(KANJI_GLOBAL_RE) || []).length;
}

function annotateHtml(
  tokenizer: kuromoji.Tokenizer<kuromoji.IpadicFeatures>,
  html: string,
  ctx: AnnotateContext,
  reviewOut: ReviewItem[]
): string {
  if (countOutsideRuby(html) === 0) return html;

  const {plain, existingSpans} = parseExistingRuby(html);
  const tokens = tokenizer.tokenize(plain);

  // Build quick lookup of character indices covered by existing <ruby> spans
  const spanAt = new Map<number, RubySpan>();
  const covered = new Uint8Array(plain.length);
  for (const sp of existingSpans) {
    spanAt.set(sp.plainStart, sp);
    for (let i = sp.plainStart; i < sp.plainEnd; i++) covered[i] = 1;
  }

  // Compute authoritative headword reading span (if headwordK & headwordR are provided)
  const headwordSpans: {start: number; end: number; ruby: string}[] = [];
  if (ctx.headwordK && ctx.headwordR && KANJI_CHAR_RE.test(ctx.headwordK)) {
    const cleanK = ctx.headwordK.replace(/[〜～]/g, '');
    const cleanR = ctx.headwordR.replace(/[〜～]/g, '');
    // Try exact match of cleanK first, then kanji prefix stem (for conjugated verbs/adjs)
    const kanjiHeadMatch = cleanK.match(/^([\u4e00-\u9faf々ヶヵ]+)/);
    const okuri = kanjiHeadMatch ? cleanK.slice(kanjiHeadMatch[1].length) : '';
    const fullRuby = buildRubyWithOkuriganaOutside(cleanK, cleanR);

    if (fullRuby) {
      let searchFrom = 0;
      while (searchFrom < plain.length) {
        const idx = plain.indexOf(cleanK, searchFrom);
        if (idx < 0) break;
        let overlapsExisting = false;
        for (let i = idx; i < idx + cleanK.length; i++) {
          if (covered[i]) {
            overlapsExisting = true;
            break;
          }
        }
        if (!overlapsExisting) {
          headwordSpans.push({start: idx, end: idx + cleanK.length, ruby: fullRuby});
        }
        searchFrom = idx + cleanK.length;
      }
    }

    // If cleanK didn't match (e.g. conjugated verb), match kanji prefix stem if okurigana matches reading suffix
    if (
      headwordSpans.length === 0 &&
      kanjiHeadMatch &&
      okuri &&
      cleanR.endsWith(okuri) &&
      cleanR.length > okuri.length
    ) {
      const kanjiStem = kanjiHeadMatch[1];
      const stemReading = cleanR.slice(0, cleanR.length - okuri.length);
      let searchFrom = 0;
      while (searchFrom < plain.length) {
        const idx = plain.indexOf(kanjiStem, searchFrom);
        if (idx < 0) break;
        let overlapsExisting = false;
        for (let i = idx; i < idx + kanjiStem.length; i++) {
          if (covered[i]) {
            overlapsExisting = true;
            break;
          }
        }
        if (!overlapsExisting) {
          headwordSpans.push({
            start: idx,
            end: idx + kanjiStem.length,
            ruby: `<ruby>${kanjiStem}<rt>${stemReading}</rt></ruby>`,
          });
        }
        searchFrom = idx + kanjiStem.length;
      }
    }
  }

  // Merge existingSpans and headwordSpans into a unified replacement map by plainStart
  const replacements = new Map<number, {end: number; html: string}>();
  const locked = new Uint8Array(plain.length);

  for (const sp of existingSpans) {
    replacements.set(sp.plainStart, {end: sp.plainEnd, html: sp.rawHtml});
    for (let i = sp.plainStart; i < sp.plainEnd; i++) locked[i] = 1;
  }
  for (const hw of headwordSpans) {
    let ok = true;
    for (let i = hw.start; i < hw.end; i++) {
      if (locked[i]) {
        ok = false;
        break;
      }
    }
    if (ok) {
      replacements.set(hw.start, {end: hw.end, html: hw.ruby});
      for (let i = hw.start; i < hw.end; i++) locked[i] = 1;
    }
  }

  // Process remaining kuromoji tokens
  let cursor = 0;
  for (let tIdx = 0; tIdx < tokens.length; tIdx++) {
    const tok = tokens[tIdx];
    const surface = tok.surface_form;
    const start = plain.indexOf(surface, cursor);
    if (start < 0) continue;
    const end = start + surface.length;
    cursor = end;

    if (!KANJI_CHAR_RE.test(surface)) continue;

    // Check if kanji chars in this token are already locked by existing ruby or headword ruby
    let anyKanjiLocked = false;
    let allKanjiLocked = true;
    for (let i = start; i < end; i++) {
      if (!KANJI_CHAR_RE.test(plain[i])) continue;
      if (locked[i]) anyKanjiLocked = true;
      else allKanjiLocked = false;
    }
    if (allKanjiLocked) continue;

    // If partially overlapping an existing ruby span (e.g. broken partial ruby like 前<ruby>年<rt>とし</rt></ruby>),
    // flag for review rather than overwriting existing ruby automatically.
    if (anyKanjiLocked) {
      const unlockedPart = plain.slice(start, end);
      const kuromojiHira = tok.reading && tok.reading !== '*' ? katakanaToHiragana(tok.reading) : '?';
      reviewOut.push({
        id: ctx.id,
        field: ctx.field,
        token: unlockedPart,
        sentence: plain,
        candidates: `${kuromojiHira} (overlap existing ruby)`,
      });
      continue;
    }

    const kuromojiHira =
      tok.reading && tok.reading !== '*' ? katakanaToHiragana(tok.reading) : '';

    // Check ambiguity triggers:
    // 1) Token surface or basic_form is in REVIEW_TRIGGERS
    const triggerBySurface = REVIEW_TRIGGERS[surface];
    const triggerByBase =
      tok.basic_form && tok.basic_form !== '*' ? REVIEW_TRIGGERS[tok.basic_form] : undefined;

    // 2) Unknown / missing reading from kuromoji
    if (!kuromojiHira) {
      reviewOut.push({
        id: ctx.id,
        field: ctx.field,
        token: surface,
        sentence: plain,
        candidates: '(bacaan tidak diketahui kuromoji)',
      });
      continue;
    }

    // 3) Check if adjacent token forms a known ambiguous pair or number+counter
    const nextTok = tokens[tIdx + 1];
    const prevTok = tokens[tIdx - 1];
    const isNumberCounter =
      (tok.pos_detail_1 === '数' || (prevTok && prevTok.pos_detail_1 === '数')) &&
      KANJI_CHAR_RE.test(surface);

    if (triggerBySurface || triggerByBase) {
      const cands = triggerBySurface ?? triggerByBase!;
      // Include kuromoji's suggested reading first if not already listed
      const allCands = Array.from(new Set([kuromojiHira, ...cands]));
      reviewOut.push({
        id: ctx.id,
        field: ctx.field,
        token: surface,
        sentence: plain,
        candidates: allCands.join(' / '),
      });
      continue;
    }

    if (isNumberCounter) {
      reviewOut.push({
        id: ctx.id,
        field: ctx.field,
        token: surface,
        sentence: plain,
        candidates: `${kuromojiHira} (angka/counter)`,
      });
      continue;
    }

    // 4) Special case: kuromoji sometimes mis-reads 々 (iteration mark) or single kanji with non-aligned reading
    if (surface.includes('々') || surface.includes('ヶ') || surface.includes('ヵ')) {
      reviewOut.push({
        id: ctx.id,
        field: ctx.field,
        token: surface,
        sentence: plain,
        candidates: `${kuromojiHira} (tanda pengulangan/khusus)`,
      });
      continue;
    }

    // Build okurigana-outside ruby
    const built = buildRubyWithOkuriganaOutside(surface, kuromojiHira);
    if (!built) {
      reviewOut.push({
        id: ctx.id,
        field: ctx.field,
        token: surface,
        sentence: plain,
        candidates: `${kuromojiHira} (alignment perlu dicek)`,
      });
      continue;
    }

    replacements.set(start, {end, html: built});
    for (let i = start; i < end; i++) locked[i] = 1;
  }

  // Reconstruct final HTML string
  let out = '';
  let pos = 0;
  while (pos < plain.length) {
    const rep = replacements.get(pos);
    if (rep) {
      out += rep.html;
      pos = rep.end;
    } else {
      out += plain[pos];
      pos += 1;
    }
  }

  // Safety invariant: stripRubyHtml(out) must equal plain!
  if (stripRubyHtml(out) !== plain) {
    throw new Error(
      `Ruby strip mismatch on ${ctx.id}.${ctx.field}: expected "${plain}", got "${stripRubyHtml(out)}"`
    );
  }

  return out;
}

function csvEscape(s: string): string {
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function escapeTsSingleQuoted(s: string): string {
  return s.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

/**
 * Helper to parse JS/TS string literal tokens inside a single array tuple line in kanjiVocabExtra.ts / kotobaExtra.ts.
 */
function updateExtraTupleFile(
  filePath: string,
  expectedTupleKind: 'kanji' | 'kotoba',
  shadowedHeadwords: Set<string>,
  tokenizer: kuromoji.Tokenizer<kuromoji.IpadicFeatures>,
  reviewOut: ReviewItem[],
  dryRun: boolean
): {before: number; after: number; updatedRows: number} {
  const src = fs.readFileSync(filePath, 'utf8');
  const lines = src.split('\n');
  let before = 0;
  let after = 0;
  let updatedRows = 0;
  const seenInExtra = new Set<string>();

  const outLines = lines.map((line) => {
    if (!/^\s+\['[kw]\d+'/.test(line)) return line;
    // Safely parse the tuple literal via Function (these files are static TS data arrays)
    const trimmed = line.trim().replace(/,\s*$/, '');
    const tuple = new Function(`return ${trimmed};`)() as unknown[];

    if (expectedTupleKind === 'kanji') {
      const [id, k, r, m, ex, exi, dif, existingExRuby] = tuple as [
        string,
        string,
        string,
        string,
        string,
        string,
        string,
        string | undefined,
      ];
      if (shadowedHeadwords.has(k) || seenInExtra.has(k)) return line;
      seenInExtra.add(k);
      const currentRuby =
        existingExRuby ?? (ex.includes(k) ? ex.replace(k, `<ruby>${k}<rt>${r}</rt></ruby>`) : ex);
      const bCount = countOutsideRuby(currentRuby);
      before += bCount;
      if (bCount === 0) return line;

      const nextRuby = annotateHtml(
        tokenizer,
        currentRuby,
        {id, field: 'exRuby', headwordK: k, headwordR: r},
        reviewOut
      );
      const aCount = countOutsideRuby(nextRuby);
      after += aCount;
      if (nextRuby !== currentRuby || !existingExRuby) {
        updatedRows++;
        return `  ['${escapeTsSingleQuoted(id)}', '${escapeTsSingleQuoted(k)}', '${escapeTsSingleQuoted(r)}', '${escapeTsSingleQuoted(m)}', '${escapeTsSingleQuoted(ex)}', '${escapeTsSingleQuoted(exi)}', '${escapeTsSingleQuoted(dif)}', '${escapeTsSingleQuoted(nextRuby)}'],`;
      }
      return line;
    } else {
      const [id, k, r, m, ex, exi, dif, collocations, syn, reg, existingExRuby] = tuple as [
        string,
        string,
        string,
        string,
        string,
        string,
        string,
        [string, string][] | undefined,
        string | undefined,
        string | undefined,
        string | undefined,
      ];
      if (shadowedHeadwords.has(k) || seenInExtra.has(k)) return line;
      seenInExtra.add(k);
      // Reproduce kotobaExtra's makeRuby when existingExRuby is absent
      const computeDefaultRuby = () => {
        const kanjiMatch = k.match(/^([\u4e00-\u9faf々]+)/);
        if (!kanjiMatch) return ex;
        const kanjiHead = kanjiMatch[1];
        const okurigana = k.slice(kanjiHead.length);
        const readingHead =
          okurigana && r.endsWith(okurigana) ? r.slice(0, r.length - okuri.length) : r;
        if (!readingHead || !ex.includes(kanjiHead)) return ex;
        return ex.replace(kanjiHead, `<ruby>${kanjiHead}<rt>${readingHead}</rt></ruby>`);
      };
      const okuri = (() => {
        const km = k.match(/^([\u4e00-\u9faf々]+)/);
        return km ? k.slice(km[1].length) : '';
      })();
      const currentRuby = existingExRuby ?? computeDefaultRuby();
      const bCount = countOutsideRuby(currentRuby);
      before += bCount;
      if (bCount === 0) return line;

      const nextRuby = annotateHtml(
        tokenizer,
        currentRuby,
        {id, field: 'exRuby', headwordK: k, headwordR: r},
        reviewOut
      );
      const aCount = countOutsideRuby(nextRuby);
      after += aCount;
      if (nextRuby !== currentRuby || !existingExRuby) {
        updatedRows++;
        const colStr = collocations
          ? `[${collocations.map(([a, b]) => `['${escapeTsSingleQuoted(a)}', '${escapeTsSingleQuoted(b)}']`).join(', ')}]`
          : 'undefined';
        const synStr = syn !== undefined ? `'${escapeTsSingleQuoted(syn)}'` : 'undefined';
        const regStr = reg !== undefined ? `'${escapeTsSingleQuoted(reg)}'` : 'undefined';
        return `  ['${escapeTsSingleQuoted(id)}', '${escapeTsSingleQuoted(k)}', '${escapeTsSingleQuoted(r)}', '${escapeTsSingleQuoted(m)}', '${escapeTsSingleQuoted(ex)}', '${escapeTsSingleQuoted(exi)}', '${escapeTsSingleQuoted(dif)}', ${colStr}, ${synStr}, ${regStr}, '${escapeTsSingleQuoted(nextRuby)}'],`;
      }
      return line;
    }
  });

  if (!dryRun && updatedRows > 0) {
    fs.writeFileSync(filePath, outLines.join('\n'), 'utf8');
  }
  return {before, after, updatedRows};
}

/**
 * Updates string properties (`ex:`, `ex2:`, or array strings in `paras:`/`parasB:`) inside TS object-literal data files
 * (bunpou.ts, bunpouExtra.ts, dokkai.ts, onomatopoeia.ts).
 */
function updateTsObjectFile(
  filePath: string,
  mode: 'bunpou' | 'dokkai',
  tokenizer: kuromoji.Tokenizer<kuromoji.IpadicFeatures>,
  reviewOut: ReviewItem[],
  dryRun: boolean
): {before: number; after: number; updatedFields: number} {
  const src = fs.readFileSync(filePath, 'utf8');
  const lines = src.split('\n');
  let before = 0;
  let after = 0;
  let updatedFields = 0;
  let currentId = 'unknown';
  let inParas: 'paras' | 'parasB' | null = null;
  let paraIdx = 0;

  const outLines = lines.map((line) => {
    const idMatch = line.match(/^\s+id:\s*'([^']+)'/);
    if (idMatch) {
      currentId = idMatch[1];
      inParas = null;
      paraIdx = 0;
      return line;
    }

    if (mode === 'bunpou') {
      const m = line.match(/^(\s+(ex|ex2):\s*)'((?:[^'\\]|\\.)*)',$/);
      if (!m) return line;
      const [, prefix, fieldName, rawEscaped] = m;
      const val = rawEscaped.replace(/\\'/g, "'").replace(/\\\\/g, '\\');
      const bCount = countOutsideRuby(val);
      before += bCount;
      if (bCount === 0) return line;
      const nextVal = annotateHtml(tokenizer, val, {id: currentId, field: fieldName}, reviewOut);
      const aCount = countOutsideRuby(nextVal);
      after += aCount;
      if (nextVal !== val) {
        updatedFields++;
        return `${prefix}'${escapeTsSingleQuoted(nextVal)}',`;
      }
      return line;
    } else {
      if (/^\s+paras:\s*\[/.test(line)) {
        inParas = 'paras';
        paraIdx = 0;
        return line;
      }
      if (/^\s+parasB:\s*\[/.test(line)) {
        inParas = 'parasB';
        paraIdx = 0;
        return line;
      }
      if (inParas && /^\s+\],/.test(line)) {
        inParas = null;
        return line;
      }
      if (inParas) {
        const m = line.match(/^(\s+)'((?:[^'\\]|\\.)*)',$/);
        if (!m) return line;
        const [, indent, rawEscaped] = m;
        const val = rawEscaped.replace(/\\'/g, "'").replace(/\\\\/g, '\\');
        const fieldName = `${inParas}[${paraIdx}]`;
        paraIdx++;
        const bCount = countOutsideRuby(val);
        before += bCount;
        if (bCount === 0) return line;
        const nextVal = annotateHtml(tokenizer, val, {id: currentId, field: fieldName}, reviewOut);
        const aCount = countOutsideRuby(nextVal);
        after += aCount;
        if (nextVal !== val) {
          updatedFields++;
          return `${indent}'${escapeTsSingleQuoted(nextVal)}',`;
        }
        return line;
      }
      return line;
    }
  });

  if (!dryRun && updatedFields > 0) {
    fs.writeFileSync(filePath, outLines.join('\n'), 'utf8');
  }
  return {before, after, updatedFields};
}

async function main() {
  const dryRun = process.argv.includes('--dry-run');
  const tokenizer = await loadTokenizer();
  const reviewItems: ReviewItem[] = [];

  const stats: Record<string, {before: number; after: number}> = {
    KANJI_VOCAB: {before: 0, after: 0},
    KOTOBA_LIST: {before: 0, after: 0},
    BUNPOU_LIST: {before: 0, after: 0},
    ONOMATOPOEIA_LIST: {before: 0, after: 0},
    DOKKAI_PASSAGES: {before: 0, after: 0},
  };

  // 1. kanjiVocabData.json
  const kanjiJsonHeadwords = new Set<string>();
  {
    const p = path.resolve(process.cwd(), 'src/data/kanjiVocabData.json');
    const items = JSON.parse(fs.readFileSync(p, 'utf8')) as Array<{
      id: string;
      k: string;
      r: string;
      ex: string;
      exRuby: string;
    }>;
    let changed = false;
    for (const item of items) {
      kanjiJsonHeadwords.add(item.k);
      const b = countOutsideRuby(item.exRuby);
      stats.KANJI_VOCAB.before += b;
      if (b === 0) continue;
      const next = annotateHtml(
        tokenizer,
        item.exRuby,
        {id: item.id, field: 'exRuby', headwordK: item.k, headwordR: item.r},
        reviewItems
      );
      stats.KANJI_VOCAB.after += countOutsideRuby(next);
      if (next !== item.exRuby) {
        item.exRuby = next;
        changed = true;
      }
    }
    if (!dryRun && changed) fs.writeFileSync(p, JSON.stringify(items, null, 2) + '\n', 'utf8');
  }

  // 2. kanjiVocabExtra.ts
  {
    const res = updateExtraTupleFile(
      path.resolve(process.cwd(), 'src/data/kanjiVocabExtra.ts'),
      'kanji',
      kanjiJsonHeadwords,
      tokenizer,
      reviewItems,
      dryRun
    );
    stats.KANJI_VOCAB.before += res.before;
    stats.KANJI_VOCAB.after += res.after;
  }

  // 3. kotobaData.json
  const kotobaJsonHeadwords = new Set<string>();
  {
    const p = path.resolve(process.cwd(), 'src/data/kotobaData.json');
    const items = JSON.parse(fs.readFileSync(p, 'utf8')) as Array<{
      id: string;
      k: string;
      r: string;
      ex: string;
      exRuby: string;
      ex2?: string;
      ex2Ruby?: string;
    }>;
    let changed = false;
    for (const item of items) {
      kotobaJsonHeadwords.add(item.k);
      const b1 = countOutsideRuby(item.exRuby);
      stats.KOTOBA_LIST.before += b1;
      if (b1 > 0) {
        const next = annotateHtml(
          tokenizer,
          item.exRuby,
          {id: item.id, field: 'exRuby', headwordK: item.k, headwordR: item.r},
          reviewItems
        );
        stats.KOTOBA_LIST.after += countOutsideRuby(next);
        if (next !== item.exRuby) {
          item.exRuby = next;
          changed = true;
        }
      }
      if (item.ex2Ruby) {
        const b2 = countOutsideRuby(item.ex2Ruby);
        stats.KOTOBA_LIST.before += b2;
        if (b2 > 0) {
          const next2 = annotateHtml(
            tokenizer,
            item.ex2Ruby,
            {id: item.id, field: 'ex2Ruby', headwordK: item.k, headwordR: item.r},
            reviewItems
          );
          stats.KOTOBA_LIST.after += countOutsideRuby(next2);
          if (next2 !== item.ex2Ruby) {
            item.ex2Ruby = next2;
            changed = true;
          }
        }
      }
    }
    if (!dryRun && changed) fs.writeFileSync(p, JSON.stringify(items, null, 2) + '\n', 'utf8');
  }

  // 4. kotobaExtra.ts
  {
    const res = updateExtraTupleFile(
      path.resolve(process.cwd(), 'src/data/kotobaExtra.ts'),
      'kotoba',
      kotobaJsonHeadwords,
      tokenizer,
      reviewItems,
      dryRun
    );
    stats.KOTOBA_LIST.before += res.before;
    stats.KOTOBA_LIST.after += res.after;
  }

  // 5. bunpouOrigData.json + bunpou.ts + bunpouExtra.ts
  {
    const p = path.resolve(process.cwd(), 'src/data/bunpouOrigData.json');
    const items = JSON.parse(fs.readFileSync(p, 'utf8')) as Array<{
      id: string;
      ex: string;
      ex2?: string;
    }>;
    let changed = false;
    for (const item of items) {
      const b1 = countOutsideRuby(item.ex);
      stats.BUNPOU_LIST.before += b1;
      if (b1 > 0) {
        const next = annotateHtml(tokenizer, item.ex, {id: item.id, field: 'ex'}, reviewItems);
        stats.BUNPOU_LIST.after += countOutsideRuby(next);
        if (next !== item.ex) {
          item.ex = next;
          changed = true;
        }
      }
      if (item.ex2) {
        const b2 = countOutsideRuby(item.ex2);
        stats.BUNPOU_LIST.before += b2;
        if (b2 > 0) {
          const next2 = annotateHtml(tokenizer, item.ex2, {id: item.id, field: 'ex2'}, reviewItems);
          stats.BUNPOU_LIST.after += countOutsideRuby(next2);
          if (next2 !== item.ex2) {
            item.ex2 = next2;
            changed = true;
          }
        }
      }
    }
    if (!dryRun && changed) fs.writeFileSync(p, JSON.stringify(items, null, 2) + '\n', 'utf8');

    for (const f of ['src/data/bunpou.ts', 'src/data/bunpouExtra.ts']) {
      const res = updateTsObjectFile(path.resolve(process.cwd(), f), 'bunpou', tokenizer, reviewItems, dryRun);
      stats.BUNPOU_LIST.before += res.before;
      stats.BUNPOU_LIST.after += res.after;
    }
  }

  // 6. dokkaiOrigData.json + dokkai.ts
  {
    const p = path.resolve(process.cwd(), 'src/data/dokkaiOrigData.json');
    const passages = JSON.parse(fs.readFileSync(p, 'utf8')) as Array<{
      id: string;
      paras: string[];
      parasB?: string[];
    }>;
    let changed = false;
    for (const psg of passages) {
      for (let i = 0; i < psg.paras.length; i++) {
        const b = countOutsideRuby(psg.paras[i]);
        stats.DOKKAI_PASSAGES.before += b;
        if (b === 0) continue;
        const next = annotateHtml(
          tokenizer,
          psg.paras[i],
          {id: psg.id, field: `paras[${i}]`},
          reviewItems
        );
        stats.DOKKAI_PASSAGES.after += countOutsideRuby(next);
        if (next !== psg.paras[i]) {
          psg.paras[i] = next;
          changed = true;
        }
      }
      if (psg.parasB) {
        for (let i = 0; i < psg.parasB.length; i++) {
          const b = countOutsideRuby(psg.parasB[i]);
          stats.DOKKAI_PASSAGES.before += b;
          if (b === 0) continue;
          const next = annotateHtml(
            tokenizer,
            psg.parasB[i],
            {id: psg.id, field: `parasB[${i}]`},
            reviewItems
          );
          stats.DOKKAI_PASSAGES.after += countOutsideRuby(next);
          if (next !== psg.parasB[i]) {
            psg.parasB[i] = next;
            changed = true;
          }
        }
      }
    }
    if (!dryRun && changed) fs.writeFileSync(p, JSON.stringify(passages, null, 2) + '\n', 'utf8');

    const res = updateTsObjectFile(
      path.resolve(process.cwd(), 'src/data/dokkai.ts'),
      'dokkai',
      tokenizer,
      reviewItems,
      dryRun
    );
    stats.DOKKAI_PASSAGES.before += res.before;
    stats.DOKKAI_PASSAGES.after += res.after;
  }

  // Write reports/furigana-review.csv
  const reportDir = path.resolve(process.cwd(), 'reports');
  fs.mkdirSync(reportDir, {recursive: true});
  const csvLines = ['id,field,kalimat,kandidat_bacaan'];
  for (const r of reviewItems) {
    csvLines.push(
      [r.id, r.field, r.sentence, `${r.token} -> ${r.candidates}`].map(csvEscape).join(',')
    );
  }
  const csvPath = path.join(reportDir, 'furigana-review.csv');
  fs.writeFileSync(csvPath, csvLines.join('\n') + '\n', 'utf8');

  console.log(dryRun ? '=== DRY RUN SUMMARY ===' : '=== APPLIED SUMMARY ===');
  for (const [ds, st] of Object.entries(stats)) {
    console.log(`  ${ds}: outside-ruby kanji ${st.before} -> ${st.after} (auto-filled ${st.before - st.after})`);
  }
  console.log(`  Review items written to reports/furigana-review.csv: ${reviewItems.length}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
