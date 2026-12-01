import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildOf, checkForUpdate } from '../../src/logic/update.js';

const page = id => `<!doctype html><head><meta name="paukbar-build" content="${id}"></head>`;
const fakeFetch = (text, ok = true) => async (url, opts) => { fakeFetch.last = { url, opts }; return { ok, text: async () => text }; };

test('buildOf reads the build id from a page', () => {
  assert.equal(buildOf(page('abc123')), 'abc123');
  assert.equal(buildOf('<html></html>'), null);
});

test('checkForUpdate: true only when the server has a different build', async () => {
  assert.equal(await checkForUpdate(fakeFetch(page('new')), '/x', 'old'), true);
  assert.equal(fakeFetch.last.opts.cache, 'no-cache');
  assert.equal(await checkForUpdate(fakeFetch(page('old')), '/x', 'old'), false);
  assert.equal(await checkForUpdate(fakeFetch('<html></html>'), '/x', 'old'), false);
  assert.equal(await checkForUpdate(fakeFetch(page('new'), false), '/x', 'old'), false);
  assert.equal(await checkForUpdate(async () => { throw new Error('offline'); }, '/x', 'old'), false);
  assert.equal(await checkForUpdate(fakeFetch(page('new')), '/x', null), false); // not the website
});
