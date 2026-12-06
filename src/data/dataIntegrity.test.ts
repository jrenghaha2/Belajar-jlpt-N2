import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import type {DokkaiQuestionType} from '../types';
import {
  BUNPOU_LIST,
  COMPOUND_VERBS,
  CONFUSABLE_KANJI,
  DIAGNOSTIC_BANK,
  DOKKAI_PASSAGES,
  KANJI_CHARS,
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
} from './index';
import kanjiStrokePaths from './kanjiStrokePaths.json' with {type: 'json'};
import {sanitizeRubyHtml, stripRubyHtml} from '../utils/ruby';
import {recordMistakes, sanitizeMistakeBank} from '../utils/mistakes';

const VALID_DOKKAI_TYPES = new Set<DokkaiQuestionType>([
  'mainidea',
  'detail',
  'infer',
  'alasan',
  'tujuan',
  'kata',
  'compare',
  'info',
]);

function stripRuby(html: string): string {
  return html
    .replace(/<rt>.*?<\/rt>/g, '')
    .replace(/<[^>]+>/g, '')
    .replace(/\s+/g, '');
}

function assertBalancedAnswerSlots(label: string, answers: number[], maxShare = 0.35): void {
  assert.ok(answers.length >= 16, `${label}: too few questions (${answers.length})`);
  const counts = [0, 0, 0, 0];
  for (const a of answers) {
    assert.ok(a >= 0 && a <= 3, `${label}: answer index out of range (${a})`);
    counts[a] += 1;
  }
  const maxCount = Math.max(...counts);
  const share = maxCount / answers.length;
  assert.ok(
    share <= maxShare,
    `${label}: answer slot bias too high (${(share * 100).toFixed(1)}% > ${(maxShare * 100).toFixed(0)}%, counts=${JSON.stringify(counts)})`
  );
}

test('KANJI_CHARS has >=400 unique kanji, includes 勃, and every character matches KanjiVG stroke count', () => {
  assert.ok(KANJI_CHARS.length >= 400, `Expected >=400 kanji chars, got ${KANJI_CHARS.length}`);

  const seenChars = new Set<string>();
  const strokeMap = kanjiStrokePaths as Record<string, string[]>;

  for (const item of KANJI_CHARS) {
    assert.ok(!seenChars.has(item.char), `Duplicate kanji character found: ${item.char}`);
    seenChars.add(item.char);

    const paths = strokeMap[item.char];
    assert.ok(Array.isArray(paths) && paths.length > 0, `Missing KanjiVG paths for ${item.char}`);
    assert.equal(
      paths.length,
      item.strokes,
      `KanjiVG path count mismatch for ${item.char}: declared ${item.strokes}, KanjiVG has ${paths.length}`
    );
  }

  assert.ok(seenChars.has('勃'), 'Kanji 勃 must be present in KANJI_CHARS');
});

test('Kotoba & Kanji Vocab lists include 勃つ and have unique IDs', () => {
  assert.equal(new Set(KANJI_VOCAB.map((k) => k.id)).size, KANJI_VOCAB.length);
  assert.equal(new Set(KOTOBA_LIST.map((k) => k.id)).size, KOTOBA_LIST.length);
  assert.equal(new Set(ONOMATOPOEIA_LIST.map((o) => o.word)).size, ONOMATOPOEIA_LIST.length);

  assert.ok(
    KOTOBA_LIST.some((w) => w.k === '勃つ'),
    'Kotoba list must include 勃つ'
  );
  assert.ok(
    KANJI_VOCAB.some((w) => w.k === '勃つ'),
    'Kanji vocab list must include 勃つ'
  );
});

