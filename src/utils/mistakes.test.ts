import {describe, it} from 'node:test';
import assert from 'node:assert/strict';
import {
  mergeMistakeBanks,
  recordMistakes,
  resolveMistake,
  sanitizeCardNotes,
  sanitizeMistakeBank,
} from './mistakes.ts';

describe('Mistake Bank & Personal Card Notes', () => {
  it('records, increments wrongCount on repeat, and resolves mistakes', () => {
    const first = recordMistakes(
      [],
      [
        {
          id: 'gk1',
          source: 'n2-gokeisei',
          categoryLabel: '語形成',
          prompt: 'この計画は___可能だ。',
          options: ['不', '非', '無', '未'],
          correctIndex: 0,
          lastPickedIndex: 2,
          explanation: '不可能 = tidak mungkin.',
        },
      ],
      '2026-11-30T10:00:00.000Z'
    );
    assert.equal(first.length, 1);
    assert.equal(first[0].wrongCount, 1);

    const repeated = recordMistakes(
      first,
      [
        {
          id: 'gk1',
          source: 'n2-gokeisei',
          categoryLabel: '語形成',
          prompt: 'この計画は___可能だ。',
          options: ['不', '非', '無', '未'],
          correctIndex: 0,
          lastPickedIndex: 1,
          explanation: '不可能 = tidak mungkin.',
        },
      ],
      '2026-11-30T11:00:00.000Z'
    );
    assert.equal(repeated.length, 1);
    assert.equal(repeated[0].wrongCount, 2);
    assert.equal(repeated[0].lastPickedIndex, 1);

    const resolved = resolveMistake(repeated, 'gk1');
    assert.equal(resolved.length, 0);
  });

  it('merges mistake banks across devices preserving max wrongCount and latest timestamp', () => {
    const a = recordMistakes(
      [],
      [
        {
          id: 'm1',
          source: 'dokkai',
          categoryLabel: 'Dokkai',
          prompt: '問1',
          options: ['A', 'B', 'C', 'D'],
          correctIndex: 1,
          explanation: 'Exp',
        },
      ],
      '2026-11-29T10:00:00.000Z'
    );
    const b = [
      {
        ...a[0],
        wrongCount: 3,
        lastWrongAt: '2026-11-30T09:00:00.000Z',
      },
      {
        id: 'm2',
        source: 'quiz' as const,
        categoryLabel: 'Kuis',
        prompt: '問2',
        options: ['1', '2'],
        correctIndex: 0,
        explanation: 'Exp 2',
        wrongCount: 1,
        lastWrongAt: '2026-11-30T12:00:00.000Z',
      },
    ];
    const merged = mergeMistakeBanks(a, b);
    assert.equal(merged.length, 2);
    assert.equal(merged[0].id, 'm2');
    assert.equal(merged[1].wrongCount, 3);
  });

  it('sanitizes cardNotes and invalid mistake payloads safely', () => {
    const notes = sanitizeCardNotes({
      k1: '  ingat radikal air  ',
      empty: '   ',
      bad: 123,
    });
    assert.deepEqual(notes, {k1: 'ingat radikal air'});

    const sanitized = sanitizeMistakeBank([
      null,
      {id: '', prompt: 'x', options: ['a', 'b']},
      {
        id: 'ok1',
        source: 'n2-usage',
        categoryLabel: '用法',
        prompt: 'Pilih kalimat benar',
        options: ['S1', 'S2', 'S3', 'S4'],
        correctIndex: 2,
        explanation: 'Karena kolokasi tepat',
        wrongCount: 2,
        lastWrongAt: '2026-11-30T10:00:00.000Z',
      },
    ]);
    assert.equal(sanitized.length, 1);
    assert.equal(sanitized[0].id, 'ok1');
  });
});
