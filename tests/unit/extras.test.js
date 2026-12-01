import { test } from 'node:test';
import assert from 'node:assert/strict';
import { defaultState } from '../../src/state/schema.js';
import * as A from '../../src/state/actions.js';
import { studyPlan } from '../../src/logic/studyplan.js';
import { estimateGrade, subjectAverage, overallAverage } from '../../src/logic/grades.js';
import { badges, longestStreak, weekSummary } from '../../src/logic/badges.js';

const T = '2026-12-01';

test('mistakes are recorded, counted and resolved', () => {
  let s = A.recordMistake(defaultState(), 'ma-polydiv', 2, T);
  s = A.recordMistake(s, 'ma-polydiv', 2, T);
  assert.deepEqual(s.mistakes['ma-polydiv#2'], { topicId: 'ma-polydiv', qi: 2, count: 2, at: T });
  s = A.resolveMistake(s, 'ma-polydiv', 2);
  assert.deepEqual(s.mistakes, {});
});
test('activity log counts quizzes, cards, training, minutes and xp per day', () => {
  let s = A.recordQuiz(defaultState(), 'x', 6, 6, T).state;
  s = A.reviewCard(s, 'x#k0', true, T);
  s = A.reviewCard(s, 'x#k1', false, T);
  s = A.recordTraining(s, T, true);
  s = A.logMinutes(s, T, 25);
  assert.deepEqual(s.log[T], { quizzes: 1, cards: 2, known: 1, training: 1, minutes: 25, xp: 80 + 2 + 20 });
  assert.ok(s.activeDays.includes(T));
});
test('studyPlan spreads exam topics over the days before the exam', () => {
  const plan = studyPlan({ date: '2026-12-07', topicIds: ['a', 'b', 'c'] }, T, {});
  assert.deepEqual(Object.keys(plan), ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06']);
  assert.deepEqual(plan['2026-12-01'], ['a']);
  assert.deepEqual(plan['2026-12-03'], ['c']);
  assert.deepEqual(plan['2026-12-06'], ['a', 'b', 'c']); // last day: everything once more
  const done = studyPlan({ date: '2026-12-07', topicIds: ['a', 'b'] }, T, { a: { passed: true } });
  assert.deepEqual(done['2026-12-01'], ['b']); // open topics first
  assert.deepEqual(studyPlan({ date: '2026-12-01', topicIds: ['a'] }, T, {}), {});
});
test('grade estimate from percentage (IHK-Schlüssel) and averages 60/40', () => {
  assert.deepEqual([100, 92, 91, 81, 67, 50, 49, 30, 29].map(estimateGrade), [1, 1, 2, 2, 3, 4, 5, 5, 6]);
  assert.equal(subjectAverage([{ v: 2, kind: 'schriftlich' }, { v: 3, kind: 'schriftlich' }, { v: 1, kind: 'muendlich' }]), 1.9);
  assert.equal(subjectAverage([{ v: 4, kind: 'muendlich' }]), 4);
  assert.equal(subjectAverage([]), null);
  assert.equal(overallAverage({ mathe: [{ v: 2, kind: 'schriftlich' }], lg4: [{ v: 3, kind: 'schriftlich' }], bio: [] }), 2.5);
});
test('badges and streaks', () => {
  assert.equal(longestStreak(['2026-11-28', '2026-11-29', '2026-11-30', '2026-12-02']), 3);
  let s = defaultState();
  assert.equal(badges(s).filter(b => b.earned).length, 0);
  s = A.recordQuiz(s, 'x', 6, 6, T).state;
  const earned = badges(s).filter(b => b.earned).map(b => b.id);
  assert.ok(earned.includes('first-station') && earned.includes('perfect'));
  const w = weekSummary(s, T);
  assert.equal(w.days.length, 7);
  assert.equal(w.quizzes, 1);
  assert.equal(w.activeDays, 1);
});
test('rewardXp adds xp to total, log and marks the day', () => {
  const s = A.rewardXp(defaultState(), T, 30);
  assert.equal(s.xp, 30);
  assert.equal(s.log[T].xp, 30);
  assert.deepEqual(s.activeDays, [T]);
});
test('learning phases per topic', async () => {
  const { topicPhases } = await import('../../src/logic/phases.js');
  let s = A.markPhase(defaultState(), 'x', 'zettel');
  s = A.markPhase(s, 'x', 'zettel');
  assert.deepEqual(s.phases, { x: { zettel: true } });
  s = A.markPhase(s, 'x', 'cards');
  s = A.recordQuiz(s, 'x', 5, 6, T).state;
  s = A.recordMistake(s, 'x', 0, T);
  const p = topicPhases(s, 'x');
  assert.deepEqual([p.zettel, p.cards, p.quiz, p.mistakes, p.done, p.count], [true, true, true, 1, true, 3]);
  const q = topicPhases(defaultState(), 'y');
  assert.deepEqual([q.next, q.count, q.done], ['zettel', 0, false]);
  assert.equal(topicPhases(A.markPhase(defaultState(), 'y', 'zettel'), 'y').next, 'cards');
});