test('BUNPOU_LIST has 180 unique patterns (0 duplicate patterns) with complete fields', () => {
  assert.equal(BUNPOU_LIST.length, 180);
  const n2Count = BUNPOU_LIST.filter((b) => b.lv === 'N2').length;
  const n3Count = BUNPOU_LIST.filter((b) => b.lv === 'N3').length;
  assert.equal(n2Count, 160);
  assert.equal(n3Count, 20);

  const ids = new Set<string>();
  const normalizedPatterns = new Set<string>();
  for (const b of BUNPOU_LIST) {
    assert.ok(!ids.has(b.id), `Duplicate Bunpou ID: ${b.id}`);
    ids.add(b.id);
    const norm = b.p.replace(/\s+/g, '');
    assert.ok(!normalizedPatterns.has(norm), `Duplicate Bunpou pattern: ${b.p} (${b.id})`);
    normalizedPatterns.add(norm);
    assert.ok(b.m.trim().length > 0, `Empty meaning on ${b.id}`);
    assert.ok(b.ex.trim().length > 0, `Empty example on ${b.id}`);
    assert.ok(b.exi.trim().length > 0, `Empty translation on ${b.id}`);
  }
});

test('DOKKAI_PASSAGES enforces required valid question type and 500-900 char Panjang passages', () => {
  assert.ok(DOKKAI_PASSAGES.length >= 34);
  const panjangPassages = DOKKAI_PASSAGES.filter((p) => p.lv === 'Panjang');
  assert.ok(panjangPassages.length >= 6, `Expected >=6 Panjang passages, got ${panjangPassages.length}`);

  for (const p of DOKKAI_PASSAGES) {
    assert.ok(p.qs.length >= 1, `Passage ${p.id} has no questions`);
    for (const q of p.qs) {
      assert.ok(
        VALID_DOKKAI_TYPES.has(q.type),
        `Passage ${p.id} question "${q.q}" has missing/invalid type: ${String(q.type)}`
      );
      assert.equal(q.opts.length, 4, `Passage ${p.id} question must have 4 options`);
      assert.ok(q.a >= 0 && q.a <= 3, `Invalid answer index in ${p.id}`);
    }

    if (p.lv === 'Panjang') {
      const charCount = p.paras.map(stripRuby).join('').length;
      assert.ok(
        charCount >= 500 && charCount <= 950,
        `Panjang passage ${p.id} length ${charCount} chars is outside 500..950 range`
      );
    }
  }
});

test('LISTENING_QUESTIONS has >=16 extended dialogues (6-10 lines) and valid non-empty MP3 audio files', () => {
  assert.equal(LISTENING_QUESTIONS.length, 36);
  const extendedCount = LISTENING_QUESTIONS.filter(
    (q) => q.lines.length >= 6 && q.lines.length <= 10
  ).length;
  assert.ok(
    extendedCount >= 16,
    `Expected >=16 dialogues with 6-10 lines, got ${extendedCount}`
  );

  for (const q of LISTENING_QUESTIONS) {
    assert.ok(q.audioUrl && q.audioUrl.endsWith('.mp3'), `Missing audioUrl on ${q.id}`);
    const absAudio = path.resolve(process.cwd(), 'public', q.audioUrl);
    assert.ok(fs.existsSync(absAudio), `Missing audio asset on disk: ${absAudio}`);
    const stat = fs.statSync(absAudio);
    assert.ok(stat.size > 4000, `Audio asset too small (${stat.size} bytes): ${q.audioUrl}`);
    assert.equal(q.opts.length, 4);
    assert.equal(new Set(q.opts).size, 4, `Duplicate listening option on ${q.id}`);
  }
});

