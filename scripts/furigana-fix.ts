/**
 * Idempotent furigana annotation & repair script powered exclusively by
 * Lindera + NINJAL UniDic (`lindera-wasm-unidic-nodejs`).
 *
 * Conventions:
 * - Wraps kanji (or kanji compounds) in `<ruby>表<rt>よみ</rt></ruby>`.
 * - Keeps trailing okurigana hiragana outside `<ruby>` (`<ruby>追<rt>お</rt></ruby>い<ruby>越<rt>こ</rt></ruby>す`).
 * - Leaves already-annotated `<ruby>...</ruby>` spans untouched (strictly idempotent).
 *
 * Usage:
 *   npm run furigana:fix             # annotate any untagged kanji in place
 *   npm run furigana:fix -- --check  # report only, exit 1 if untagged kanji remain
 */
import fs from 'node:fs';
import path from 'node:path';
import * as lindera from 'lindera-wasm-unidic-nodejs';
import {
  BUNPOU_LIST,
  COMPOUND_VERBS,
  CONFUSABLE_KANJI,
  DIAGNOSTIC_BANK,
  DOKKAI_PASSAGES,
  KANJI_VOCAB,
  KONTRAS_GROUPS,
  KOTOBA_LIST,
  LISTENING_QUESTIONS,
  N2_CLOZE_PASSAGES,
  N2_GOKEISEI_LIST,
  N2_PARAPHRASE_LIST,
  N2_USAGE_LIST,
  ONOMATOPOEIA_LIST,
  PRACTICE_QUESTIONS,
} from '../src/data/index';

const KANJI_RE = /[\u4e00-\u9faf\u3005]/;
const RUBY_CHUNK_RE = /<ruby>[^<]+<rt>[^<]+<\/rt><\/ruby>/g;

const builder = new lindera.TokenizerBuilder();
builder.setDictionary('embedded://unidic');
builder.setMode('normal');
const tokenizer = builder.build();

function kataToHira(s: string): string {
  return s.replace(/[\u30a1-\u30f6]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0x60));
}

function stripRubyTags(html: string): string {
  return html.replace(RUBY_CHUNK_RE, '');
}

function buildRubyWithOkuriganaOutside(surface: string, reading: string): string {
  let lead = 0;
  while (
    lead < surface.length &&
    lead < reading.length &&
    !KANJI_RE.test(surface[lead]) &&
    surface[lead] === reading[lead]
  ) {
    lead++;
  }
  let trail = 0;
  while (
    trail < surface.length - lead &&
    trail < reading.length - lead &&
    !KANJI_RE.test(surface[surface.length - 1 - trail]) &&
    surface[surface.length - 1 - trail] === reading[reading.length - 1 - trail]
  ) {
    trail++;
  }
  const prefix = surface.slice(0, lead);
  const coreSurface = surface.slice(lead, surface.length - trail);
  const coreReading = reading.slice(lead, reading.length - trail);
  const suffix = trail > 0 ? surface.slice(surface.length - trail) : '';
  if (!coreSurface || !coreReading || !KANJI_RE.test(coreSurface)) {
    return surface;
  }
  return `${prefix}<ruby>${coreSurface}<rt>${coreReading}</rt></ruby>${suffix}`;
}

export function annotatePlainChunk(text: string): string {
  if (!KANJI_RE.test(text)) return text;
  const tokens = tokenizer.tokenize(text);
  let out = '';
  for (const t of tokens) {
    if (!KANJI_RE.test(t.surface)) {
      out += t.surface;
      continue;
    }
    const rawReading = t.details?.[9] || t.details?.[6];
    if (!rawReading || rawReading === '*') {
      out += t.surface;
      continue;
    }
    out += buildRubyWithOkuriganaOutside(t.surface, kataToHira(rawReading));
  }
  return out;
}

export function annotateMissingFurigana(html: string): string {
  let out = '';
  let lastIdx = 0;
  for (const match of html.matchAll(RUBY_CHUNK_RE)) {
    const start = match.index ?? 0;
    if (start > lastIdx) {
      out += annotatePlainChunk(html.slice(lastIdx, start));
    }
    out += match[0];
    lastIdx = start + match[0].length;
  }
  if (lastIdx < html.length) {
    out += annotatePlainChunk(html.slice(lastIdx));
  }
  return out;
}

interface CheckedField {
  file: string;
  id: string;
  field: string;
  value: string;
  whitelistedTarget?: string;
}

