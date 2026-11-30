import { test } from 'node:test';
import assert from 'node:assert/strict';
import { exportBackup, importBackup } from '../../src/state/backup.js';
import { defaultState } from '../../src/state/schema.js';

test('backup round-trips state', () => {
  const s = { ...defaultState(), xp: 120, activeDays: ['2026-11-30'] };
  const text = exportBackup(s);
  const parsed = JSON.parse(text);
  assert.equal(parsed.app, 'paukbar');
  assert.equal(parsed.v, 1);
  assert.ok(parsed.exportedAt);
  assert.deepEqual(importBackup(text), s);
});
test('importBackup rejects other files', () => {
  assert.throws(() => importBackup('kein json'), /Keine Paukbar-Sicherung/);
  assert.throws(() => importBackup('{"app":"andere"}'), /Keine Paukbar-Sicherung/);
});
