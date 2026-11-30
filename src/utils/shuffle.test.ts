import {describe, it} from 'node:test';
import assert from 'node:assert/strict';
import {shuffleOptions} from './shuffle.ts';

describe('Option shuffler (bias elimination)', () => {
  it('preserves exact correct option text after shuffling', () => {
    const opts = ['Opsi A', 'Opsi B (Benar)', 'Opsi C', 'Opsi D'];
    for (let i = 0; i < 40; i++) {
      const res = shuffleOptions(opts, 1, `q_${i}`);
      assert.equal(res.options.length, 4);
      assert.equal(res.options[res.correctIndex], 'Opsi B (Benar)');
      assert.deepEqual([...res.options].sort(), [...opts].sort());
    }
  });

  it('distributes previously B-biased questions across all 4 answer slots', () => {
    const counts = [0, 0, 0, 0];
    const opts = ['A', 'B', 'C', 'D'];
    for (let i = 0; i < 200; i++) {
      const res = shuffleOptions(opts, 1, `dokkai_bias_test_${i}`);
      counts[res.correctIndex] += 1;
    }
    // Every slot A/B/C/D should receive a healthy share (e.g. > 25 out of 200)
    for (const c of counts) {
      assert.ok(c > 25, `Expected balanced distribution, got ${JSON.stringify(counts)}`);
    }
  });
});
