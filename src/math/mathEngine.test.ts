import test from 'node:test';
import assert from 'node:assert/strict';
import {
  determinant3x3,
  evaluateMathExpression,
  evaluateMissionAssessment,
  numericalDerivative,
  sampleFunctionSeries,
  simpsonIntegral,
  vectorCross,
  vectorDot,
  vectorMag,
} from './mathEngine';

test('evaluateMathExpression respects precedence, functions, and constants', () => {
  const a = evaluateMathExpression('2 + 3 * 4^2');
  assert.equal(a.ok, true);
  assert.equal(a.value, 50);

  const b = evaluateMathExpression('sqrt(144) + sin(pi / 6)');
  assert.equal(b.ok, true);
  assert.ok(Math.abs(b.value - 12.5) < 1e-6);

  const c = evaluateMathExpression('3*x^2 - 2*x + 1', { x: 4 });
  assert.equal(c.ok, true);
  assert.equal(c.value, 41);
});

test('evaluateMathExpression handles division by zero cleanly', () => {
  const bad = evaluateMathExpression('10 / (2 - 2)');
  assert.equal(bad.ok, false);
});

test('numericalDerivative and simpsonIntegral match exact calculus results', () => {
  const deriv = numericalDerivative('x^3', 2);
  assert.ok(deriv !== null && Math.abs(deriv - 12) < 1e-4);

  const integral = simpsonIntegral('x^2', 0, 3, 20);
  assert.ok(integral !== null && Math.abs(integral - 9) < 1e-5);
});

test('vector operations and 3x3 determinant compute exact values', () => {
  assert.equal(vectorDot([2, -3, 4], [5, 1, 2]), 15);
  assert.deepEqual(vectorCross([1, 0, 0], [0, 1, 0]), [0, 0, 1]);
  assert.ok(Math.abs(vectorMag([3, 4, 12]) - 13) < 1e-9);

  const det = determinant3x3([
    [1, 2, 3],
    [0, 1, 4],
    [5, 6, 0],
  ]);
  assert.equal(det, 1);
});

test('sampleFunctionSeries generates bounded plot points', () => {
  const pts = sampleFunctionSeries('x^2 - 4', -2, 2, 10);
  assert.equal(pts.length, 11);
  assert.equal(pts[0].y, 0);
  assert.equal(pts[5].y, -4);
});

test('evaluateMissionAssessment awards S grade on first-try fast advanced completion', () => {
  const res = evaluateMissionAssessment({
    correct: true,
    attempts: 1,
    elapsedSec: 18,
    difficulty: 'advanced',
  });
  assert.equal(res.overallGrade, 'S');
  assert.equal(res.accuracyPct, 100);
});
