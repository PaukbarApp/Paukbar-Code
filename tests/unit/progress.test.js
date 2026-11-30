import { test } from 'node:test';
import assert from 'node:assert/strict';
import { quizXp, isPassed, stationStatuses, XP_PER_CORRECT, PERFECT_BONUS } from '../../src/logic/progress.js';

test('xp constants', () => {
  assert.equal(XP_PER_CORRECT, 10);
  assert.equal(PERFECT_BONUS, 20);
});
test('quizXp with perfect bonus', () => {
  assert.equal(quizXp(6, 6), 80);
  assert.equal(quizXp(3, 6), 30);
  assert.equal(quizXp(0, 6), 0);
});
test('isPassed from 4 of 6', () => {
  assert.equal(isPassed(4, 6), true);
  assert.equal(isPassed(3, 6), false);
});
test('stationStatuses done/current/locked', () => {
  assert.deepEqual(stationStatuses(['a', 'b', 'c'], { a: { passed: true } }), ['done', 'current', 'locked']);
  assert.deepEqual(stationStatuses(['a', 'b'], { a: { passed: true }, b: { passed: true } }), ['done', 'done']);
  assert.deepEqual(stationStatuses(['a', 'b', 'c'], { b: { passed: true } }), ['current', 'done', 'locked']);
});