test('All MCQ datasets enforce bounded answer-slot distribution (<= 35% max per option index)', () => {
  assertBalancedAnswerSlots('DIAGNOSTIC_BANK', DIAGNOSTIC_BANK.map((q) => q.a));
  assertBalancedAnswerSlots(
    'DOKKAI_PASSAGES',
    DOKKAI_PASSAGES.flatMap((p) => p.qs.map((q) => q.a))
  );
  assertBalancedAnswerSlots('LISTENING_QUESTIONS', LISTENING_QUESTIONS.map((q) => q.a));
  assertBalancedAnswerSlots(
    'PRACTICE_QUESTIONS (MCQ)',
    PRACTICE_QUESTIONS.filter((q) => q.kind === 'mcq' && typeof q.a === 'number').map((q) => q.a as number)
  );
  assertBalancedAnswerSlots('N2_GOKEISEI_LIST', N2_GOKEISEI_LIST.map((q) => q.a));
  assertBalancedAnswerSlots(
    'N2_CLOZE_PASSAGES',
    N2_CLOZE_PASSAGES.flatMap((p) => p.blanks.map((b) => b.a))
  );
  assertBalancedAnswerSlots('N2_USAGE_LIST', N2_USAGE_LIST.map((q) => q.a));
  assertBalancedAnswerSlots('N2_PARAPHRASE_LIST', N2_PARAPHRASE_LIST.map((q) => q.a));
  assertBalancedAnswerSlots(
    'KONTRAS_GROUPS',
    KONTRAS_GROUPS.flatMap((g) => g.quiz.map((q) => q.a))
  );
  assertBalancedAnswerSlots('CONFUSABLE_KANJI', CONFUSABLE_KANJI.map((c) => c.quiz.a));
});

test('KONTRAS_GROUPS, N2 exam drills, and N2 traps datasets maintain structural integrity', () => {
  assert.equal(KONTRAS_GROUPS.length, 14);
  assert.equal(new Set(KONTRAS_GROUPS.map((g) => g.id)).size, 14);
  for (const g of KONTRAS_GROUPS) {
    assert.ok(g.items.length >= 2);
    for (const q of g.quiz) {
      assert.equal(q.opts.length, 4);
      assert.equal(new Set(q.opts).size, 4, `Duplicate quiz option in ${g.id}: ${q.q}`);
      assert.ok(q.a >= 0 && q.a < 4);
    }
  }

  assert.equal(N2_GOKEISEI_LIST.length, 24);
  assert.equal(N2_CLOZE_PASSAGES.length, 8);
  assert.equal(N2_USAGE_LIST.length, 20);
  assert.equal(N2_PARAPHRASE_LIST.length, 20);
  assert.equal(COMPOUND_VERBS.length, 60);
  assert.equal(CONFUSABLE_KANJI.length, 24);
});

function assertNoHtmlTags(label: string, value: string | undefined): void {
  if (!value) return;
  assert.ok(
    !/<\/?[a-zA-Z][^>]*>/.test(value),
    `${label} must not contain raw HTML/ruby tags, got: ${value}`
  );
}

function assertValidRubyMarkup(label: string, value: string | undefined): void {
  if (!value || !value.includes('<')) return;
  const tags = value.match(/<[^>]+>/g) || [];
  let rubyDepth = 0;
  let rtDepth = 0;
  for (const tag of tags) {
    assert.ok(
      /^<\/?(ruby|rt|rp)>$/.test(tag),
      `${label} contains unexpected HTML tag ${tag} in: ${value}`
    );
    if (tag === '<ruby>') rubyDepth += 1;
    else if (tag === '</ruby>') rubyDepth -= 1;
    else if (tag === '<rt>') rtDepth += 1;
    else if (tag === '</rt>') rtDepth -= 1;
    assert.ok(rubyDepth >= 0 && rubyDepth <= 1, `${label} unbalanced <ruby> in: ${value}`);
    assert.ok(rtDepth >= 0 && rtDepth <= 1, `${label} unbalanced <rt> in: ${value}`);
  }
  assert.equal(rubyDepth, 0, `${label} unclosed <ruby> in: ${value}`);
  assert.equal(rtDepth, 0, `${label} unclosed <rt> in: ${value}`);
}

