import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TOPICS } from '../../src/content/mathe.js';
import { getSubject, validateSubject } from '../../src/content/catalog.js';

test('seven Mathe stations in class order with Klausur markers', () => {
  assert.deepEqual(TOPICS.map(t => t.id), ['ma-quad', 'ma-ganzrational', 'ma-polydiv', 'ma-ableitung', 'ma-extrem', 'ma-wende', 'ma-oekonomie']);
  assert.deepEqual(TOPICS.filter(t => t.klausurNr).map(t => [t.id, t.klausurNr]), [['ma-polydiv', 2], ['ma-extrem', 1], ['ma-wende', 3]]);
  assert.deepEqual(validateSubject(getSubject('mathe')), []);
});
