import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SUBJECTS, TRACK_SUBJECTS, TRACKS_FOR_DEGREE, SCHOOL_SUBJECTS, getSubject, getTopic, plannerSubjects, validateSubject, subjectsForProfile } from '../../src/content/catalog.js';
import { defaultState } from '../../src/state/schema.js';

test('every subject passes validation', () => {
  for (const s of SUBJECTS) assert.deepEqual(validateSubject(s), [], s.id);
});
test('validateSubject finds broken content', () => {
  const broken = { id: 'x', name: 'X', topics: [{ id: 't', title: 'T', short: 's', sheet: { overview: { text: '$x$', merksatz: 'm' }, mustKnow: ['a'], example: { task: 't', steps: ['s'], result: 'r' }, traps: ['t'], checklist: ['c'] }, quiz: [{ type: 'mc', q: 'q', options: ['a', 'b', 'c'], answer: 0, explain: 'e' }] }], comingSoon: [] };
  assert.ok(validateSubject(broken).length >= 2);
});
test('track subjects exist and wirtschaft fits the user class', () => {
  for (const ids of Object.values(TRACK_SUBJECTS)) for (const id of ids) assert.ok(getSubject(id), id);
  assert.deepEqual(TRACK_SUBJECTS.wirtschaft, ['mathe', 'deutsch', 'englisch', 'lg4', 'lg2', 'lg5', 'lg1', 'politik', 'religion', 'biologie']);
  assert.deepEqual(TRACKS_FOR_DEGREE.fachabi, ['wirtschaft', 'technik', 'soziales']);
  assert.ok(TRACKS_FOR_DEGREE.abi.includes('allgemein'));
});
test('getTopic finds subject and index', () => {
  const withTopics = SUBJECTS.find(s => s.topics.length);
  if (!withTopics) return;
  const t = withTopics.topics[0];
  const r = getTopic(t.id);
  assert.equal(r.subject.id, withTopics.id);
  assert.equal(r.index, 0);
  assert.equal(getTopic('nope'), null);
});
test('plannerSubjects: profile first, then school subjects, then custom', () => {
  const s = defaultState();
  s.profile.subjects = ['mathe', 'lg4'];
  s.planner.customSubjects = [{ id: 'c-1', name: 'Projekt', color: '#f00' }];
  const list = plannerSubjects(s);
  assert.equal(list[0].id, 'mathe');
  assert.equal(list[1].id, 'lg4');
  assert.ok(list.some(x => x.id === 'sport'));
  assert.ok(list.some(x => x.id === 'religion'));
  assert.equal(list.at(-1).id, 'c-1');
  assert.equal(new Set(list.map(x => x.id)).size, list.length);
  assert.ok(SCHOOL_SUBJECTS.length > 8);
});
test('subjectsForProfile keeps profile order and drops unknown ids', () => {
  const s = defaultState();
  s.profile.subjects = ['lg4', 'zzz', 'mathe'];
  assert.deepEqual(subjectsForProfile(s.profile).map(x => x.id), ['lg4', 'mathe']);
});
