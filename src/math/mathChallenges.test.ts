import test from 'node:test';
import assert from 'node:assert/strict';
import { gradeMathAnswer, MATH_BRANCHES, MATH_CHALLENGES } from './mathChallenges';

test('all 10 required math branches have valid challenges', () => {
  assert.equal(MATH_BRANCHES.length, 10);
  for (const branch of MATH_BRANCHES) {
    const matching = MATH_CHALLENGES.filter((c) => c.branch === branch.id);
    assert.ok(matching.length >= 1, `Branch ${branch.id} should have at least 1 challenge`);
  }
});

test('gradeMathAnswer accepts exact and within-tolerance values and rejects wrong answers', () => {
  const ch = MATH_CHALLENGES[0]; // 17.82 tol 0.15
  assert.equal(gradeMathAnswer(ch, ch.correctValue).correct, true);
  assert.equal(gradeMathAnswer(ch, ch.correctValue + ch.tolerance * 0.5).correct, true);
  assert.equal(gradeMathAnswer(ch, ch.correctValue + ch.tolerance + 1).correct, false);
  assert.equal(gradeMathAnswer(ch, 'not-a-number').correct, false);
});