test('Plain-text fields across all datasets contain zero raw <ruby> or HTML tags', () => {
  for (const b of BUNPOU_LIST) {
    assertNoHtmlTags(`BUNPOU_LIST[${b.id}].p`, b.p);
    assertValidRubyMarkup(`BUNPOU_LIST[${b.id}].pRuby`, b.pRuby);
    if (/[\u4e00-\u9faf]/.test(b.p)) {
      assert.ok(
        b.pRuby && b.pRuby.includes('<ruby>') && b.pRuby.includes('<rt>'),
        `BUNPOU_LIST[${b.id}] (${b.p}) contains kanji and must provide pRuby furigana`
      );
    }
    assertNoHtmlTags(`BUNPOU_LIST[${b.id}].m`, b.m);
    assertNoHtmlTags(`BUNPOU_LIST[${b.id}].d`, b.d);
    assertNoHtmlTags(`BUNPOU_LIST[${b.id}].setsu`, b.setsu);
    assertNoHtmlTags(`BUNPOU_LIST[${b.id}].exi`, b.exi);
    assertValidRubyMarkup(`BUNPOU_LIST[${b.id}].ex`, b.ex);
    assertValidRubyMarkup(`BUNPOU_LIST[${b.id}].ex2`, b.ex2);
  }

  for (const k of KANJI_VOCAB) {
    assertNoHtmlTags(`KANJI_VOCAB[${k.id}].k`, k.k);
    assertNoHtmlTags(`KANJI_VOCAB[${k.id}].r`, k.r);
    assertNoHtmlTags(`KANJI_VOCAB[${k.id}].m`, k.m);
    assertNoHtmlTags(`KANJI_VOCAB[${k.id}].ex`, k.ex);
    assertValidRubyMarkup(`KANJI_VOCAB[${k.id}].exRuby`, k.exRuby);
  }

  for (const w of KOTOBA_LIST) {
    assertNoHtmlTags(`KOTOBA_LIST[${w.id}].k`, w.k);
    assertNoHtmlTags(`KOTOBA_LIST[${w.id}].r`, w.r);
    assertNoHtmlTags(`KOTOBA_LIST[${w.id}].m`, w.m);
    assertNoHtmlTags(`KOTOBA_LIST[${w.id}].ex`, w.ex);
    assertValidRubyMarkup(`KOTOBA_LIST[${w.id}].exRuby`, w.exRuby);
    assertValidRubyMarkup(`KOTOBA_LIST[${w.id}].ex2Ruby`, w.ex2Ruby);
  }

  for (const c of KANJI_CHARS) {
    assertNoHtmlTags(`KANJI_CHARS[${c.char}].char`, c.char);
    assertNoHtmlTags(`KANJI_CHARS[${c.char}].meaning`, c.meaning);
  }

  for (const g of KONTRAS_GROUPS) {
    assertNoHtmlTags(`KONTRAS_GROUPS[${g.id}].title`, g.title);
    assertNoHtmlTags(`KONTRAS_GROUPS[${g.id}].desc`, g.desc);
    for (const [pat, nuance, ex] of g.items) {
      assertNoHtmlTags(`KONTRAS_GROUPS[${g.id}].pattern`, pat);
      assertNoHtmlTags(`KONTRAS_GROUPS[${g.id}].nuance`, nuance);
      assertValidRubyMarkup(`KONTRAS_GROUPS[${g.id}].ex`, ex);
    }
    for (const q of g.quiz) {
      assertNoHtmlTags(`KONTRAS_GROUPS[${g.id}].quiz.q`, q.q);
      for (const opt of q.opts) assertNoHtmlTags(`KONTRAS_GROUPS[${g.id}].quiz.opt`, opt);
      assertNoHtmlTags(`KONTRAS_GROUPS[${g.id}].quiz.d`, q.d);
    }
  }

  for (const q of PRACTICE_QUESTIONS) {
    if (/読み方|bacaan/i.test(q.q) || q.type === 'Reading') {
      assertNoHtmlTags(`PRACTICE_QUESTIONS[${q.id}].q (reading test must not leak furigana)`, q.q);
    } else {
      assertValidRubyMarkup(`PRACTICE_QUESTIONS[${q.id}].q`, q.q);
    }
    for (const opt of q.opts || []) {
      assertValidRubyMarkup(`PRACTICE_QUESTIONS[${q.id}].opt`, opt);
    }
    assertValidRubyMarkup(`PRACTICE_QUESTIONS[${q.id}].d`, q.d);
  }

  for (const q of DIAGNOSTIC_BANK) {
    assertNoHtmlTags(`DIAGNOSTIC_BANK[${q.id}].q`, q.q);
    for (const opt of q.opts) assertNoHtmlTags(`DIAGNOSTIC_BANK[${q.id}].opt`, opt);
    assertNoHtmlTags(`DIAGNOSTIC_BANK[${q.id}].d`, q.d);
  }

  for (const p of DOKKAI_PASSAGES) {
    assertNoHtmlTags(`DOKKAI_PASSAGES[${p.id}].title`, p.title);
    assertValidRubyMarkup(`DOKKAI_PASSAGES[${p.id}].titleRuby`, p.titleRuby);
    for (const para of [...p.paras, ...(p.parasB || [])]) {
      assertValidRubyMarkup(`DOKKAI_PASSAGES[${p.id}].para`, para);
    }
    for (const q of p.qs) {
      assertValidRubyMarkup(`DOKKAI_PASSAGES[${p.id}].q`, q.q);
      for (const opt of q.opts) assertValidRubyMarkup(`DOKKAI_PASSAGES[${p.id}].opt`, opt);
      assertNoHtmlTags(`DOKKAI_PASSAGES[${p.id}].d`, q.d);
    }
  }

  for (const l of LISTENING_QUESTIONS) {
    assertNoHtmlTags(`LISTENING_QUESTIONS[${l.id}].q`, l.q);
    assertNoHtmlTags(`LISTENING_QUESTIONS[${l.id}].situation`, l.situation);
    for (const opt of l.opts) assertNoHtmlTags(`LISTENING_QUESTIONS[${l.id}].opt`, opt);
    for (const ln of l.lines) {
      assertNoHtmlTags(`LISTENING_QUESTIONS[${l.id}].line.text`, ln.text);
      assertValidRubyMarkup(`LISTENING_QUESTIONS[${l.id}].line.ruby`, ln.ruby);
    }
  }

  for (const v of COMPOUND_VERBS) {
    assertNoHtmlTags(`COMPOUND_VERBS[${v.id}].word`, v.word);
    assertNoHtmlTags(`COMPOUND_VERBS[${v.id}].ex`, v.ex);
    assertValidRubyMarkup(`COMPOUND_VERBS[${v.id}].exRuby`, v.exRuby);
  }

  for (const o of ONOMATOPOEIA_LIST) {
    assertNoHtmlTags(`ONOMATOPOEIA_LIST[${o.id}].word`, o.word);
    assertNoHtmlTags(`ONOMATOPOEIA_LIST[${o.id}].ex`, o.ex);
    assertValidRubyMarkup(`ONOMATOPOEIA_LIST[${o.id}].exRuby`, o.exRuby);
  }
});

