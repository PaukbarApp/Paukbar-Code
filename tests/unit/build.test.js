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

test('build writes an installable website folder', () => {
  execFileSync(process.execPath, ['build.mjs'], { stdio: 'pipe' });
  const html = readFileSync('dist/site/index.html', 'utf8');
  assert.match(html, /^<!doctype html>/i);
  assert.match(html, /<link rel="manifest" href="manifest.webmanifest">/);
  assert.match(html, /<link rel="apple-touch-icon" href="apple-touch-icon.png">/);
  assert.match(html, /name="apple-mobile-web-app-capable" content="yes"/);
  assert.match(html, /name="theme-color" content="#5527d8"/);
  const m = JSON.parse(readFileSync('dist/site/manifest.webmanifest', 'utf8'));
  assert.equal(m.name, 'Paukbar');
  assert.equal(m.display, 'standalone');
  assert.deepEqual(m.icons.map(i => i.sizes), ['192x192', '512x512']);
  for (const f of ['apple-touch-icon.png', 'icon-192.png', 'icon-512.png', 'favicon-32.png']) assert.ok(statSync(`dist/site/${f}`).size > 300, f);
});
