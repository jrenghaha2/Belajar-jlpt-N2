import {describe, it} from 'node:test';
import assert from 'node:assert/strict';
import {getDokkaiTargetSeconds, splitRubySentences} from './dokkaiHighlight.ts';

describe('Dokkai Exam Timer & Ruby-safe Sentence Splitter', () => {
  it('returns appropriate JLPT N2 target durations per passage category', () => {
    assert.equal(getDokkaiTargetSeconds('Pendek'), 120);
    assert.equal(getDokkaiTargetSeconds('Menengah'), 240);
    assert.equal(getDokkaiTargetSeconds('Panjang'), 420);
    assert.equal(getDokkaiTargetSeconds('Perbandingan'), 300);
    assert.equal(getDokkaiTargetSeconds('Informasi'), 240);
  });

  it('splits Japanese HTML paragraphs on 。 without breaking ruby tags or closing quotes', () => {
    const html =
      '<ruby>最近<rt>さいきん</rt></ruby>、「<ruby>健康<rt>けんこう</rt></ruby>が大切だ。」と<ruby>言<rt>い</rt></ruby>われる。<ruby>運動<rt>うんどう</rt></ruby>しよう！';
    const parts = splitRubySentences(html);
    assert.equal(parts.length, 3);
    assert.ok(parts[0].includes('<ruby>最近<rt>さいきん</rt></ruby>'));
    assert.ok(parts[0].endsWith('。」'));
    assert.ok(parts[1].endsWith('。'));
    assert.ok(parts[2].endsWith('！'));
  });
});