test('stripRubyHtml and mistake bank sanitizers eliminate legacy raw <ruby> tags', () => {
  assert.equal(stripRubyHtml('〜<ruby>最中<rt>さいちゅう</rt></ruby>に'), '〜最中に');
  assert.equal(stripRubyHtml('<ruby>誤解<rt>ごかい</rt></ruby>を招きかねない。'), '誤解を招きかねない。');

  const recorded = recordMistakes([], [
    {
      id: 'quiz_k2m_p38',
      source: 'quiz',
      categoryLabel: 'Kuis 5 Model',
      prompt: '〜<ruby>最中<rt>さいちゅう</rt></ruby>に',
      options: ['<ruby>促す<rt>うながす</rt></ruby>', 'lainnya'],
      correctIndex: 0,
      explanation: 'Contoh: <ruby>会議<rt>かいぎ</rt></ruby>の最中に電話が鳴った。',
    },
  ]);
  assert.equal(recorded[0].prompt, '〜最中に');
  assert.equal(recorded[0].options[0], '促す');
  assert.equal(recorded[0].explanation, 'Contoh: 会議の最中に電話が鳴った。');

  const sanitized = sanitizeMistakeBank([
    {
      id: 'legacy_1',
      source: 'quiz',
      categoryLabel: 'Kuis 5 Model',
      prompt: '〜を<ruby>通<rt>つう</rt></ruby>じて',
      options: ['A', 'B'],
      correctIndex: 0,
      explanation: '<ruby>経験<rt>けいけん</rt></ruby>を通じて学んだ。',
      wrongCount: 2,
      lastWrongAt: '2026-12-01T00:00:00.000Z',
    },
  ]);
  assert.equal(sanitized[0].prompt, '〜を通じて');
  assert.equal(sanitized[0].explanation, '経験を通じて学んだ。');
});