const READING_PRACTICE_IDS = new Set([
  'pr_orig_7',
  'pr_orig_8',
  'pr_orig_11',
  'pr_orig_53',
  'pr_orig_54',
  'pr_orig_55',
  'pr_orig_56',
  'pr_orig_57',
  'pr_orig_58',
  'pr_orig_59',
  'pr_orig_60',
  'pr_orig_61',
  'pr_orig_66',
  'pr_orig_67',
  'pr_orig_68',
  'pr_orig_69',
]);

function stripRubyMarkupToPlain(html: string): string {
  return html.replace(/<ruby>([^<]+)<rt>[^<]+<\/rt><\/ruby>/g, '$1');
}

function extractReadingTarget(html: string): string | undefined {
  const plainQ = stripRubyMarkupToPlain(html);
  const mB = plainQ.match(/—\s*([^\s—]+)\s*の読み方は/);
  if (mB) return mB[1];
  const mA = plainQ.match(/^「([^」]+)」の読み方は/);
  if (mA) return mA[1];
  const mC = plainQ.match(/「([^」]+)」.*Bacaan/i);
  if (mC) return mC[1];
  return undefined;
}

function stripRubyAndTarget(html: string, target?: string): string {
  let out = stripRubyTags(html);
  if (target) {
    out = out.replaceAll(target, '');
  }
  return out;
}

function collectAllFuriganaFields(): CheckedField[] {
  const fields: CheckedField[] = [];
  const push = (
    file: string,
    id: string,
    field: string,
    value?: string,
    whitelistedTarget?: string
  ) => {
    if (typeof value === 'string' && value.length > 0) {
      fields.push({file, id, field, value, whitelistedTarget});
    }
  };

  for (const item of KANJI_VOCAB) {
    push('src/data/vocab.ts', item.id, 'exRuby', item.exRuby);
    item.collocationsRuby?.forEach((c, i) =>
      push('src/data/collocationsRubyData.json', item.id, `collocationsRuby[${i}]`, c)
    );
  }
  for (const item of KOTOBA_LIST) {
    push('src/data/vocab.ts', item.id, 'exRuby', item.exRuby);
    push('src/data/vocab.ts', item.id, 'ex2Ruby', item.ex2Ruby);
    item.collocationsRuby?.forEach((c, i) =>
      push('src/data/collocationsRubyData.json', item.id, `collocationsRuby[${i}]`, c)
    );
  }
  for (const item of BUNPOU_LIST) {
    push('src/data/bunpou.ts', item.id, 'ex', item.ex);
    push('src/data/bunpou.ts', item.id, 'ex2', item.ex2);
  }
  for (const item of ONOMATOPOEIA_LIST) {
    push('src/data/onomatopoeia.ts', item.id, 'exRuby', item.exRuby);
    item.collocationsRuby?.forEach((c, i) =>
      push('src/data/onomatopoeia.ts', item.id, `collocationsRuby[${i}]`, c)
    );
  }
  for (const p of DOKKAI_PASSAGES) {
    push('src/data/dokkai.ts', p.id, 'titleRuby', p.titleRuby);
    p.paras.forEach((para, i) => push('src/data/dokkai.ts', p.id, `paras[${i}]`, para));
    p.parasB?.forEach((para, i) => push('src/data/dokkai.ts', p.id, `parasB[${i}]`, para));
    p.infoTable?.headers.forEach((h, i) =>
      push('src/data/dokkai.ts', p.id, `infoTable.headers[${i}]`, h)
    );
    p.infoTable?.rows.forEach((row, r) =>
      row.forEach((cell, c) =>
        push('src/data/dokkai.ts', p.id, `infoTable.rows[${r}][${c}]`, cell)
      )
    );
    p.qs.forEach((q, qi) => {
      push('src/data/dokkai.ts', p.id, `qs[${qi}].q`, q.q);
      push('src/data/dokkai.ts', p.id, `qs[${qi}].d`, q.d);
      q.opts.forEach((opt, oi) =>
        push('src/data/dokkai.ts', p.id, `qs[${qi}].opts[${oi}]`, opt)
      );
    });
  }
  for (const q of LISTENING_QUESTIONS) {
    push('src/data/listening.ts', q.id, 'situation', q.situation);
    push('src/data/listening.ts', q.id, 'q', q.q);
    push('src/data/listening.ts', q.id, 'd', q.d);
    q.opts.forEach((opt, i) => push('src/data/listening.ts', q.id, `opts[${i}]`, opt));
    q.lines.forEach((l, i) => push('src/data/listening.ts', q.id, `lines[${i}].ruby`, l.ruby));
  }
  for (const q of DIAGNOSTIC_BANK) {
    const target = q.type === 'Reading' ? extractReadingTarget(q.q) : undefined;
    push('src/data/diagnosticData.json', q.id, 'q', q.q, target);
    push('src/data/diagnosticData.json', q.id, 'd', q.d);
    q.opts.forEach((opt, i) => push('src/data/diagnosticData.json', q.id, `opts[${i}]`, opt));
  }
  for (const q of PRACTICE_QUESTIONS) {
    const target = READING_PRACTICE_IDS.has(q.id) ? extractReadingTarget(q.q) : undefined;
    push('src/data/practice.ts', q.id, 'q', q.q, target);
    push('src/data/practice.ts', q.id, 'd', q.d);
    q.opts?.forEach((opt, i) => push('src/data/practice.ts', q.id, `opts[${i}]`, opt));
  }
  for (const g of KONTRAS_GROUPS) {
    g.items.forEach(([, , ex], i) =>
      push('src/data/kontras.ts', g.id, `items[${i}][2]`, ex)
    );
    g.quiz.forEach((q, qi) => {
      push('src/data/kontras.ts', g.id, `quiz[${qi}].q`, q.q);
      push('src/data/kontras.ts', g.id, `quiz[${qi}].d`, q.d);
      q.opts.forEach((opt, oi) =>
        push('src/data/kontras.ts', g.id, `quiz[${qi}].opts[${oi}]`, opt)
      );
    });
  }
  for (const cv of COMPOUND_VERBS) {
    push('src/data/n2Traps.ts', cv.id, 'exRuby', cv.exRuby);
  }
  for (const ck of CONFUSABLE_KANJI) {
    push('src/data/n2Traps.ts', ck.id, 'quiz.q', ck.quiz.q);
    push('src/data/n2Traps.ts', ck.id, 'quiz.d', ck.quiz.d);
  }
  for (const gk of N2_GOKEISEI_LIST) {
    push('src/data/n2ExamDrills.ts', gk.id, 'sentenceRuby', gk.sentenceRuby);
  }
  for (const cl of N2_CLOZE_PASSAGES) {
    push('src/data/n2ExamDrills.ts', cl.id, 'body', cl.body);
  }
  for (const u of N2_USAGE_LIST) {
    u.opts.forEach((opt, i) => push('src/data/n2ExamDrills.ts', u.id, `opts[${i}]`, opt));
  }
  for (const p of N2_PARAPHRASE_LIST) {
    push('src/data/n2ExamDrills.ts', p.id, 'sentenceRuby', p.sentenceRuby);
    p.opts.forEach((opt, i) => push('src/data/n2ExamDrills.ts', p.id, `opts[${i}]`, opt));
  }

  return fields;
}

