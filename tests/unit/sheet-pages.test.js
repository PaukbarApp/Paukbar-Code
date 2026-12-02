import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SHEET_PAGES } from '../../src/logic/sheetImage.js';

test('a Lernzettel becomes 4 short pages: overview, key points, example, traps + checklist', () => {
  assert.deepEqual(SHEET_PAGES.map(p => p.parts), [['overview'], ['mustKnow'], ['example'], ['traps', 'checklist']]);
  assert.deepEqual(SHEET_PAGES.map(p => p.label), ['Auf einen Blick', 'Das musst du können', 'Beispiel', 'Fallen & Check']);
});
