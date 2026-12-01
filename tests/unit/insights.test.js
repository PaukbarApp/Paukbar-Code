import { test } from 'node:test';
import assert from 'node:assert/strict';
import { heatmapWeeks, gradeSeries, pickRandomQuestions, examSoon, quickQuizItems, weakTopics } from '../../src/logic/insights.js';
import { defaultState } from '../../src/state/schema.js';
import * as A from '../../src/state/actions.js';
import { mulberry32 } from '../../src/logic/klausur.js';

const T = '2026-12-02'; // Wednesday

test('heatmap: weeks of 7 days ending this week, levels from xp, future days flagged', () => {
  let s = A.rewardXp(defaultState(), '2026-12-01', 30);
  s = A.rewardXp(s, '2026-11-24', 250);
  const w = heatmapWeeks(s, T, 4);
  assert.equal(w.length, 4);
  assert.ok(w.every(c => c.length === 7));
  assert.equal(w[3][0].date, '2026-11-30');
  const day = d => w.flat().find(x => x.date === d);
  assert.equal(day('2026-12-01').level, 1);
  assert.equal(day('2026-11-24').level, 4);
  assert.equal(day('2026-11-25').level, 0);
  assert.equal(day('2026-12-03').future, true);
});
test('gradeSeries sorts dated grades and keeps undated ones last', () => {
  const s = gradeSeries([{ v: 3, kind: 'schriftlich', date: '2026-11-20' }, { v: 2, kind: 'muendlich', date: '2026-10-01', title: 'Referat' }, { v: 4, kind: 'schriftlich' }]);
  assert.deepEqual(s.map(g => g.v), [2, 3, 4]);
});
test('random exam: count, subjects, level filters question types', () => {
  const s = defaultState();
  const items = pickRandomQuestions(s, { count: 10, level: 'leicht', subjectIds: ['lg4', 'biologie'] }, mulberry32(1));
  assert.equal(items.length, 10);
  const { getTopic } = { getTopic: null };
  assert.ok(items.every(it => it.topicId.startsWith('bv-') || it.topicId.startsWith('bi-')));
  assert.ok(items.every(it => ['tf', 'mc'].includes(it.type)));
  const hard = pickRandomQuestions(s, { count: 5, level: 'schwer', subjectIds: ['mathe'] }, mulberry32(2));
  assert.ok(hard.every(it => it.type !== 'tf'));
  assert.equal(new Set(items.map(i => `${i.topicId}#${i.qi}`)).size, items.length);
  const all = pickRandomQuestions(s, { count: 500, level: 'mittel', subjectIds: ['lg5'] }, mulberry32(3));
  assert.equal(all.length, 18);
});
test('examSoon finds an exam within the next two days', () => {
  let s = A.addEntry(defaultState(), { kind: 'exam', subjectId: 'mathe', title: 'Mathe', date: '2026-12-03', topicIds: ['ma-polydiv'] });
  s = A.addEntry(s, { kind: 'exam', subjectId: 'lg2', title: 'LG 2', date: '2026-12-10', topicIds: [] });
  assert.equal(examSoon(s, T).entry.title, 'Mathe');
  assert.equal(examSoon(s, T).daysLeft, 1);
  assert.equal(examSoon(s, '2026-12-08').entry.title, 'LG 2');
  assert.equal(examSoon(s, '2026-12-11'), null);
});
test('quick quiz takes one or two questions per topic', () => {
  const items = quickQuizItems(['ma-polydiv', 'ma-extrem', 'ma-wende'], 2);
  assert.equal(items.length, 6);
  assert.equal(new Set(items.map(i => i.topicId)).size, 3);
});
test('weakTopics ranks topics by error rate', () => {
  const r = weakTopics([{ topicId: 'a', ok: false }, { topicId: 'a', ok: false }, { topicId: 'b', ok: true }, { topicId: 'b', ok: false }, { topicId: 'c', ok: true }]);
  assert.deepEqual(r.map(x => [x.topicId, x.wrong, x.n]), [['a', 2, 2], ['b', 1, 2]]);
});
