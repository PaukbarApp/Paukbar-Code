import { test } from 'node:test';
import assert from 'node:assert/strict';
import { defaultState, migrate } from '../../src/state/schema.js';
import * as A from '../../src/state/actions.js';

const T = '2026-11-30';

test('recordQuiz perfect adds xp, passes, marks active day once', () => {
  let r = A.recordQuiz(defaultState(), 'x', 6, 6, T);
  assert.equal(r.xp, 80);
  assert.equal(r.passed, true);
  assert.equal(r.newlyPassed, true);
  assert.equal(r.state.xp, 80);
  assert.deepEqual(r.state.activeDays, [T]);
  r = A.recordQuiz(r.state, 'x', 5, 6, T);
  assert.deepEqual(r.state.activeDays, [T]);
  assert.equal(r.newlyPassed, false);
  assert.equal(r.state.progress.x.best, 6);
  assert.equal(r.state.progress.x.attempts, 2);
});
test('recordQuiz failing keeps station open', () => {
  const r = A.recordQuiz(defaultState(), 'x', 3, 6, T);
  assert.equal(r.passed, false);
  assert.equal(r.newlyPassed, false);
  assert.equal(r.state.progress.x.passed, false);
});
test('planner entry add/toggle/update/delete', () => {
  let s = A.addEntry(defaultState(), { kind: 'homework', subjectId: 'mathe', title: 'S. 184', date: T });
  const id = s.planner.entries[0].id;
  assert.ok(id);
  assert.equal(s.planner.entries[0].done, false);
  s = A.toggleDone(s, id);
  assert.equal(s.planner.entries[0].done, true);
  s = A.updateEntry(s, id, { title: 'S. 185' });
  assert.equal(s.planner.entries[0].title, 'S. 185');
  s = A.deleteEntry(s, id);
  assert.equal(s.planner.entries.length, 0);
});
test('resetProgress keeps planner and purchases', () => {
  let s = A.addEntry(defaultState(), { kind: 'exam', subjectId: 'lg4', title: 'Klausur', date: T });
  s = A.buySheet(s, 'm1');
  s = A.recordQuiz(s, 'x', 6, 6, T).state;
  s = A.resetProgress(s);
  assert.equal(s.xp, 0);
  assert.deepEqual(s.progress, {});
  assert.deepEqual(s.activeDays, []);
  assert.equal(s.planner.entries.length, 1);
  assert.deepEqual(s.purchased, ['m1']);
});
test('premium, saved, uploads, ki counter', () => {
  let s = A.setPremium(defaultState(), true);
  assert.equal(s.premium, true);
  s = A.toggleSaved(s, 'a'); assert.deepEqual(s.saved, ['a']);
  s = A.toggleSaved(s, 'a'); assert.deepEqual(s.saved, []);
  s = A.addUpload(s, { id: 'u1', title: 'Zettel', subjectId: 'lg2', price: 1.49, kind: 'image', fileName: 'a.jpg' });
  assert.equal(s.uploads[0].status, 'review');
  s = A.markUploadLive(s, 'u1');
  assert.equal(s.uploads[0].status, 'live');
  s = A.consumeKi(s, T); s = A.consumeKi(s, T);
  assert.deepEqual(s.ki, { day: T, count: 2 });
  s = A.consumeKi(s, '2026-12-01');
  assert.deepEqual(s.ki, { day: '2026-12-01', count: 1 });
});
test('onboarding and profile updates', () => {
  let s = A.completeOnboarding(defaultState(), { name: 'Alex', degree: 'fachabi', track: 'wirtschaft', subjects: ['mathe'] });
  assert.equal(s.profile.onboarded, true);
  assert.equal(s.profile.name, 'Alex');
  s = A.updateProfile(s, { school: 'BBS' });
  assert.equal(s.profile.school, 'BBS');
  assert.equal(s.profile.name, 'Alex');
});
test('custom subjects get ids', () => {
  const s = A.addCustomSubject(defaultState(), 'Projektmanagement', '#ff0000');
  assert.equal(s.planner.customSubjects[0].name, 'Projektmanagement');
  assert.match(s.planner.customSubjects[0].id, /^c-/);
});
test('migrate tolerates garbage and keeps known fields', () => {
  assert.deepEqual(migrate(null), defaultState());
  assert.deepEqual(migrate('x'), defaultState());
  const m = migrate({ xp: 5, foo: 1, profile: { name: 'A' } });
  assert.equal(m.xp, 5);
  assert.equal(m.profile.name, 'A');
  assert.equal(m.profile.onboarded, false);
  assert.ok(Array.isArray(m.planner.entries));
  assert.equal(m.foo, undefined);
});
test('recordTraining gives xp for a correct Klausur task and marks the day', () => {
  let s = A.recordTraining(defaultState(), T, true);
  assert.equal(s.xp, 20);
  assert.deepEqual(s.activeDays, [T]);
  s = A.recordTraining(s, T, false);
  assert.equal(s.xp, 20);
  assert.deepEqual(s.activeDays, [T]);
});
test('tour is shown until finished and can be restarted', () => {
  let s = defaultState();
  assert.equal(s.tourDone, false);
  s = A.finishTour(s);
  assert.equal(s.tourDone, true);
  assert.equal(migrate(s).tourDone, true);
  s = A.restartTour(s);
  assert.equal(s.tourDone, false);
});
test('deleteUpload removes an own sheet', () => {
  let s = A.addUpload(defaultState(), { id: 'u1', title: 'Zettel', subjectId: 'mathe', kind: 'image', fileName: 'a.jpg' });
  s = A.deleteUpload(s, 'u1');
  assert.deepEqual(s.uploads, []);
});
