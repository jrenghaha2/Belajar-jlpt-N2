import {describe, it} from 'node:test';
import assert from 'node:assert/strict';
import {
  buildClozeSentence,
  computeQuizPerformanceStats,
  countQuizBank,
  generateMultiModelQuiz,
  type QuizVocabEntry,
} from './quizMultiModel';

const SAMPLE_POOL: QuizVocabEntry[] = [
  {id: '1', k: '改善', r: 'かいぜん', m: 'perbaikan', ex: '生活環境を改善する必要がある。', exi: 'Perlu memperbaiki lingkungan hidup.', lv: 'N2', dif: 'medium'},
  {id: '2', k: '解決', r: 'かいけつ', m: 'penyelesaian', ex: '問題を早く解決しましょう。', exi: 'Mari cepat selesaikan masalahnya.', lv: 'N2', dif: 'easy'},
  {id: '3', k: '確認', r: 'かくにん', m: 'konfirmasi', ex: '出発前に予定を確認する。', exi: 'Konfirmasi jadwal sebelum berangkat.', lv: 'N3', dif: 'easy'},
  {id: '4', k: '影響', r: 'えいきょう', m: 'pengaruh', ex: '台風の影響で電車が止まった。', exi: 'Kereta berhenti karena pengaruh topan.', lv: 'N2', dif: 'medium'},
  {id: '5', k: '実施', r: 'じっし', m: 'pelaksanaan', ex: '来月から新しい制度を実施する。', exi: 'Mulai bulan depan melaksanakan sistem baru.', lv: 'N2', dif: 'hard'},
];

describe('Multi-Model Quiz Generator (5 models)', () => {
  it('builds cloze sentences with blanks and counts all 5 model variations', () => {
    const cloze = buildClozeSentence(SAMPLE_POOL[0]);
    assert.ok(cloze);
    assert.ok(cloze.sentence.includes('（　　　）'));
    assert.equal(countQuizBank(SAMPLE_POOL, 'random'), 20);
    assert.equal(countQuizBank(SAMPLE_POOL, 'random5'), 25);
    assert.equal(countQuizBank(SAMPLE_POOL, 'ex2k'), 5);
  });

  it('generates 4 unique options per question with exact correctIndex', () => {
    const qs = generateMultiModelQuiz(SAMPLE_POOL, 'random5', 15);
    assert.equal(qs.length, 15);
    for (const q of qs) {
      assert.equal(q.options.length, 4);
      const uniqueLabels = new Set(q.options.map((o) => o.label));
      assert.equal(uniqueLabels.size, 4);
      assert.equal(q.options[q.correctIndex].label, q.correctLabel);
    }
  });

  it('computes accuracy, latest score, best score, and trend delta across sessions', () => {
    const stats = computeQuizPerformanceStats([
      {id: 's2', dataset: 'kanji', scopeLabel: 'N2', mode: 'random5', correct: 9, total: 10, score: 90, completedAt: '2026-11-30T10:00:00Z', answers: []},
      {id: 's1', dataset: 'kanji', scopeLabel: 'N2', mode: 'random', correct: 7, total: 10, score: 70, completedAt: '2026-11-29T10:00:00Z', answers: []},
    ]);
    assert.equal(stats.overallAccuracyPct, 80);
    assert.equal(stats.latestScore, 90);
    assert.equal(stats.trendDelta, 20);
    assert.equal(stats.bestScore, 90);
    assert.equal(stats.totalSessions, 2);
  });
});
