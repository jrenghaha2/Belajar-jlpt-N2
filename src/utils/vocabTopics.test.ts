import {describe, it} from 'node:test';
import assert from 'node:assert/strict';
import {classifyVocabTopic, VOCAB_TOPICS} from './vocabTopics.ts';

describe('JLPT N2 Vocabulary Topic Classifier', () => {
  it('classifies representative N2 words into expected exam themes', () => {
    assert.equal(classifyVocabTopic({k: '契約', m: 'kontrak bisnis'}), 'bisnis');
    assert.equal(classifyVocabTopic({k: '物価', m: 'harga barang ekonomi'}), 'berita');
    assert.equal(classifyVocabTopic({k: '地球温暖化', m: 'pemanasan global lingkungan'}), 'sains');
    assert.equal(classifyVocabTopic({k: '根拠', m: 'dasar bukti logika'}), 'akademik');
    assert.equal(classifyVocabTopic({k: '後悔', m: 'penyesalan perasaan'}), 'emosi');
    assert.equal(classifyVocabTopic({k: '散歩', m: 'jalan-jalan santai'}), 'harian');
  });

  it('exposes 6 unique topics', () => {
    assert.equal(VOCAB_TOPICS.length, 6);
    assert.equal(new Set(VOCAB_TOPICS.map((t) => t.id)).size, 6);
  });
});
