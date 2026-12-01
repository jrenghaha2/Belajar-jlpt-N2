import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BUNPOU_LIST,
  COMPOUND_VERBS,
  CONFUSABLE_KANJI,
  KONTRAS_GROUPS,
  N2_CLOZE_PASSAGES,
  N2_GOKEISEI_LIST,
  N2_PARAPHRASE_LIST,
  N2_USAGE_LIST,
} from './index';

test('BUNPOU_LIST has 180 unique patterns (160 N2 + 20 N3) with complete fields', () => {
  assert.equal(BUNPOU_LIST.length, 180);
  const n2Count = BUNPOU_LIST.filter((b) => b.lv === 'N2').length;
  const n3Count = BUNPOU_LIST.filter((b) => b.lv === 'N3').length;
  assert.equal(n2Count, 160);
  assert.equal(n3Count, 20);

  const ids = new Set(BUNPOU_LIST.map((b) => b.id));
  assert.equal(ids.size, BUNPOU_LIST.length, 'Duplicate Bunpou IDs found');

  for (const b of BUNPOU_LIST) {
    assert.ok(b.p.trim().length > 0, `Empty pattern on ${b.id}`);
    assert.ok(b.m.trim().length > 0, `Empty meaning on ${b.id}`);
    assert.ok(b.ex.trim().length > 0, `Empty example on ${b.id}`);
    assert.ok(b.exi.trim().length > 0, `Empty translation on ${b.id}`);
  }
});

test('KONTRAS_GROUPS has 14 unique groups with valid quiz options and indices', () => {
  assert.equal(KONTRAS_GROUPS.length, 14);
  const ids = new Set(KONTRAS_GROUPS.map((g) => g.id));
  assert.equal(ids.size, 14);
  for (const g of KONTRAS_GROUPS) {
    assert.ok(g.items.length >= 2, `Group ${g.id} should have at least 2 items`);
    assert.ok(g.quiz.length >= 2, `Group ${g.id} should have quiz questions`);
    for (const q of g.quiz) {
      assert.equal(q.opts.length, 4, `Group ${g.id} quiz must have 4 options`);
      assert.equal(new Set(q.opts).size, 4, `Duplicate quiz option in ${g.id}: ${q.q}`);
      assert.ok(q.a >= 0 && q.a < q.opts.length, `Invalid answer index in ${g.id}`);
    }
  }
});

test('N2 exam drills have valid structure, unique IDs, and no duplicate options', () => {
  assert.equal(N2_GOKEISEI_LIST.length, 24);
  assert.equal(new Set(N2_GOKEISEI_LIST.map((x) => x.id)).size, 24);
  for (const item of N2_GOKEISEI_LIST) {
    assert.equal(item.opts.length, 4);
    assert.equal(new Set(item.opts).size, 4, `Duplicate option in ${item.id}`);
    assert.ok(item.a >= 0 && item.a < 4);
  }

  assert.equal(N2_CLOZE_PASSAGES.length, 8);
  assert.equal(new Set(N2_CLOZE_PASSAGES.map((x) => x.id)).size, 8);
  for (const p of N2_CLOZE_PASSAGES) {
    assert.ok(p.blanks.length >= 4);
    for (const b of p.blanks) {
      assert.ok(p.body.includes(`[${b.num}]`), `Missing [${b.num}] marker in ${p.id}`);
      assert.equal(b.opts.length, 4);
      assert.equal(new Set(b.opts).size, 4, `Duplicate option in ${p.id} blank ${b.num}`);
      assert.ok(b.a >= 0 && b.a < 4);
    }
  }

  assert.equal(N2_USAGE_LIST.length, 20);
  assert.equal(new Set(N2_USAGE_LIST.map((x) => x.id)).size, 20);
  for (const item of N2_USAGE_LIST) {
    assert.equal(item.opts.length, 4);
    assert.equal(new Set(item.opts).size, 4, `Duplicate option in ${item.id}`);
    assert.ok(item.a >= 0 && item.a < 4);
  }

  assert.equal(N2_PARAPHRASE_LIST.length, 20);
  assert.equal(new Set(N2_PARAPHRASE_LIST.map((x) => x.id)).size, 20);
  for (const item of N2_PARAPHRASE_LIST) {
    assert.equal(item.opts.length, 4);
    assert.equal(new Set(item.opts).size, 4, `Duplicate option in ${item.id}`);
    assert.ok(item.a >= 0 && item.a < 4);
  }
});

test('N2 traps datasets (COMPOUND_VERBS & CONFUSABLE_KANJI) have valid counts and quizzes', () => {
  assert.equal(COMPOUND_VERBS.length, 60);
  assert.equal(new Set(COMPOUND_VERBS.map((v) => v.id)).size, 60);
  const suffixes = new Set(COMPOUND_VERBS.map((v) => v.suffix));
  assert.equal(suffixes.size, 12);

  assert.equal(CONFUSABLE_KANJI.length, 24);
  assert.equal(new Set(CONFUSABLE_KANJI.map((c) => c.id)).size, 24);
  for (const pair of CONFUSABLE_KANJI) {
    assert.ok(pair.chars.length >= 2);
    assert.equal(pair.quiz.opts.length, 4);
    assert.equal(new Set(pair.quiz.opts).size, 4, `Duplicate option in ${pair.id}`);
    assert.ok(pair.quiz.a >= 0 && pair.quiz.a < 4);
  }
});
