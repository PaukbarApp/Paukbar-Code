import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_PERIODS, emptyTimetable, weekType, normalizeTimetable, cellKey, MAX_PERIODS } from '../../src/logic/timetable.js';

test('default school day: 8 lessons of 45 minutes starting 07:45', () => {
  assert.equal(DEFAULT_PERIODS.length, 8);
  assert.deepEqual(DEFAULT_PERIODS[0], { from: '07:45', to: '08:30' });
  assert.deepEqual(DEFAULT_PERIODS[2], { from: '09:35', to: '10:20' });
  assert.equal(MAX_PERIODS, 12);
  assert.equal(cellKey(0, 1), '0-1');
});

test('empty timetable: normal has one plan, A/B has two and a Monday anchor', () => {
  assert.deepEqual(emptyTimetable('normal'), { mode: 'normal', anchor: null, periods: DEFAULT_PERIODS, cells: { A: {} } });
  assert.deepEqual(emptyTimetable('ab', '2026-12-02'), { mode: 'ab', anchor: '2026-11-30', periods: DEFAULT_PERIODS, cells: { A: {}, B: {} } });
});

test('A/B week: alternates every week from the anchor, also backwards and over the new year', () => {
  const a = '2026-11-30'; // Monday of an A week
  assert.equal(weekType(a, '2026-11-30'), 'A');
  assert.equal(weekType(a, '2026-12-06'), 'A'); // Sunday still the same week
  assert.equal(weekType(a, '2026-12-07'), 'B');
  assert.equal(weekType(a, '2026-12-14'), 'A');
  assert.equal(weekType(a, '2026-11-25'), 'B'); // week before
  assert.equal(weekType(a, '2027-01-04'), 'B');
  assert.equal(weekType(null, '2026-12-07'), 'A'); // no anchor: always A
});

test('normalize: keeps only sane data (limits, days Mo–Fr, known lessons, hex colours)', () => {
  const tt = normalizeTimetable({
    mode: 'quatsch', anchor: '2026-12-03',
    periods: Array.from({ length: 14 }, () => ({ from: '08:00', to: '08:45' })).map((p, i) => (i === 1 ? { from: 'x', to: 9 } : p)),
    cells: { A: { '0-0': { s: 'M'.repeat(50), r: 'R'.repeat(20), c: '#5527d8' }, '5-0': { s: 'Sa' }, '0-12': { s: 'zu spät' }, '1-1': { s: 'Bio', c: 'red;x' }, '2-2': { s: '  ' }, 'x': { s: 'kaputt' } }, B: { '0-0': { s: 'nur bei ab' } } },
  });
  assert.equal(tt.mode, 'normal');
  assert.equal(tt.anchor, null);
  assert.equal(tt.periods.length, 12);
  assert.deepEqual(tt.periods[1], DEFAULT_PERIODS[1]);
  assert.deepEqual(Object.keys(tt.cells), ['A']);
  assert.deepEqual(Object.keys(tt.cells.A).sort(), ['0-0', '1-1']);
  assert.equal(tt.cells.A['0-0'].s.length, 30);
  assert.equal(tt.cells.A['0-0'].r.length, 12);
  assert.equal(tt.cells.A['1-1'].c, null);
  const ab = normalizeTimetable({ mode: 'ab', anchor: '2026-12-03', periods: [], cells: { A: {}, B: { '4-3': { s: 'Sport' } } } });
  assert.equal(ab.anchor, '2026-11-30'); // moved to its Monday
  assert.deepEqual(ab.periods, DEFAULT_PERIODS);
  assert.equal(ab.cells.B['4-3'].s, 'Sport');
  assert.deepEqual(normalizeTimetable(null), emptyTimetable('normal'));
});

test('weekend: the timetable looks at the coming school week', async () => {
  const { schoolDay } = await import('../../src/logic/timetable.js');
  assert.equal(schoolDay('2026-12-02'), '2026-12-02'); // Wednesday stays
  assert.equal(schoolDay('2026-12-05'), '2026-12-07'); // Saturday → Monday
  assert.equal(schoolDay('2026-12-06'), '2026-12-07'); // Sunday → Monday
  assert.equal(weekType('2026-11-30', schoolDay('2026-12-06')), 'B');
});
