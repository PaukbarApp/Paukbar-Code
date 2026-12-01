import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formelnFor, TOPIC_FORMELN } from '../../src/content/formeln.js';
import { getTopic, SUBJECTS } from '../../src/content/catalog.js';

test('formulas belong to topics, and repeat where a topic needs them', () => {
  assert.ok(formelnFor('ma-polydiv').some(f => f.includes('pq-Formel')));
  assert.ok(formelnFor('ma-quad').some(f => f.includes('pq-Formel')));
  assert.ok(formelnFor('bv-bip').some(f => f.includes('BIP pro Kopf')));
  assert.ok(!formelnFor('bv-bip').some(f => f.includes('Angebotsüberhang')));
  assert.deepEqual(formelnFor('bv-karikatur'), []);
  assert.deepEqual(formelnFor('gibt-es-nicht'), []);
});

test('every formula list points at a real topic; inline topic formulas are strings', () => {
  for (const id of Object.keys(TOPIC_FORMELN)) assert.ok(getTopic(id), id);
  for (const s of SUBJECTS) for (const t of s.topics) if (t.formeln) {
    assert.ok(Array.isArray(t.formeln) && t.formeln.length > 0, t.id);
    for (const f of t.formeln) assert.equal(typeof f, 'string');
  }
});
