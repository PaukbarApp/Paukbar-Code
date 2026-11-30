import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, statSync } from 'node:fs';

test('build produces one self-contained html', () => {
  execFileSync(process.execPath, ['build.mjs'], { stdio: 'pipe' });
  const html = readFileSync('dist/index.html', 'utf8');
  assert.match(html, /<title>Paukbar<\/title>/);
  assert.doesNotMatch(html, /<script[^>]+src=/);
  const sheets = [...html.matchAll(/<link[^>]+rel="stylesheet"[^>]*>/g)].map(m => m[0]);
  for (const l of sheets) assert.match(l, /fonts\.googleapis\.com/);
  assert.ok(statSync('dist/index.html').size < 16 * 1024 * 1024);
  assert.match(html, /<div id="app">/);
});
