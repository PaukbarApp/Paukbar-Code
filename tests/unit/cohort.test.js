import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cohortOf, cohortLabel, cohortSubjects, COHORTS } from '../../src/logic/cohort.js';

test('class of a note: Bildungsgang + Jahrgang from the profile', () => {
  assert.equal(cohortOf({ degree: 'fachabi', track: 'wirtschaft', grade: 12 }), 'fachabi-wirtschaft-12');
  assert.equal(cohortOf({ degree: 'abi', track: 'soziales', grade: '13' }), 'abi-soziales-13');
  assert.equal(cohortOf({ degree: null, track: 'wirtschaft', grade: 12 }), null);
  assert.equal(cohortOf({ degree: 'fachabi', track: 'wirtschaft', grade: 9 }), null);
  assert.equal(cohortLabel('fachabi-wirtschaft-12'), 'Fachabi Wirtschaft 12');
  assert.equal(cohortLabel('fachabi-soziales-12'), 'Fachabi Gesundheit & Soziales 12');
  assert.equal(cohortLabel('kaputt'), '');
});

test('all classes to choose from, each with the subjects of its track', () => {
  assert.ok(COHORTS.includes('fachabi-wirtschaft-12') && COHORTS.includes('fachabi-soziales-12') && COHORTS.includes('abi-allgemein-13'));
  assert.ok(COHORTS.every(c => /^(fachabi|abi)-[a-z]{2,20}-1[0-3]$/.test(c)));
  assert.ok(!COHORTS.includes('fachabi-allgemein-12'));
  assert.deepEqual(cohortSubjects('fachabi-soziales-12').map(s => s.id), ['mathe', 'deutsch', 'englisch', 'paedagogik', 'gesundheit', 'politik', 'religion']);
  assert.deepEqual(cohortSubjects('x'), []);
});
