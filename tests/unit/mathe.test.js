import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TOPICS } from '../../src/content/mathe.js';
import { getSubject, validateSubject } from '../../src/content/catalog.js';

test('Mathe stations in class order with Klausur markers', () => {
  assert.deepEqual(TOPICS.map(t => t.id).slice(0, 11), ['ma-quad', 'ma-ganzrational', 'ma-kubisch', 'ma-polydiv', 'ma-schnitt', 'ma-ableitung', 'ma-extrem', 'ma-wende', 'ma-oekonomie', 'ma-lgs', 'ma-steckbrief']);
  assert.deepEqual(TOPICS.filter(t => t.klausurNr).map(t => [t.id, t.klausurNr]), [['ma-polydiv', 2], ['ma-extrem', 1], ['ma-wende', 3]]);
  assert.deepEqual(validateSubject(getSubject('mathe')), []);
});
