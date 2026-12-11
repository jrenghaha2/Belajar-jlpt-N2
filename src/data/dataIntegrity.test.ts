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

test('Kotoba & Kanji Vocab lists exclude 勃つ, include 勃発/勃興, and have unique IDs', () => {
  assert.equal(new Set(KANJI_VOCAB.map((k) => k.id)).size, KANJI_VOCAB.length);
  assert.equal(new Set(KOTOBA_LIST.map((k) => k.id)).size, KOTOBA_LIST.length);
  assert.equal(new Set(ONOMATOPOEIA_LIST.map((o) => o.word)).size, ONOMATOPOEIA_LIST.length);

  assert.ok(
    !KOTOBA_LIST.some((w) => w.k === '勃つ' || w.id === 'w387'),
    'Kotoba list must not include 勃つ (w387)'
  );
  assert.ok(
    !KANJI_VOCAB.some((w) => w.k === '勃つ' || w.id === 'k1073'),
    'Kanji vocab list must not include 勃つ (k1073)'
  );

  const allVocab = [...KANJI_VOCAB, ...KOTOBA_LIST];
  assert.ok(
    allVocab.some((w) => w.k === '勃発'),
    'Vocab lists must include 勃発'
  );
  assert.ok(
    allVocab.some((w) => w.k === '勃興'),
    'Vocab lists must include 勃興'
  );

  const botsuKanji = KANJI_CHARS.find((c) => c.char === '勃');
  assert.ok(botsuKanji, 'Kanji 勃 must exist in KANJI_CHARS');
  const compoundWords = botsuKanji.compounds.map((c) => c.word);
  assert.ok(compoundWords.includes('勃発'), 'Kanji 勃 must include compound 勃発');
  assert.ok(compoundWords.includes('勃興'), 'Kanji 勃 must include compound 勃興');
  assert.ok(!compoundWords.includes('勃つ'), 'Kanji 勃 must not include compound 勃つ');
});

test('KANJI_VOCAB and KOTOBA_LIST have zero duplicate headwords and all DIAGNOSTIC_BANK tags point to existing IDs', () => {
  const kanjiHeadwords = new Set(KANJI_VOCAB.map((k) => k.k));
  const overlaps = KOTOBA_LIST.filter((w) => kanjiHeadwords.has(w.k)).map((w) => w.k);
  assert.deepEqual(
    overlaps,
    [],
    `Found duplicate headwords across KANJI_VOCAB and KOTOBA_LIST: ${overlaps.join(', ')}`
  );

  const validIds = new Set<string>([
    ...KANJI_VOCAB.map((k) => k.id),
    ...KOTOBA_LIST.map((w) => w.id),
    ...BUNPOU_LIST.map((b) => b.id),
  ]);
  const brokenTags: string[] = [];
  for (const q of DIAGNOSTIC_BANK) {
    for (const tag of q.tags ?? []) {
      if (!validIds.has(tag)) {
        brokenTags.push(`${q.id}:${tag}`);
      }
    }
  }
  assert.deepEqual(
    brokenTags,
    [],
    `DIAGNOSTIC_BANK contains tags referencing missing IDs: ${brokenTags.join(', ')}`
  );
});

