import { test } from 'node:test';
import assert from 'node:assert/strict';
import { todayKey, addDays, daysUntil, weekOf, monthGrid, formatDE } from '../../src/logic/dates.js';
import { currentStreak } from '../../src/logic/streak.js';

test('todayKey uses local date', () => {
  assert.equal(todayKey(new Date(2026, 10, 30, 23, 59)), '2026-11-30');
});
test('addDays crosses month and year', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addDays('2026-03-01', -1), '2026-02-28');
});
test('weekOf crosses year boundary', () => {
  assert.deepEqual(weekOf('2026-12-31'), ['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03']);
});
test('monthGrid starts on Monday and covers the month', () => {
  const g = monthGrid('2027-02-10');
  assert.equal(g[0][0], '2027-02-01');
  assert.ok(g.every(w => w.length === 7));
  assert.ok(g.flat().includes('2027-02-28'));
  const dec = monthGrid('2026-12-15');
  assert.equal(dec[0][0], '2026-11-30');
  assert.equal(dec.at(-1).at(-1), '2027-01-03');
});
test('daysUntil negative for past', () => {
  assert.equal(daysUntil('2026-12-01', '2026-11-30'), -1);
  assert.equal(daysUntil('2026-11-30', '2026-12-07'), 7);
  assert.equal(daysUntil('2027-03-27', '2027-03-29'), 2); // DST change
});
test('formatDE short and long', () => {
  assert.equal(formatDE('2026-12-07'), 'Mo, 7. Dez.');
  assert.equal(formatDE('2026-12-07', 'long'), 'Montag, 7. Dezember 2026');
});
test('streak counts yesterday when today inactive', () => {
  assert.equal(currentStreak(['2026-11-28', '2026-11-29'], '2026-11-30'), 2);
});
test('streak breaks on a missed day', () => {
  assert.equal(currentStreak(['2026-11-27', '2026-11-29', '2026-11-30'], '2026-11-30'), 2);
  assert.equal(currentStreak(['2026-11-27'], '2026-11-30'), 0);
  assert.equal(currentStreak([], '2026-11-30'), 0);
});
