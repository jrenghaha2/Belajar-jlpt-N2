import {describe, it} from 'node:test';
import assert from 'node:assert/strict';
import {checkSentenceOrder, isProductionAnswerCorrect} from './productionMatch.ts';

describe('Tolerant Japanese production matcher', () => {
  it('accepts kanji, hiragana, katakana, fullwidth spaces, and trailing punctuation', () => {
    const accepted = ['ざるを得ない', 'ざるをえない'];
    assert.equal(isProductionAnswerCorrect('ざるを得ない', accepted), true);
    assert.equal(isProductionAnswerCorrect('  ざるをえない。 ', accepted), true);
    assert.equal(isProductionAnswerCorrect('ザルヲエナイ', accepted), true);
    assert.equal(isProductionAnswerCorrect('〜ざるを得ない', accepted), true);
    assert.equal(isProductionAnswerCorrect('わけがない', accepted), false);
    assert.equal(isProductionAnswerCorrect('   ', accepted), false);
  });

  it('checks JLPT sentence ordering sequences accurately', () => {
    assert.equal(checkSentenceOrder([2, 0, 3, 1], [2, 0, 3, 1]), true);
    assert.equal(checkSentenceOrder([2, 3, 0, 1], [2, 0, 3, 1]), false);
    assert.equal(checkSentenceOrder([2, 0], [2, 0, 3, 1]), false);
  });
});