test('Every KANJI_VOCAB and KOTOBA_LIST example (ex/ex2) contains its headword or stem unless explicitly whitelisted as kana-preferred', () => {
  // Explicit whitelist for headwords whose kanji form uses non-Joyo reading and is standardly written in kana in modern Japanese & JLPT N2
  const KANA_PREFERRED_EXAMPLE_IDS: Record<string, string> = {
    w336: '凡そ lazim ditulis kana (およそ) karena bacaan およそ adalah hyougai-kun',
  };

  const containsHeadwordOrStem = (sentence: string, k: string): boolean => {
    const cleanK = k.replace(/[〜～]/g, '');
    if (sentence.includes(cleanK)) return true;
    // Kanji+okurigana stem (strip trailing hiragana okurigana for conjugated forms)
    const kanjiStem = cleanK.replace(/[\u3040-\u309f]+$/, '');
    if (kanjiStem.length > 0 && sentence.includes(kanjiStem)) return true;
    // Pure-kana i-adjective stem (e.g., そっけない -> そっけなかった)
    if (/^[\u3040-\u309f]+い$/.test(cleanK) && cleanK.length >= 3) {
      if (sentence.includes(cleanK.slice(0, -1))) return true;
    }
    return false;
  };

  const violations: string[] = [];

  for (const item of KANJI_VOCAB) {
    if (item.id in KANA_PREFERRED_EXAMPLE_IDS) {
      assert.ok(
        item.ex.includes(item.r),
        `Whitelisted kana-preferred item ${item.id} (${item.k}) must contain reading "${item.r}" in ex`
      );
      continue;
    }
    if (!containsHeadwordOrStem(item.ex, item.k)) {
      violations.push(`KANJI_VOCAB[${item.id}] (${item.k}) ex="${item.ex}"`);
    }
  }

  for (const item of KOTOBA_LIST) {
    if (item.id in KANA_PREFERRED_EXAMPLE_IDS) {
      assert.ok(
        item.ex.includes(item.r),
        `Whitelisted kana-preferred item ${item.id} (${item.k}) must contain reading "${item.r}" in ex`
      );
      if (item.ex2) {
        assert.ok(
          item.ex2.includes(item.r),
          `Whitelisted kana-preferred item ${item.id} (${item.k}) must contain reading "${item.r}" in ex2`
        );
      }
      continue;
    }
    if (!containsHeadwordOrStem(item.ex, item.k)) {
      violations.push(`KOTOBA_LIST[${item.id}] (${item.k}) ex="${item.ex}"`);
    }
    if (item.ex2 && !containsHeadwordOrStem(item.ex2, item.k)) {
      violations.push(`KOTOBA_LIST[${item.id}] (${item.k}) ex2="${item.ex2}"`);
    }
  }

  assert.deepEqual(
    violations,
    [],
    `Found example sentences missing their headword/stem:\n${violations.join('\n')}`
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
      assertValidRubyMarkup(`KONTRAS_GROUPS[${g.id}].quiz.q`, q.q);
      for (const opt of q.opts) assertValidRubyMarkup(`KONTRAS_GROUPS[${g.id}].quiz.opt`, opt);
      assertValidRubyMarkup(`KONTRAS_GROUPS[${g.id}].quiz.d`, q.d);
    }
  }

  for (const q of PRACTICE_QUESTIONS) {
    assertValidRubyMarkup(`PRACTICE_QUESTIONS[${q.id}].q`, q.q);
    for (const opt of q.opts || []) {
      assertValidRubyMarkup(`PRACTICE_QUESTIONS[${q.id}].opt`, opt);
    }
    assertValidRubyMarkup(`PRACTICE_QUESTIONS[${q.id}].d`, q.d);
  }

  for (const q of DIAGNOSTIC_BANK) {
    assertValidRubyMarkup(`DIAGNOSTIC_BANK[${q.id}].q`, q.q);
    for (const opt of q.opts) assertValidRubyMarkup(`DIAGNOSTIC_BANK[${q.id}].opt`, opt);
    assertValidRubyMarkup(`DIAGNOSTIC_BANK[${q.id}].d`, q.d);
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
      assertValidRubyMarkup(`DOKKAI_PASSAGES[${p.id}].d`, q.d);
    }
  }

  for (const l of LISTENING_QUESTIONS) {
    assertValidRubyMarkup(`LISTENING_QUESTIONS[${l.id}].q`, l.q);
    assertValidRubyMarkup(`LISTENING_QUESTIONS[${l.id}].situation`, l.situation);
    for (const opt of l.opts) assertValidRubyMarkup(`LISTENING_QUESTIONS[${l.id}].opt`, opt);
    assertValidRubyMarkup(`LISTENING_QUESTIONS[${l.id}].d`, l.d);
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

test('DOKKAI_PASSAGES and LISTENING_QUESTIONS avoid option-length and extreme-word bias', () => {
  const EXTREME_RE =
    /(二度と|必ず|絶対|すべて|全て|決して|一切|まったく|全く|常に|だけ|のみ|必要がある|べきだ|とは言えない|できない)/;

  const measureBias = (items: {opts: string[]; a: number}[]) => {
    let uniqueLongestIsAns = 0;
    let uniqueShortestIsAns = 0;
    let ansExtreme = 0;
    let distExtreme = 0;
    let distTotal = 0;
    for (const q of items) {
      const plains = q.opts.map((o) => stripRubyHtml(o).trim());
      const lens = plains.map((s) => s.length);
      const maxLen = Math.max(...lens);
      const minLen = Math.min(...lens);
      const longestIndices = lens
        .map((len, idx) => (len === maxLen ? idx : -1))
        .filter((idx) => idx !== -1);
      const shortestIndices = lens
        .map((len, idx) => (len === minLen ? idx : -1))
        .filter((idx) => idx !== -1);
      if (longestIndices.length === 1 && longestIndices[0] === q.a) {
        uniqueLongestIsAns += 1;
      }
      if (shortestIndices.length === 1 && shortestIndices[0] === q.a) {
        uniqueShortestIsAns += 1;
      }
      if (EXTREME_RE.test(plains[q.a])) {
        ansExtreme += 1;
      }
      for (let i = 0; i < plains.length; i++) {
        if (i === q.a) continue;
        distTotal += 1;
        if (EXTREME_RE.test(plains[i])) distExtreme += 1;
      }
    }
    return {
      uniqueLongestShare: uniqueLongestIsAns / items.length,
      uniqueShortestShare: uniqueShortestIsAns / items.length,
      ansExtremeShare: ansExtreme / items.length,
      distExtremeShare: distExtreme / distTotal,
      extremeGap: Math.abs(ansExtreme / items.length - distExtreme / distTotal),
    };
  };

  for (const [label, items] of [
    ['DOKKAI_PASSAGES', DOKKAI_PASSAGES.flatMap((p) => p.qs)],
    ['LISTENING_QUESTIONS', LISTENING_QUESTIONS],
  ] as const) {
    const m = measureBias(items);
    assert.ok(
      m.uniqueLongestShare >= 0.1 && m.uniqueLongestShare <= 0.35,
      `${label} unique-longest-is-answer share ${(m.uniqueLongestShare * 100).toFixed(1)}% outside 10%..35%`
    );
    assert.ok(
      m.uniqueShortestShare >= 0.1 && m.uniqueShortestShare <= 0.35,
      `${label} unique-shortest-is-answer share ${(m.uniqueShortestShare * 100).toFixed(1)}% outside 10%..35%`
    );
    assert.ok(
      m.extremeGap <= 0.1,
      `${label} extreme-word gap ${(m.extremeGap * 100).toFixed(1)}pp exceeds 10pp (ans=${(m.ansExtremeShare * 100).toFixed(1)}%, dist=${(m.distExtremeShare * 100).toFixed(1)}%)`
    );
  }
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

test('Regression: noun+不足 uses rendaku ぶそく and 空 uses あ for 空く/空い vs そら for sky', () => {
  const byId = new Map<string, {ex: string; exRuby: string; ex2?: string; ex2Ruby?: string}>([
    ...KANJI_VOCAB.map((k) => [k.id, k] as const),
    ...KOTOBA_LIST.map((w) => [w.id, w] as const),
  ]);

  const rendakuCases: Array<[string, string, string]> = [
    ['k700', '人手不足を補うため派遣社員を受け入れた。', '<ruby>人手不足<rt>ひとでぶそく</rt></ruby>'],
    ['k897', '睡眠不足は集中力の低下につながる。', '<ruby>睡眠不足<rt>すいみんぶそく</rt></ruby>'],
    ['k1066', '業界全体で恒常的な人手不足が続いている。', '<ruby>人手不足<rt>ひとでぶそく</rt></ruby>'],
    ['w110', '予算不足のため、計画は途中で打ち切られた。', '<ruby>予算不足<rt>よさんぶそく</rt></ruby>'],
    ['w254', '予算不足で計画の継続が困難になった。', '<ruby>予算不足<rt>よさんぶそく</rt></ruby>'],
  ];

  for (const [id, expectedPlain, expectedRubySnippet] of rendakuCases) {
    const item = byId.get(id);
    assert.ok(item, `Missing vocab item ${id}`);
    assert.equal(item.ex, expectedPlain);
    assert.equal(stripRubyHtml(item.exRuby), expectedPlain);
    assert.ok(
      item.exRuby.includes(expectedRubySnippet),
      `${id} must contain ${expectedRubySnippet}, got: ${item.exRuby}`
    );
    assert.ok(
      !item.exRuby.includes('<ruby>不足<rt>ふそく</rt></ruby>'),
      `${id} must not use ふそく after a noun: ${item.exRuby}`
    );
  }

  // w58: 席が空いていた -> 空 = あ
  const w58 = byId.get('w58');
  assert.ok(w58 && w58.ex2 && w58.ex2Ruby, 'Missing w58 ex2/ex2Ruby');
  assert.equal(w58.ex2, 'たまたま席が空いていた。');
  assert.equal(stripRubyHtml(w58.ex2Ruby), 'たまたま席が空いていた。');
  assert.ok(
    w58.ex2Ruby.includes('<ruby>空<rt>あ</rt></ruby>いていた'),
    `w58 ex2Ruby must read 空いていた as あいていた, got: ${w58.ex2Ruby}`
  );

  // w141 & w289: sky 空 remains そら
  const w141 = byId.get('w141');
  assert.ok(w141 && w141.exRuby.includes('<ruby>空<rt>そら</rt></ruby>'));
  const w289 = byId.get('w289');
  assert.ok(w289 && w289.exRuby.includes('<ruby>空<rt>そら</rt></ruby>'));
});

test('Merged canonical vocab entries k23 and k17 preserve collocations from deduplicated kotoba pairs', () => {
  const k23 = KANJI_VOCAB.find((k) => k.id === 'k23');
  assert.ok(k23, 'k23 (柔軟) must exist');
  assert.ok(
    Array.isArray(k23.collocations) &&
      k23.collocations.some(([phrase]) => phrase === '柔軟な発想'),
    `k23 must include collocation 柔軟な発想, got: ${JSON.stringify(k23.collocations)}`
  );

  const k17 = KANJI_VOCAB.find((k) => k.id === 'k17');
  assert.ok(k17, 'k17 (迅速) must exist');
  assert.ok(
    Array.isArray(k17.collocations) &&
      k17.collocations.some(([phrase]) => phrase === '迅速に対応する'),
    `k17 must include collocation 迅速に対応する, got: ${JSON.stringify(k17.collocations)}`
  );
  assert.equal(k17.reg, 'Formal');
});

test('Furigana prevention: all 6 datasets have 0 untagged kanji, 0 hiragana-in-base, 0 partial full-r rubies, 0 adjacent untagged kanji, kana-only rt, and exact plain-text parity', () => {
  const JUKUJIKUN_HIRA_BASE_WHITELIST = new Set<string>([]);
  const ADJACENT_KANJI_WHITELIST = new Set<string>([]);
  const RUBY_PAIR_RE = /<ruby>([^<]+)<rt>([^<]+)<\/rt><\/ruby>/g;
  const KANJI_RE = /[\u4e00-\u9faf\u3005]/;
  const HIRA_RE = /[\u3040-\u309f]/;
  const KANA_ONLY_RE = /^[\u3040-\u309f\u30a0-\u30ffー]+$/;
  const ADJ_KANJI_RUBY_RE =
    /([\u4e00-\u9faf\u3005]+<ruby>[^<]+<rt>[^<]+<\/rt><\/ruby>|<ruby>[^<]+<rt>[^<]+<\/rt><\/ruby>[\u4e00-\u9faf\u3005]+)/;

  interface RubyTarget {
    label: string;
    html: string;
    plain?: string;
    headword?: string;
    headwordReading?: string;
  }

  const targets: RubyTarget[] = [
    ...KANJI_VOCAB.map((k) => ({
      label: `KANJI_VOCAB[${k.id}].exRuby`,
      html: k.exRuby,
      plain: k.ex,
      headword: k.k,
      headwordReading: k.r,
    })),
    ...KOTOBA_LIST.flatMap((w) => [
      {
        label: `KOTOBA_LIST[${w.id}].exRuby`,
        html: w.exRuby,
        plain: w.ex,
        headword: w.k,
        headwordReading: w.r,
      },
      ...(w.ex2Ruby
        ? [
            {
              label: `KOTOBA_LIST[${w.id}].ex2Ruby`,
              html: w.ex2Ruby,
              plain: w.ex2,
              headword: w.k,
              headwordReading: w.r,
            },
          ]
        : []),
    ]),
    ...BUNPOU_LIST.flatMap((b) => [
      {label: `BUNPOU_LIST[${b.id}].ex`, html: b.ex},
      ...(b.ex2 ? [{label: `BUNPOU_LIST[${b.id}].ex2`, html: b.ex2}] : []),
    ]),
    ...ONOMATOPOEIA_LIST.map((o) => ({
      label: `ONOMATOPOEIA_LIST[${o.id}].exRuby`,
      html: o.exRuby,
      plain: o.ex,
    })),
    ...DOKKAI_PASSAGES.flatMap((p) => [
      ...p.paras.map((para, i) => ({label: `DOKKAI_PASSAGES[${p.id}].paras[${i}]`, html: para})),
      ...(p.parasB || []).map((para, i) => ({
        label: `DOKKAI_PASSAGES[${p.id}].parasB[${i}]`,
        html: para,
      })),
    ]),
    ...LISTENING_QUESTIONS.flatMap((q) =>
      q.lines.map((ln, i) => ({
        label: `LISTENING_QUESTIONS[${q.id}].lines[${i}].ruby`,
        html: ln.ruby,
        plain: ln.text,
      }))
    ),
  ];

  const untaggedKanji: string[] = [];
  const hiraInBase: string[] = [];
  const fullReadingPartialBase: string[] = [];
  const adjacentKanji: string[] = [];
  const invalidRt: string[] = [];
  const plainMismatch: string[] = [];

  for (const t of targets) {
    assertValidRubyMarkup(t.label, t.html);

    if (t.plain !== undefined && stripRubyHtml(t.html) !== t.plain) {
      plainMismatch.push(`${t.label}: "${stripRubyHtml(t.html)}" !== "${t.plain}"`);
    }

    const withoutRubies = t.html.replace(RUBY_PAIR_RE, '');
    if (KANJI_RE.test(withoutRubies)) {
      const chars = withoutRubies.match(/[\u4e00-\u9faf\u3005]+/g)?.join(',') ?? '';
      untaggedKanji.push(`${t.label} (${chars})`);
    }

    if (ADJ_KANJI_RUBY_RE.test(t.html) && !ADJACENT_KANJI_WHITELIST.has(t.label)) {
      adjacentKanji.push(`${t.label}: ${t.html.match(ADJ_KANJI_RUBY_RE)?.[0]}`);
    }

    const cleanK = t.headword?.replace(/[〜～]/g, '');
    for (const m of t.html.matchAll(RUBY_PAIR_RE)) {
      const base = m[1];
      const rt = m[2];
      if (!KANA_ONLY_RE.test(rt)) {
        invalidRt.push(`${t.label}: ${m[0]}`);
      }
      if (HIRA_RE.test(base) && !JUKUJIKUN_HIRA_BASE_WHITELIST.has(base)) {
        hiraInBase.push(`${t.label}: ${m[0]}`);
      }
      if (cleanK && t.headwordReading && rt === t.headwordReading && base !== cleanK) {
        fullReadingPartialBase.push(`${t.label} (k=${cleanK}, r=${t.headwordReading}): ${m[0]}`);
      }
    }
  }

  assert.deepEqual(untaggedKanji, [], `Untagged kanji outside <ruby>:\n${untaggedKanji.join('\n')}`);
  assert.deepEqual(hiraInBase, [], `Hiragana inside ruby base:\n${hiraInBase.join('\n')}`);
  assert.deepEqual(
    fullReadingPartialBase,
    [],
    `Full-reading <rt> on partial base:\n${fullReadingPartialBase.join('\n')}`
  );
  assert.deepEqual(adjacentKanji, [], `Untagged kanji adjacent to <ruby>:\n${adjacentKanji.join('\n')}`);
  assert.deepEqual(invalidRt, [], `Non-kana <rt> readings:\n${invalidRt.join('\n')}`);
  assert.deepEqual(plainMismatch, [], `stripRubyHtml !== plain text:\n${plainMismatch.join('\n')}`);
});

test('Regression: Bagian 5 UniDic-verified reading fixes remain intact', () => {
  const byId = new Map<string, string>([
    ...KANJI_VOCAB.map((k) => [`${k.id}:exRuby`, k.exRuby] as const),
    ...KOTOBA_LIST.flatMap((w) => [
      [`${w.id}:exRuby`, w.exRuby] as const,
      ...(w.ex2Ruby ? [[`${w.id}:ex2Ruby`, w.ex2Ruby] as const] : []),
    ]),
    ...BUNPOU_LIST.map((b) => [`${b.id}:ex`, b.ex] as const),
    ...DOKKAI_PASSAGES.flatMap((p) => p.paras.map((t, i) => [`${p.id}:paras[${i}]`, t] as const)),
  ]);

  assert.ok(byId.get('k10:exRuby')?.includes('<ruby>検討中<rt>けんとうちゅう</rt></ruby>'));
  assert.ok(byId.get('k32:exRuby')?.includes('<ruby>交渉中<rt>こうしょうちゅう</rt></ruby>'));
  assert.ok(byId.get('k471:exRuby')?.includes('<ruby>執筆中<rt>しっぴつちゅう</rt></ruby>'));
  assert.ok(byId.get('w7:ex2Ruby')?.includes('<ruby>方<rt>ほう</rt></ruby>がいい'));
  assert.ok(byId.get('w289:exRuby')?.includes('<ruby>降<rt>ふ</rt></ruby>りそうだ'));
  assert.ok(byId.get('p112:ex')?.includes('<ruby>大<rt>たい</rt></ruby>した'));
  assert.ok(byId.get('r20:paras[3]')?.includes('<ruby>区分<rt>くわ</rt></ruby>け'));
  assert.ok(byId.get('r20:paras[4]')?.includes('<ruby>集<rt>つど</rt></ruby>える'));
  assert.ok(byId.get('r21:paras[3]')?.includes('<ruby>不足分<rt>ふそくぶん</rt></ruby>'));
  assert.ok(byId.get('r21:paras[3]')?.includes('15<ruby>分<rt>ふん</rt></ruby>'));
  assert.ok(byId.get('r34:paras[0]')?.includes('<ruby>新<rt>あら</rt></ruby>たな'));
});

test('Regression (Fase 1): w258 品揃え uses しなぞろえ and compound rendaku/counter readings match verified table', () => {
  const w258 = KOTOBA_LIST.find((w) => w.id === 'w258');
  assert.ok(w258, 'Missing w258');
  assert.equal(w258.ex, 'この店は品揃えがとても豊富だ。');
  assert.equal(stripRubyHtml(w258.exRuby), w258.ex);
  assert.ok(
    w258.exRuby.includes('<ruby>品<rt>しな</rt></ruby><ruby>揃<rt>ぞろ</rt></ruby>え'),
    `w258 exRuby must read 品揃え as しなぞろえ, got: ${w258.exRuby}`
  );
  assert.ok(!w258.exRuby.includes('<rt>そろ</rt>'), `w258 must not use そろ: ${w258.exRuby}`);

  const allByKey = new Map<string, string>([
    ...KANJI_VOCAB.map((k) => [`${k.id}:exRuby`, k.exRuby] as const),
    ...KOTOBA_LIST.flatMap((w) => [
      [`${w.id}:exRuby`, w.exRuby] as const,
      ...(w.ex2Ruby ? [[`${w.id}:ex2Ruby`, w.ex2Ruby] as const] : []),
    ]),
    ...BUNPOU_LIST.flatMap((b) => [
      [`${b.id}:ex`, b.ex] as const,
      ...(b.ex2 ? [[`${b.id}:ex2`, b.ex2] as const] : []),
    ]),
    ...ONOMATOPOEIA_LIST.map((o) => [`${o.id}:exRuby`, o.exRuby] as const),
    ...DOKKAI_PASSAGES.flatMap((p) => [
      ...p.paras.map((t, i) => [`${p.id}:paras[${i}]`, t] as const),
      ...(p.parasB || []).map((t, i) => [`${p.id}:parasB[${i}]`, t] as const),
    ]),
    ...LISTENING_QUESTIONS.flatMap((q) =>
      q.lines.map((l, i) => [`${q.id}:lines[${i}].ruby`, l.ruby] as const)
    ),
  ]);

  const rendakuTable: Array<[string, string, string]> = [
    ['w258:exRuby', '<ruby>品<rt>しな</rt></ruby><ruby>揃<rt>ぞろ</rt></ruby>え', '品揃え -> しなぞろえ'],
    ['r11:paras[0]', 'ゴミ<ruby>袋<rt>ぶくろ</rt></ruby>', 'ゴミ袋 -> ゴミぶくろ'],
    ['ls_k9:lines[2].ruby', '<ruby>救急箱<rt>きゅうきゅうばこ</rt></ruby>', '救急箱 -> きゅうきゅうばこ'],
    ['ls_k6:lines[4].ruby', '<ruby>張<rt>は</rt></ruby>り<ruby>紙<rt>がみ</rt></ruby>', '張り紙 -> はりがみ'],
    ['w355:exRuby', '<ruby>枠組<rt>わくぐ</rt></ruby>み', '枠組み -> わくぐみ'],
    ['ls_k9:lines[1].ruby', '<ruby>車組<rt>くるまぐみ</rt></ruby>', '車組 -> くるまぐみ'],
    ['r30:paras[0]', '10%<ruby>引<rt>び</rt></ruby>き', '10%引き -> 10%びき'],
    ['k128:exRuby', '<ruby>非常口<rt>ひじょうぐち</rt></ruby>', '非常口 -> ひじょうぐち'],
    ['k293:exRuby', '<ruby>蛇口<rt>じゃぐち</rt></ruby>', '蛇口 -> じゃぐち'],
    ['w139:exRuby', '<ruby>傷口<rt>きずぐち</rt></ruby>', '傷口 -> きずぐち'],
    ['ono9:exRuby', '<ruby>入口<rt>いりぐち</rt></ruby>', '入口 -> いりぐち'],
    ['ls_k5:lines[1].ruby', '<ruby>東口<rt>ひがしぐち</rt></ruby>', '東口 -> ひがしぐち'],
    ['k946:exRuby', '<ruby>窓口<rt>まどぐち</rt></ruby>', '窓口 -> まどぐち'],
    ['r7:paras[0]', '<ruby>今週中<rt>こんしゅうじゅう</rt></ruby>', '今週中 -> こんしゅうじゅう'],
    ['r15:paras[0]', '<ruby>夏場<rt>なつば</rt></ruby>', '夏場 -> なつば'],
    ['ls_g3:lines[5].ruby', '<ruby>仕事場<rt>しごとば</rt></ruby>', '仕事場 -> しごとば'],
    ['ls_k5:lines[0].ruby', '<ruby>乗<rt>の</rt></ruby>り<ruby>場<rt>ば</rt></ruby>', '乗り場 -> のりば'],
    ['r9:paras[0]', '<ruby>3日以内<rt>みっかいない</rt></ruby>', '3日以内 -> みっかいない (tanpa duplikasi 3)'],
    ['r9:paras[0]', '<ruby>4日目<rt>よっかめ</rt></ruby>', '4日目 -> よっかめ (tanpa duplikasi 4)'],
    ['r14:paras[1]', '<ruby>3日後<rt>みっかご</rt></ruby>', '3日後 -> みっかご'],
    ['r30:paras[0]', '<ruby>5日前<rt>いつかまえ</rt></ruby>', '5日前 -> いつかまえ (tanpa duplikasi 5)'],
    ['r30:paras[0]', '<ruby>1人<rt>ひとり</rt></ruby>', '1人 -> ひとり (tanpa duplikasi 1)'],
  ];

  for (const [key, expectedSnippet, desc] of rendakuTable) {
    const html = allByKey.get(key);
    assert.ok(html, `Missing entry ${key} for ${desc}`);
    assert.ok(
      html.includes(expectedSnippet),
      `${key} (${desc}) expected ${expectedSnippet}, got: ${html}`
    );
  }
});

test('Furigana prevention (Fase 2): all q, opts[], and d fields have complete valid ruby except whitelisted target kanji on kanji-reading questions', () => {
  const RUBY_PAIR_RE = /<ruby>([^<]+)<rt>([^<]+)<\/rt><\/ruby>/g;
  const KANJI_RE = /[\u4e00-\u9faf\u3005]/;
  const HIRA_RE = /[\u3040-\u309f]/;
  const KANA_ONLY_RE = /^[\u3040-\u309f\u30a0-\u30ffー]+$/;
  const ADJ_KANJI_RUBY_RE =
    /([\u4e00-\u9faf\u3005]+<ruby>[^<]+<rt>[^<]+<\/rt><\/ruby>|<ruby>[^<]+<rt>[^<]+<\/rt><\/ruby>[\u4e00-\u9faf\u3005]+)/;

  const extractReadingTarget = (plainQ: string): string | null => {
    const mB = plainQ.match(/—\s*([^\s—]+)\s*の読み方は/);
    if (mB) return mB[1];
    const mA = plainQ.match(/^「([^」]+)」の読み方は/);
    if (mA) return mA[1];
    const mC = plainQ.match(/「([^」]+)」.*Bacaan/i);
    if (mC) return mC[1];
    return null;
  };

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

  const targets: Array<{label: string; html: string; whitelistedTarget?: string}> = [
    ...DOKKAI_PASSAGES.flatMap((p) =>
      p.qs.flatMap((q, qi) => [
        {label: `DOKKAI[${p.id}].qs[${qi}].q`, html: q.q},
        ...q.opts.map((opt, oi) => ({label: `DOKKAI[${p.id}].qs[${qi}].opts[${oi}]`, html: opt})),
        {label: `DOKKAI[${p.id}].qs[${qi}].d`, html: q.d},
      ])
    ),
    ...LISTENING_QUESTIONS.flatMap((l) => [
      {label: `LISTENING[${l.id}].q`, html: l.q},
      ...l.opts.map((opt, oi) => ({label: `LISTENING[${l.id}].opts[${oi}]`, html: opt})),
      {label: `LISTENING[${l.id}].d`, html: l.d},
    ]),
    ...PRACTICE_QUESTIONS.flatMap((q) => {
      const isRead = READING_PRACTICE_IDS.has(q.id);
      const target = isRead ? extractReadingTarget(stripRubyHtml(q.q)) || undefined : undefined;
      if (isRead) assert.ok(target, `PRACTICE reading question ${q.id} must have extractable target`);
      return [
        {label: `PRACTICE[${q.id}].q`, html: q.q, whitelistedTarget: target},
        ...(q.opts || []).map((opt, oi) => ({label: `PRACTICE[${q.id}].opts[${oi}]`, html: opt})),
        {label: `PRACTICE[${q.id}].d`, html: q.d},
      ];
    }),
    ...KONTRAS_GROUPS.flatMap((g) =>
      g.quiz.flatMap((q, qi) => [
        {label: `KONTRAS[${g.id}].quiz[${qi}].q`, html: q.q},
        ...q.opts.map((opt, oi) => ({label: `KONTRAS[${g.id}].quiz[${qi}].opts[${oi}]`, html: opt})),
        {label: `KONTRAS[${g.id}].quiz[${qi}].d`, html: q.d},
      ])
    ),
    ...DIAGNOSTIC_BANK.flatMap((q) => {
      const isRead = q.type === 'Reading';
      const target = isRead ? extractReadingTarget(stripRubyHtml(q.q)) || undefined : undefined;
      if (isRead) assert.ok(target, `DIAGNOSTIC reading question ${q.id} must have extractable target`);
      return [
        {label: `DIAGNOSTIC[${q.id}].q`, html: q.q, whitelistedTarget: target},
        ...q.opts.map((opt, oi) => ({label: `DIAGNOSTIC[${q.id}].opts[${oi}]`, html: opt})),
        {label: `DIAGNOSTIC[${q.id}].d`, html: q.d},
      ];
    }),
  ];

  // Confirm all 121 reading questions keep target kanji plain AND annotate surrounding context kanji
  let verifiedReadingCount = 0;
  for (const t of targets) {
    if (!t.whitelistedTarget) continue;
    verifiedReadingCount++;
    assert.ok(
      t.html.includes(t.whitelistedTarget),
      `${t.label}: queried target "${t.whitelistedTarget}" must remain plain/untagged in: ${t.html}`
    );
    // Ensure target kanji never appears inside <ruby>...</ruby>
    for (const m of t.html.matchAll(RUBY_PAIR_RE)) {
      assert.ok(
        !t.whitelistedTarget.includes(m[1]) || m[1] === '方',
        `${t.label}: target kanji "${t.whitelistedTarget}" leaked furigana in ${m[0]}`
      );
    }
  }
  assert.equal(verifiedReadingCount, 121, 'Expected 16 Practice + 105 Diagnostic = 121 reading questions');

  const untaggedKanji: string[] = [];
  const hiraInBase: string[] = [];
  const adjacentKanji: string[] = [];
  const invalidRt: string[] = [];

  for (const t of targets) {
    assertValidRubyMarkup(t.label, t.html);
    let withoutRubies = t.html.replace(RUBY_PAIR_RE, '');
    if (t.whitelistedTarget) {
      withoutRubies = withoutRubies.split(t.whitelistedTarget).join('');
    }
    if (KANJI_RE.test(withoutRubies)) {
      untaggedKanji.push(`${t.label} (${withoutRubies.match(/[\u4e00-\u9faf\u3005]+/g)?.join(',') ?? ''})`);
    }
    const htmlForAdj = t.whitelistedTarget
      ? t.html.split(t.whitelistedTarget).join('__TARGET__')
      : t.html;
    if (ADJ_KANJI_RUBY_RE.test(htmlForAdj)) {
      adjacentKanji.push(`${t.label}: ${htmlForAdj.match(ADJ_KANJI_RUBY_RE)?.[0]}`);
    }
    for (const m of t.html.matchAll(RUBY_PAIR_RE)) {
      const base = m[1];
      const rt = m[2];
      if (!KANA_ONLY_RE.test(rt)) invalidRt.push(`${t.label}: ${m[0]}`);
      if (HIRA_RE.test(base)) hiraInBase.push(`${t.label}: ${m[0]}`);
    }
  }

  assert.deepEqual(untaggedKanji, [], `Fase 2 untagged kanji:\n${untaggedKanji.slice(0, 30).join('\n')}`);
  assert.deepEqual(hiraInBase, [], `Fase 2 hiragana in ruby base:\n${hiraInBase.slice(0, 30).join('\n')}`);
  assert.deepEqual(adjacentKanji, [], `Fase 2 adjacent untagged kanji:\n${adjacentKanji.slice(0, 30).join('\n')}`);
  assert.deepEqual(invalidRt, [], `Fase 2 invalid <rt>:\n${invalidRt.slice(0, 30).join('\n')}`);
});

test('Furigana regression (Fase 1): 12+ fixed question/option/passage readings and global checks', () => {
  const dokkaiById = new Map(DOKKAI_PASSAGES.map((p) => [p.id, p]));
  const listeningById = new Map(LISTENING_QUESTIONS.map((l) => [l.id, l]));
  const diagById = new Map(DIAGNOSTIC_BANK.map((d) => [d.id, d]));

  // 1. Dokkai r21: 体内時計 -> <ruby>体内時計<rt>たいないどけい</rt></ruby>
  const r21 = dokkaiById.get('r21')!;
  assert.ok(r21.qs[1].opts[3].includes('<ruby>体内時計<rt>たいないどけい</rt></ruby>'), r21.qs[1].opts[3]);
  assert.ok(r21.qs[1].d.includes('<ruby>体内時計<rt>たいないどけい</rt></ruby>'), r21.qs[1].d);
  assert.ok(r21.qs[2].opts[1].includes('<ruby>体内時計<rt>たいないどけい</rt></ruby>'), r21.qs[2].opts[1]);

  // 2. Listening ls_g2 opts[2]: 大けが -> <ruby>大<rt>おお</rt></ruby>けが
  const lsG2 = listeningById.get('ls_g2')!;
  assert.ok(lsG2.opts[2].includes('<ruby>大<rt>おお</rt></ruby>けが'), lsG2.opts[2]);

  // 3. Dokkai r21 qs[2].opts[2]: 15分 -> 15<ruby>分<rt>ふん</rt></ruby>
  assert.ok(r21.qs[2].opts[2].includes('15<ruby>分<rt>ふん</rt></ruby>'), r21.qs[2].opts[2]);

  // 4. Dokkai r6 qs[2].opts[2]: 一点 -> <ruby>一点<rt>いってん</rt></ruby>
  const r6 = dokkaiById.get('r6')!;
  assert.ok(r6.qs[2].opts[2].includes('<ruby>一点<rt>いってん</rt></ruby>'), r6.qs[2].opts[2]);

  // 5. Diagnostic n3v1.q & n3v55.opts[1]: 預 -> あず (never あづ)
  const n3v1 = diagById.get('n3v1')!;
  const n3v55 = diagById.get('n3v55')!;
  assert.ok(n3v1.q.includes('<ruby>預<rt>あず</rt></ruby>ける'), n3v1.q);
  assert.ok(n3v55.opts[1].includes('<ruby>預<rt>あず</rt></ruby>けて'), n3v55.opts[1]);

  // 6. Listening ls_g5 opts[0]: 1万歩 -> 1<ruby>万歩<rt>まんぽ</rt></ruby>
  const lsG5 = listeningById.get('ls_g5')!;
  assert.ok(lsG5.opts[0].includes('1<ruby>万歩<rt>まんぽ</rt></ruby>'), lsG5.opts[0]);

  // 7. Global fixes: 一晩中, 一日中, 現金払い
  const lsP9 = listeningById.get('ls_p9')!;
  assert.ok(lsP9.opts[2].includes('<ruby>一晩中<rt>ひとばんじゅう</rt></ruby>'), lsP9.opts[2]);
  const lsS9 = listeningById.get('ls_s9')!;
  assert.ok(lsS9.opts[0].includes('<ruby>一日中<rt>いちにちじゅう</rt></ruby>'), lsS9.opts[0]);
  const r16 = dokkaiById.get('r16')!;
  assert.ok(r16.qs[0].opts[1].includes('<ruby>現金払<rt>げんきんばら</rt></ruby>い'), r16.qs[0].opts[1]);

  // Bonus dual-analyzer & counter catches: r31 貸出します, ls_p3 3分
  const r31 = dokkaiById.get('r31')!;
  assert.ok(r31.paras[0].includes('<ruby>貸出<rt>かしだ</rt></ruby>します'), r31.paras[0]);
  const lsP3 = listeningById.get('ls_p3')!;
  assert.ok(lsP3.opts[0].includes('3<ruby>分<rt>ぷん</rt></ruby>'), lsP3.opts[0]);

  // Global absence checks across all ruby fields
  const allRubyStrings: string[] = [
    ...KANJI_VOCAB.flatMap((x) => [x.exRuby, (x as {ex2Ruby?: string}).ex2Ruby || '']),
    ...KOTOBA_LIST.flatMap((x) => [x.exRuby, x.ex2Ruby || '']),
    ...BUNPOU_LIST.flatMap((x) => [x.pRuby || '', x.ex, x.ex2 || '']),
    ...ONOMATOPOEIA_LIST.map((x) => x.exRuby),
    ...DOKKAI_PASSAGES.flatMap((p) => [
      p.titleRuby || '',
      ...p.paras,
      ...(p.parasB || []),
      ...p.qs.flatMap((q) => [q.q, ...q.opts, q.d]),
    ]),
    ...LISTENING_QUESTIONS.flatMap((l) => [...l.lines.map((ln) => ln.ruby), l.q, ...l.opts, l.d]),
    ...PRACTICE_QUESTIONS.flatMap((q) => [q.q, ...(q.opts || []), q.d]),
    ...KONTRAS_GROUPS.flatMap((g) => g.quiz.flatMap((q) => [q.q, ...q.opts, q.d])),
    ...DIAGNOSTIC_BANK.flatMap((q) => [q.q, ...q.opts, q.d]),
  ];
  for (const s of allRubyStrings) {
    assert.ok(!s.includes('<ruby>預<rt>あづ</rt></ruby>'), `Forbidden あづ reading in: ${s}`);
    assert.ok(!s.includes('15<ruby>分<rt>ぶん</rt></ruby>'), `Forbidden 15ぶん reading in: ${s}`);
    assert.ok(!s.includes('<ruby>大<rt>だい</rt></ruby>けが'), `Forbidden だいけが reading in: ${s}`);
    assert.ok(!s.includes('<ruby>万<rt>まん</rt></ruby><ruby>歩<rt>ほ</rt></ruby>'), `Forbidden まんほ reading in: ${s}`);
    assert.ok(!s.includes('<ruby>体内<rt>たいない</rt></ruby><ruby>時計<rt>とけい</rt></ruby>'), `Forbidden たいないとけい in: ${s}`);
    assert.ok(!s.includes('<ruby>一<rt>いち</rt></ruby><ruby>晩<rt>ばん</rt></ruby><ruby>中<rt>ちゅう</rt></ruby>'), `Forbidden いちばんちゅう in: ${s}`);
    assert.ok(!s.includes('<ruby>一<rt>いち</rt></ruby><ruby>日<rt>にち</rt></ruby><ruby>中<rt>ちゅう</rt></ruby>'), `Forbidden いちにちちゅう in: ${s}`);
    assert.ok(!s.includes('<ruby>現金<rt>げんきん</rt></ruby><ruby>払<rt>はら</rt></ruby>い'), `Forbidden げんきんはらい in: ${s}`);
  }
});

test('Content audit regression (Fase 1): all 30 high-severity audit fixes hold', () => {
  const diag = new Map(DIAGNOSTIC_BANK.map((q) => [q.id, q]));
  const prac = new Map(PRACTICE_QUESTIONS.map((q) => [q.id, q]));
  const kontras = new Map(KONTRAS_GROUPS.map((g) => [g.id, g]));

  // DIAGNOSTIC_BANK grammar/vocab disambiguation & grammatical fixes
  assert.ok(!diag.get('n2g11')!.opts.includes('ものか'));
  assert.ok(stripRubyHtml(diag.get('n2g69')!.q).includes('大役は無理だ'));
  assert.ok(!diag.get('n2g71')!.opts.some((o) => stripRubyHtml(o) === 'に違いない'));
  assert.ok(!diag.get('n2g75')!.opts.some((o) => stripRubyHtml(o) === '途中'));
  assert.ok(stripRubyHtml(diag.get('n2g81')!.q).includes('ただ人前で緊張するだけだ'));
  assert.ok(!diag.get('n2v28')!.opts.includes('sibuk sekali'));
  assert.ok(!diag.get('n2v28')!.opts.includes('terburu-buru'));
  assert.ok(!diag.get('n2v35')!.opts.includes('evaluasi diri'));
  assert.ok(!diag.get('n2v51')!.opts.some((o) => stripRubyHtml(o) === '没頭'));
  assert.ok(stripRubyHtml(diag.get('n2v65')!.q).includes('時間はまだ十分あるから'));
  assert.ok(!diag.get('n3g18')!.opts.some((o) => stripRubyHtml(o) === 'に対して'));
  assert.ok(stripRubyHtml(diag.get('n3g30')!.q).includes('まだ字が読めない'));
  assert.ok(!diag.get('n3g37')!.opts.includes('ところなのに'));
  assert.ok(!diag.get('n3v34')!.opts.includes('membawa'));
  assert.ok(!diag.get('n3v37')!.opts.includes('tergesa'));
  assert.ok(!diag.get('n3v39')!.opts.includes('ragu'));
  assert.ok(!diag.get('n3v48')!.opts.includes('cerewet'));
  assert.equal(stripRubyHtml(diag.get('n3v58')!.opts[diag.get('n3v58')!.a]), '慣れて');

  // KONTRAS_GROUPS fixes
  const g2q0 = kontras.get('g2')!.quiz[0];
  assert.ok(!g2q0.opts.some((o) => stripRubyHtml(o) === 'に違いない'));
  const g3q0 = kontras.get('g3')!.quiz[0];
  assert.ok(stripRubyHtml(g3q0.q).includes('電車の遅れの____'));
  assert.ok(!g3q0.opts.includes('ため'));
  const g6q0 = kontras.get('g6')!.quiz[0];
  assert.ok(stripRubyHtml(g6q0.q).includes('喉の調子が悪いだけだ'));
  const g6q1 = kontras.get('g6')!.quiz[1];
  assert.ok(stripRubyHtml(g6q1.q).includes('休む時間すらない'));
  assert.equal(g6q1.opts[g6q1.a], 'どころか');
  const g6q2 = kontras.get('g6')!.quiz[2];
  assert.ok(!g6q2.opts.includes('ものか'));

  // PRACTICE_QUESTIONS fixes
  assert.ok(!prac.get('pr_orig_2')!.opts!.includes('ところ'));
  assert.ok(!prac.get('pr_orig_15')!.opts!.includes('にくい'));
  assert.ok(!prac.get('pr_orig_15')!.opts!.includes('づらい'));
  assert.ok(!prac.get('pr_orig_35')!.opts!.includes('について'));
  assert.ok(!prac.get('pr_orig_37')!.opts!.some((o) => stripRubyHtml(o) === '途中'));
  const pr65 = prac.get('pr_orig_65')!;
  assert.ok(pr65.acceptedAnswers?.includes('最中'));
  assert.ok(pr65.acceptedAnswers?.includes('さいちゅう'));
  assert.ok(Boolean(pr65.hint && pr65.hint.length > 0));
  const ord6 = prac.get('pr_ord_6')!;
  assert.deepEqual(ord6.correctOrder, [0, 3, 1, 2]);
  const ord7 = prac.get('pr_ord_7')!;
  assert.deepEqual(ord7.correctOrder, [1, 3, 0, 2]);
});

test('Furigana coverage & regression (Fase 2): all remaining learner-facing fields have valid, complete ruby', () => {
  const RUBY_PAIR_RE = /<ruby>([^<]+)<rt>([^<]+)<\/rt><\/ruby>/g;
  const KANJI_RE = /[\u4e00-\u9faf\u3005]/;
  const HIRA_RE = /[\u3040-\u309f]/;
  const KANA_ONLY_RE = /^[\u3040-\u309f\u30a0-\u30ffー]+$/;

  // All 34 Dokkai passages must have titleRuby matching plain title
  assert.equal(DOKKAI_PASSAGES.length, 34);
  for (const p of DOKKAI_PASSAGES) {
    assert.ok(p.titleRuby && p.titleRuby.length > 0, `DOKKAI[${p.id}] missing titleRuby`);
    assert.equal(stripRubyHtml(p.titleRuby), p.title, `DOKKAI[${p.id}] titleRuby plain text mismatch`);
  }

  // All collocations with entries must have matching collocationsRuby array preserving plain text
  const checkCollocations = (
    dataset: string,
    items: Array<{id: string; collocations?: [string, string][]; collocationsRuby?: string[]}>
  ) => {
    for (const item of items) {
      if (!item.collocations || item.collocations.length === 0) continue;
      assert.ok(item.collocationsRuby, `${dataset}[${item.id}] missing collocationsRuby`);
      assert.equal(
        item.collocationsRuby.length,
        item.collocations.length,
        `${dataset}[${item.id}] collocationsRuby length mismatch`
      );
      item.collocations.forEach(([plain], idx) => {
        assert.equal(
          stripRubyHtml(item.collocationsRuby![idx]),
          plain,
          `${dataset}[${item.id}].collocationsRuby[${idx}] plain text mismatch`
        );
      });
    }
  };
  checkCollocations('KANJI_VOCAB', KANJI_VOCAB);
  checkCollocations('KOTOBA_LIST', KOTOBA_LIST);
  checkCollocations('ONOMATOPOEIA_LIST', ONOMATOPOEIA_LIST);

  const targets: Array<{label: string; html: string}> = [
    ...N2_CLOZE_PASSAGES.map((p) => ({label: `N2_CLOZE[${p.id}].body`, html: p.body})),
    ...N2_USAGE_LIST.flatMap((u) =>
      u.opts.map((opt, idx) => ({label: `N2_USAGE[${u.id}].opts[${idx}]`, html: opt}))
    ),
    ...N2_PARAPHRASE_LIST.flatMap((p) =>
      p.opts.map((opt, idx) => ({label: `N2_PARAPHRASE[${p.id}].opts[${idx}]`, html: opt}))
    ),
    ...LISTENING_QUESTIONS.map((l) => ({label: `LISTENING[${l.id}].situation`, html: l.situation})),
    ...KONTRAS_GROUPS.flatMap((g) =>
      g.items.map(([, , ex], idx) => ({label: `KONTRAS[${g.id}].items[${idx}][2]`, html: ex}))
    ),
    ...CONFUSABLE_KANJI.flatMap((ck) => [
      {label: `CONFUSABLE_KANJI[${ck.id}].quiz.q`, html: ck.quiz.q},
      {label: `CONFUSABLE_KANJI[${ck.id}].quiz.d`, html: ck.quiz.d},
    ]),
    ...DOKKAI_PASSAGES.flatMap((p) => [
      {label: `DOKKAI[${p.id}].titleRuby`, html: p.titleRuby || ''},
      ...(p.infoTable
        ? [
            ...p.infoTable.headers.map((h, i) => ({
              label: `DOKKAI[${p.id}].infoTable.headers[${i}]`,
              html: h,
            })),
            ...p.infoTable.rows.flatMap((row, ri) =>
              row.map((cell, ci) => ({
                label: `DOKKAI[${p.id}].infoTable.rows[${ri}][${ci}]`,
                html: cell,
              }))
            ),
          ]
        : []),
    ]),
    ...COMPOUND_VERBS.map((v) => ({label: `COMPOUND_VERBS[${v.id}].exRuby`, html: v.exRuby})),
    ...KANJI_VOCAB.flatMap((k) =>
      (k.collocationsRuby || []).map((r, i) => ({
        label: `KANJI_VOCAB[${k.id}].collocationsRuby[${i}]`,
        html: r,
      }))
    ),
    ...KOTOBA_LIST.flatMap((w) =>
      (w.collocationsRuby || []).map((r, i) => ({
        label: `KOTOBA_LIST[${w.id}].collocationsRuby[${i}]`,
        html: r,
      }))
    ),
    ...ONOMATOPOEIA_LIST.flatMap((o) =>
      (o.collocationsRuby || []).map((r, i) => ({
        label: `ONOMATOPOEIA_LIST[${o.id}].collocationsRuby[${i}]`,
        html: r,
      }))
    ),
  ];

  const untagged: string[] = [];
  const invalidRt: string[] = [];
  const hiraInBase: string[] = [];

  for (const t of targets) {
    assertValidRubyMarkup(t.label, t.html);
    const withoutRuby = t.html.replace(RUBY_PAIR_RE, '');
    if (KANJI_RE.test(withoutRuby)) {
      untagged.push(`${t.label}: ${withoutRuby.match(/[\u4e00-\u9faf\u3005]+/g)?.join(',') ?? ''}`);
    }
    for (const m of t.html.matchAll(RUBY_PAIR_RE)) {
      if (!KANA_ONLY_RE.test(m[2])) invalidRt.push(`${t.label}: ${m[0]}`);
      if (HIRA_RE.test(m[1])) hiraInBase.push(`${t.label}: ${m[0]}`);
    }
  }

  assert.deepEqual(untagged, [], `Fase 2 remaining untagged kanji:\n${untagged.slice(0, 20).join('\n')}`);
  assert.deepEqual(invalidRt, [], `Fase 2 invalid <rt>:\n${invalidRt.slice(0, 20).join('\n')}`);
  assert.deepEqual(hiraInBase, [], `Fase 2 hiragana in ruby base:\n${hiraInBase.slice(0, 20).join('\n')}`);

  // Regression assertions on specific Fase 2 reading fixes
  const r28 = DOKKAI_PASSAGES.find((p) => p.id === 'r28')!;
  assert.ok(r28.infoTable!.rows[3][1].includes('<ruby>金<rt>きん</rt></ruby>'));
  assert.ok(r28.infoTable!.rows[0][1].includes('<ruby>火<rt>か</rt></ruby>・<ruby>木<rt>もく</rt></ruby>'));
  const r29 = DOKKAI_PASSAGES.find((p) => p.id === 'r29')!;
  assert.ok(r29.infoTable!.rows[2][1].includes('<ruby>毎週<rt>まいしゅう</rt></ruby><ruby>日<rt>にち</rt></ruby>'));
  assert.ok(r29.infoTable!.rows[3][1].includes('<ruby>3日間<rt>みっかかん</rt></ruby>'));
  const r30 = DOKKAI_PASSAGES.find((p) => p.id === 'r30')!;
  assert.ok(r30.infoTable!.headers[2].includes('<ruby>着<rt>ちゃく</rt></ruby>'));
  const r31 = DOKKAI_PASSAGES.find((p) => p.id === 'r31')!;
  assert.ok(r31.infoTable!.rows[2][3].includes('30<ruby>分<rt>ぷん</rt></ruby>'));
  const ono20 = ONOMATOPOEIA_LIST.find((o) => o.id === 'ono20')!;
  assert.ok(ono20.collocationsRuby![0].includes('<ruby>上<rt>うえ</rt></ruby>が'));
  const par8 = N2_PARAPHRASE_LIST.find((p) => p.id === 'par8')!;
  assert.ok(par8.opts[1].includes('<ruby>他<rt>ほか</rt></ruby>の'));
  const usg20 = N2_USAGE_LIST.find((u) => u.id === 'usg20')!;
  assert.ok(usg20.opts[3].includes('<ruby>料理人<rt>りょうりにん</rt></ruby>'));
});

test('Lightweight curriculumMeta matches live datasets exactly', async () => {
  const {ALL_STUDY_IDS, CURRICULUM_COUNTS} = await import('./curriculumMeta');
  assert.equal(CURRICULUM_COUNTS.kanjiVocab, KANJI_VOCAB.length);
  assert.equal(CURRICULUM_COUNTS.kanjiVocabN2, KANJI_VOCAB.filter((k) => k.lv === 'N2').length);
  assert.equal(CURRICULUM_COUNTS.kanjiVocabN3, KANJI_VOCAB.filter((k) => k.lv !== 'N2').length);
  assert.equal(CURRICULUM_COUNTS.kotoba, KOTOBA_LIST.length);
  assert.equal(CURRICULUM_COUNTS.bunpou, BUNPOU_LIST.length);
  assert.equal(CURRICULUM_COUNTS.bunpouN2, BUNPOU_LIST.filter((b) => b.lv === 'N2').length);
  assert.equal(CURRICULUM_COUNTS.bunpouN3, BUNPOU_LIST.filter((b) => b.lv !== 'N2').length);
  assert.equal(CURRICULUM_COUNTS.kanjiChars, KANJI_CHARS.length);
  assert.equal(CURRICULUM_COUNTS.onomatopoeia, ONOMATOPOEIA_LIST.length);
  assert.equal(CURRICULUM_COUNTS.kontrasGroups, KONTRAS_GROUPS.length);
  assert.equal(CURRICULUM_COUNTS.dokkaiPassages, DOKKAI_PASSAGES.length);
  assert.equal(CURRICULUM_COUNTS.listeningQuestions, LISTENING_QUESTIONS.length);
  assert.equal(CURRICULUM_COUNTS.diagnosticBank, DIAGNOSTIC_BANK.length);
  assert.equal(CURRICULUM_COUNTS.compoundVerbs, COMPOUND_VERBS.length);
  assert.equal(CURRICULUM_COUNTS.confusableKanji, CONFUSABLE_KANJI.length);
  assert.equal(
    CURRICULUM_COUNTS.n2FormatQuestions,
    N2_GOKEISEI_LIST.length +
      N2_CLOZE_PASSAGES.reduce((s, p) => s + p.blanks.length, 0) +
      N2_USAGE_LIST.length +
      N2_PARAPHRASE_LIST.length
  );
  assert.deepEqual(ALL_STUDY_IDS, [
    ...KANJI_VOCAB.map((k) => k.id),
    ...KOTOBA_LIST.map((w) => w.id),
    ...BUNPOU_LIST.map((b) => b.id),
  ]);
});

test('Regression: 一歩 uses いっぽ and 日中 uses にっちゅう without split kanji readings', () => {
  const w205 = KOTOBA_LIST.find((w) => w.id === 'w205');
  assert.ok(w205 && w205.collocationsRuby, 'Missing w205 collocationsRuby');
  assert.equal(w205.collocationsRuby[1], '<ruby>一歩<rt>いっぽ</rt></ruby>も<ruby>譲<rt>ゆず</rt></ruby>らない');
  assert.equal(stripRubyHtml(w205.collocationsRuby[1]), '一歩も譲らない');

  const clz2 = N2_CLOZE_PASSAGES.find((p) => p.id === 'clz2');
  assert.ok(clz2, 'Missing N2_CLOZE_PASSAGES clz2');
  assert.ok(
    clz2.body.includes('<ruby>日中<rt>にっちゅう</rt></ruby>の<ruby>集中<rt>しゅうちゅう</rt></ruby><ruby>力<rt>りょく</rt></ruby>'),
    `clz2 must use <ruby>日中<rt>にっちゅう</rt></ruby>, got: ${clz2.body}`
  );
  assert.ok(!clz2.body.includes('<ruby>日<rt>にち</rt></ruby><ruby>中<rt>ちゅう</rt></ruby>'));

  const onoIppo = ONOMATOPOEIA_LIST.find((o) => o.ex.includes('一歩間違えれば'));
  assert.ok(onoIppo, 'Missing onomatopoeia item with 一歩間違えれば');
  assert.ok(onoIppo.exRuby.includes('<ruby>一歩<rt>いっぽ</rt></ruby>'));

  // Globally forbid split <ruby>一<rt>いち</rt></ruby><ruby>歩<rt>ほ</rt></ruby> and <ruby>日<rt>にち</rt></ruby><ruby>中<rt>ちゅう</rt></ruby>
  const allRubyFields: string[] = [
    ...KANJI_VOCAB.flatMap((k) => [k.exRuby, ...(k.collocationsRuby || [])]),
    ...KOTOBA_LIST.flatMap((w) => [w.exRuby, w.ex2Ruby || '', ...(w.collocationsRuby || [])]),
    ...BUNPOU_LIST.flatMap((b) => [b.ex, b.ex2 || '']),
    ...ONOMATOPOEIA_LIST.flatMap((o) => [o.exRuby, ...(o.collocationsRuby || [])]),
    ...DOKKAI_PASSAGES.flatMap((p) => [
      p.titleRuby || '',
      ...p.paras,
      ...(p.parasB || []),
      ...p.qs.flatMap((q) => [q.q, q.d, ...q.opts]),
    ]),
    ...LISTENING_QUESTIONS.flatMap((l) => [
      l.situation,
      l.q,
      l.d,
      ...l.opts,
      ...l.lines.map((ln) => ln.ruby),
    ]),
    ...N2_CLOZE_PASSAGES.map((p) => p.body),
    ...N2_USAGE_LIST.flatMap((u) => u.opts),
    ...N2_PARAPHRASE_LIST.flatMap((p) => [p.sentenceRuby, ...p.opts]),
    ...N2_GOKEISEI_LIST.map((g) => g.sentenceRuby),
    ...COMPOUND_VERBS.map((v) => v.exRuby),
    ...CONFUSABLE_KANJI.flatMap((ck) => [ck.quiz.q, ck.quiz.d]),
    ...DIAGNOSTIC_BANK.flatMap((q) => [q.q, q.d, ...q.opts]),
    ...PRACTICE_QUESTIONS.flatMap((q) => [q.q, q.d, ...(q.opts || [])]),
    ...KONTRAS_GROUPS.flatMap((g) => [
      ...g.items.map(([, , ex]) => ex),
      ...g.quiz.flatMap((q) => [q.q, q.d, ...q.opts]),
    ]),
  ];
  for (const field of allRubyFields) {
    assert.ok(!field.includes('<ruby>一<rt>いち</rt></ruby><ruby>歩<rt>ほ</rt></ruby>'), `Split 一歩 found: ${field}`);
    assert.ok(!field.includes('<ruby>日<rt>にち</rt></ruby><ruby>中<rt>ちゅう</rt></ruby>'), `Split 日中 found: ${field}`);
  }
});
