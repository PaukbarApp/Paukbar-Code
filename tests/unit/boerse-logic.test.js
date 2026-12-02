import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanCohorts, uploadError, formatBytes, MAX_COHORTS, LIMITS, CATEGORIES } from '../../src/logic/boerse.js';

const ok = { title: 'Zinsen', subjectId: 'lg4', category: 'lernzettel', cohorts: ['fachabi-wirtschaft-12'], images: 2 };

test('cleanCohorts keeps known classes once, in order, at most 3', () => {
  assert.equal(MAX_COHORTS, 3);
  assert.deepEqual(cleanCohorts(['fachabi-wirtschaft-12', 'bogus', 'fachabi-wirtschaft-12', 'abi-wirtschaft-13', 'fachabi-wirtschaft-11', 'abi-wirtschaft-12']),
    ['fachabi-wirtschaft-12', 'abi-wirtschaft-13', 'fachabi-wirtschaft-11']);
  assert.deepEqual(cleanCohorts(null), []);
});

test('uploadError names the first problem before anything is sent', () => {
  assert.deepEqual(CATEGORIES, ['lernzettel', 'mitschrift']);
  assert.equal(uploadError(ok), null);
  assert.equal(uploadError({ ...ok, title: '  ' }), 'no_title');
  assert.equal(uploadError({ ...ok, title: 'x'.repeat(81) }), 'no_title');
  assert.equal(uploadError({ ...ok, subjectId: '' }), 'no_subject');
  assert.equal(uploadError({ ...ok, category: 'quiz' }), 'bad_category');
  assert.equal(uploadError({ ...ok, cohorts: ['a', 'b', 'c', 'd'] }), 'too_many_cohorts');
  assert.equal(uploadError({ ...ok, images: 0 }), 'no_file');
  assert.equal(uploadError({ ...ok, images: 7 }), 'too_many_images');
  assert.equal(uploadError({ ...ok, description: 'x'.repeat(301) }), 'too_long');
  const pdf = { ...ok, images: 0, pdfBytes: 5000, pdfPages: 12 };
  assert.equal(uploadError(pdf), null);
  assert.equal(uploadError({ ...pdf, pdfBytes: LIMITS.pdfBytes + 1 }), 'too_big');
  assert.equal(uploadError({ ...pdf, pdfPages: 41 }), 'too_many_pages');
});

test('formatBytes writes sizes the German way', () => {
  assert.equal(formatBytes(850 * 1024), '850 KB');
  assert.equal(formatBytes(2.4 * 1024 * 1024), '2,4 MB');
  assert.equal(formatBytes(null), '');
});
