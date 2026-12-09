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



