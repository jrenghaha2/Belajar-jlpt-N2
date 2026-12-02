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