function main() {
  const checkOnly = process.argv.includes('--check');
  const fields = collectAllFuriganaFields();
  const untagged = fields.filter((f) =>
    KANJI_RE.test(stripRubyAndTarget(f.value, f.whitelistedTarget))
  );

  console.log(
    `[furigana:fix] Checked ${fields.length} furigana fields using Lindera/UniDic; untagged fields: ${untagged.length}`
  );

  if (untagged.length === 0) {
    return;
  }

  if (checkOnly) {
    for (const u of untagged.slice(0, 20)) {
      console.error(`  - ${u.file} ${u.id}.${u.field}: ${u.value.slice(0, 80)}`);
    }
    process.exit(1);
  }

  // Group replacements by file and apply exact literal replacements idempotently
  const byFile = new Map<string, CheckedField[]>();
  for (const item of untagged) {
    const list = byFile.get(item.file) ?? [];
    list.push(item);
    byFile.set(item.file, list);
  }

  let patchedCount = 0;
  for (const [relFile, items] of byFile.entries()) {
    const absPath = path.resolve(process.cwd(), relFile);
    let source = fs.readFileSync(absPath, 'utf8');
    let fileChanged = false;
    for (const item of items) {
      const annotated = annotateMissingFurigana(item.value);
      if (annotated !== item.value && source.includes(item.value)) {
        source = source.replace(item.value, annotated);
        patchedCount++;
        fileChanged = true;
      }
    }
    if (fileChanged) {
      fs.writeFileSync(absPath, source, 'utf8');
    }
  }
  console.log(`[furigana:fix] Patched ${patchedCount} field(s).`);
}

main();