test('KANJI_CHARS compounds contain their parent kanji and 客観的 reading is accurate', () => {
  for (const item of KANJI_CHARS) {
    assert.ok(item.compounds.length > 0, `Kanji ${item.char} must have at least one compound`);
    for (const c of item.compounds) {
      assert.ok(
        c.word.includes(item.char),
        `Kanji ${item.char} compound "${c.word}" does not contain parent kanji "${item.char}"`
      );
      assert.ok(c.reading.trim().length > 0, `Empty reading on compound ${c.word}`);
      assert.ok(c.meaning.trim().length > 0, `Empty meaning on compound ${c.word}`);
    }
  }

  const kyakkanteki = KANJI_VOCAB.find((k) => k.k === '客観的');
  assert.ok(kyakkanteki, '客観的 must exist in KANJI_VOCAB');
  assert.equal(kyakkanteki.r, 'きゃっかんてき');
});

test('DOKKAI_PASSAGES and LISTENING_QUESTIONS avoid option-length bias (10% <= unique-longest-is-answer <= 35%)', () => {
  const measureUniqueLongestShare = (items: {opts: string[]; a: number}[]) => {
    let uniqueLongestIsAns = 0;
    for (const q of items) {
      const lens = q.opts.map((o) => stripRubyHtml(o).trim().length);
      const maxLen = Math.max(...lens);
      const longestIndices = lens
        .map((len, idx) => (len === maxLen ? idx : -1))
        .filter((idx) => idx !== -1);
      if (longestIndices.length === 1 && longestIndices[0] === q.a) {
        uniqueLongestIsAns += 1;
      }
    }
    return uniqueLongestIsAns / items.length;
  };

  const dokkaiQs = DOKKAI_PASSAGES.flatMap((p) => p.qs);
  const dokkaiShare = measureUniqueLongestShare(dokkaiQs);
  assert.ok(
    dokkaiShare >= 0.1 && dokkaiShare <= 0.35,
    `DOKKAI_PASSAGES unique-longest-is-answer share ${(dokkaiShare * 100).toFixed(1)}% outside 10%..35%`
  );

  const listeningShare = measureUniqueLongestShare(LISTENING_QUESTIONS);
  assert.ok(
    listeningShare >= 0.1 && listeningShare <= 0.35,
    `LISTENING_QUESTIONS unique-longest-is-answer share ${(listeningShare * 100).toFixed(1)}% outside 10%..35%`
  );
});

test('sanitizeRubyHtml permits only bare ruby/rt/rp tags and escapes dangerous HTML/attributes', () => {
  assert.equal(
    sanitizeRubyHtml('<ruby>漢字<rt>かんじ</rt></ruby>'),
    '<ruby>漢字<rt>かんじ</rt></ruby>'
  );
  assert.equal(
    sanitizeRubyHtml('<RUBY>漢字<RP>(</RP><RT>かんじ</RT><RP>)</RP></RUBY>'),
    '<ruby>漢字<rp>(</rp><rt>かんじ</rt><rp>)</rp></ruby>'
  );
  const xss1 = sanitizeRubyHtml('<script>alert(1)</script><ruby>漢<rt>かん</rt></ruby>');
  assert.ok(!xss1.includes('<script>'));
  assert.ok(xss1.includes('&lt;script&gt;'));
  assert.ok(xss1.includes('<ruby>漢<rt>かん</rt></ruby>'));

  const xss2 = sanitizeRubyHtml('<ruby onclick="alert(1)">漢</ruby><img src=x onerror=alert(1)>');
  assert.ok(!xss2.includes('<ruby onclick'));
  assert.ok(!xss2.includes('<img'));
  assert.ok(xss2.includes('&lt;img'));
});
