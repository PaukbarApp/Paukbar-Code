import { test } from 'node:test';
import assert from 'node:assert/strict';
import { encodeClassCode, decodeClassCode, buildPayload, mergeClassCode, ranking, weekXp, shareText } from '../../src/logic/klasse.js';
import { defaultState } from '../../src/state/schema.js';
import * as A from '../../src/state/actions.js';

const T = '2026-12-02'; // Wednesday
function alice() {
  let s = A.completeOnboarding(defaultState(), { name: 'Alex', degree: 'fachabi', track: 'wirtschaft', subjects: ['mathe'] });
  s = { ...s, klasse: { name: 'FOW12-2', scores: {} } };
  s = A.addEntry(s, { kind: 'exam', subjectId: 'mathe', title: 'Mathe-Klausur', date: '2026-12-07', topicIds: ['ma-polydiv'], shared: true });
  s = A.addEntry(s, { kind: 'homework', subjectId: 'mathe', title: 'privat', date: '2026-12-03' });
  s = A.rewardXp(s, '2026-11-30', 50); // Monday of this week
  s = A.rewardXp(s, '2026-11-29', 999); // Sunday of last week: not counted
  return s;
}

test('weekXp counts the calendar week Monday–today', () => {
  assert.equal(weekXp(alice(), T), 50);
});
test('payload holds only shared entries plus the sender score', () => {
  const p = buildPayload(alice(), T);
  assert.equal(p.k, 'FOW12-2');
  assert.equal(p.e.length, 1);
  assert.equal(p.e[0].t, 'Mathe-Klausur');
  assert.deepEqual(p.e[0].tp, ['ma-polydiv']);
  assert.deepEqual(p.x, { n: 'Alex', p: 50, w: '2026-11-30' });
});
test('code round-trips and rejects garbage', async () => {
  const p = buildPayload(alice(), T);
  const code = await encodeClassCode(p);
  assert.match(code, /^PAUKBAR-/);
  assert.deepEqual(await decodeClassCode(`  ${code}\n`), p);
  await assert.rejects(decodeClassCode('hallo'), /Kein Klassen-Code/);
});
test('merging adds, updates without duplicates, stores score and class name', () => {
  const p = buildPayload(alice(), T);
  let bob = A.completeOnboarding(defaultState(), { name: 'Bo', degree: 'fachabi', track: 'wirtschaft', subjects: ['mathe'] });
  let r = mergeClassCode(bob, p);
  bob = r.state;
  assert.equal(r.added, 1);
  assert.equal(bob.klasse.name, 'FOW12-2');
  assert.equal(bob.planner.entries.length, 1);
  assert.equal(bob.planner.entries[0].fromClass, true);
  p.e[0].t = 'Mathe-Klausur (verschoben)';
  p.e[0].d = '2026-12-08';
  r = mergeClassCode(bob, p);
  bob = r.state;
  assert.equal(r.added, 0);
  assert.equal(r.updated, 1);
  assert.equal(bob.planner.entries.length, 1);
  assert.equal(bob.planner.entries[0].date, '2026-12-08');
  assert.deepEqual(bob.klasse.scores.Alex, { xp: 50, week: '2026-11-30' });
});
test('ranking of the current week includes me and ignores old weeks', () => {
  let bob = A.completeOnboarding(defaultState(), { name: 'Bo', degree: 'fachabi', track: 'wirtschaft', subjects: ['mathe'] });
  bob = A.rewardXp(bob, T, 70);
  bob = mergeClassCode(bob, buildPayload(alice(), T)).state;
  bob = { ...bob, klasse: { ...bob.klasse, scores: { ...bob.klasse.scores, Old: { xp: 500, week: '2026-11-23' } } } };
  assert.deepEqual(ranking(bob, T).map(r => [r.name, r.xp, r.me]), [['Bo', 70, true], ['Alex', 50, false]]);
});

test('v2 codes are short and the share text is personal', async () => {
  const p = buildPayload(alice(), T);
  const code = await encodeClassCode(p);
  assert.match(code, /^PAUKBAR-2/);
  assert.ok(code.length < 120, `length ${code.length}`);
  const msg = shareText(p, code);
  assert.match(msg, /FOW12-2/);
  assert.match(msg, /von Alex/);
  assert.match(msg, /1 Termin\b/);
  assert.deepEqual(await decodeClassCode(msg), p);
});
test('custom subjects travel with name and colour', async () => {
  let s = alice();
  s = A.addCustomSubject(s, 'Projektmanagement', '#e8590c');
  const cid = s.planner.customSubjects[0].id;
  s = A.addEntry(s, { kind: 'event', subjectId: cid, title: 'Präsentation', date: '2026-12-09', shared: true });
  const p = await decodeClassCode(await encodeClassCode(buildPayload(s, T)));
  const e = p.e.find(x => x.t === 'Präsentation');
  assert.deepEqual([e.sn, e.sc], ['Projektmanagement', '#e8590c']);
  assert.equal(p.e.find(x => x.t === 'Mathe-Klausur').sn, undefined);
});
test('old v1 codes still decode', async () => {
  const v1 = { v: 1, k: 'X', e: [{ id: 'e-1', kind: 'exam', s: 'mathe', t: 'T', d: '2026-12-07', h: '', n: '', tp: [] }], x: { n: 'A', p: 1, w: '2026-11-30' } };
  const b = Buffer.from(JSON.stringify(v1)).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  assert.equal((await decodeClassCode(`PAUKBAR-1p-${b}`)).e[0].t, 'T');
});
