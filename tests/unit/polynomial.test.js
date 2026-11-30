import { test } from 'node:test';
import assert from 'node:assert/strict';
import { evalPoly, derive, mulPoly, fromRoots, divideLinear, fmtNum, fmtPoly, fmtPoint } from '../../src/logic/polynomial.js';

test('fmtPoly in class notation', () => {
  assert.equal(fmtPoly([1, 0, 4, -2, 0.25]), 'f(x) = 0,25x⁴ − 2x³ + 4x² + 1');
  assert.equal(fmtPoly([-6, 11, -6, 1], 'g'), 'g(x) = x³ − 6x² + 11x − 6');
  assert.equal(fmtPoly([0, 8, -6, 1], 'f', 1), "f'(x) = x³ − 6x² + 8x");
  assert.equal(fmtPoly([-12, 6], 'f', 2), "f''(x) = 6x − 12");
  assert.equal(fmtPoly([2, 0, 0, -1]), 'f(x) = −x³ + 2');
  assert.equal(fmtPoly([0]), 'f(x) = 0');
});
test('numbers and points', () => {
  assert.equal(fmtNum(-12.5), '−12,5');
  assert.equal(fmtNum(3), '3');
  assert.equal(fmtNum(1 / 3), '0,33');
  assert.equal(fmtNum(-0), '0');
  assert.equal(fmtPoint('T', -2, -12.5), 'T(−2|−12,5)');
});
test('evaluate, derive, multiply, roots, divide', () => {
  assert.equal(evalPoly([1, 0, 4, -2, 0.25], 2), 5);
  assert.deepEqual(derive([1, 0, 4, -2, 0.25]), [0, 8, -6, 1]);
  assert.deepEqual(mulPoly([-1, 1], [-2, 1]), [2, -3, 1]);
  assert.deepEqual(fromRoots([1, 2, 3]), [-6, 11, -6, 1]);
  assert.deepEqual(divideLinear([-6, 11, -6, 1], 1), { q: [6, -5, 1], rest: 0 });
  assert.deepEqual(divideLinear([-6, -5, 2, 1], -1), { q: [-6, 1, 1], rest: 0 });
});
