import { test } from 'node:test';
import assert from 'node:assert/strict';
import { entriesOn, upNext, markedDays, withProfileExam } from '../../src/logic/planner.js';

const T = '2026-12-01';
const E = [
  { id: 'a', kind: 'homework', subjectId: 'mathe', title: 'S. 184', date: '2026-11-30', time: '', done: false },
  { id: 'b', kind: 'homework', subjectId: 'deutsch', title: 'Gedicht', date: '2026-11-29', time: '', done: true },
  { id: 'c', kind: 'exam', subjectId: 'lg4', title: 'Klausur LG 4', date: '2026-12-02', time: '08:00', done: false },
  { id: 'd', kind: 'homework', subjectId: 'bio', title: 'Zelle', date: '2026-12-02', time: '', done: false },
  { id: 'e', kind: 'exam', subjectId: 'mathe', title: 'Mathe', date: '2026-12-07', time: '', done: false },
  { id: 'f', kind: 'event', subjectId: 'sport', title: 'Sportfest', date: '2026-12-02', time: '07:30', done: false },
  { id: 'g', kind: 'homework', subjectId: 'mathe', title: 'A Aufgabe', date: '2026-12-02', time: '', done: false },
];

test('entriesOn groups by kind and sorts by time then title', () => {
  const d = entriesOn(E, '2026-12-02');
  assert.deepEqual(d.homework.map(e => e.id), ['g', 'd']);
  assert.deepEqual(d.exam.map(e => e.id), ['c']);
  assert.deepEqual(d.event.map(e => e.id), ['f']);
  assert.deepEqual(entriesOn(E, '2026-12-03'), { homework: [], exam: [], event: [] });
});
test('upNext: overdue excludes done, tomorrow, soonest exam from today', () => {
  const u = upNext(E, T);
  assert.deepEqual(u.overdue.map(e => e.id), ['a']);
  assert.deepEqual(u.tomorrow.map(e => e.id).sort(), ['c', 'd', 'f', 'g']);
  assert.equal(u.nextExam.id, 'c');
  assert.equal(upNext(E, '2026-12-03').nextExam.id, 'e');
  assert.equal(upNext([], T).nextExam, null);
});
test('markedDays lists days with entries', () => {
  const m = markedDays(E);
  assert.ok(m.has('2026-12-02') && m.has('2026-11-30'));
  assert.ok(!m.has('2026-12-03'));
});
test('withProfileExam adds the final exam as a synthetic entry', () => {
  const out = withProfileExam(E, { examDate: '2027-05-03', degree: 'fachabi' });
  const x = out.find(e => e.id === 'exam-profile');
  assert.deepEqual([x.kind, x.title, x.date], ['exam', 'Fachabi-Prüfung', '2027-05-03']);
  assert.equal(withProfileExam(E, { examDate: '' }).length, E.length);
});
