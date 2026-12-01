import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStore, chooseInitial } from '../../src/state/store.js';
import { defaultState } from '../../src/state/schema.js';
import { createFakeServer } from '../../src/server/fake.js';

const memLocal = (init = {}) => { const m = new Map(Object.entries(init)); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), _m: m }; };
const signedIn = async (opts) => { const s = createFakeServer(opts); await s.verifyCode('a@x.de', '123456'); return s; };
const withXp = xp => ({ ...defaultState(), xp });

test('chooseInitial: nothing online → local; empty phone → account; both filled → ask', () => {
  assert.equal(chooseInitial(withXp(10), null), 'local');
  assert.equal(chooseInitial(defaultState(), { state: withXp(50) }), 'remote');
  assert.equal(chooseInitial(null, { state: withXp(50) }), 'remote');
  assert.equal(chooseInitial(withXp(10), { state: withXp(50) }), 'ask');
});

test('start: account state wins over a phone copy without unsent changes', async () => {
  const server = await signedIn();
  await server.putState(withXp(99));
  const local = memLocal({ 'paukbar:v1': JSON.stringify(withXp(10)) });
  const store = createStore({ server, local, debounceMs: 1 });
  assert.equal((await store.load()).xp, 99);
  assert.equal(JSON.parse(local.getItem('paukbar:v1')).xp, 99);
  assert.equal(store.syncStatus, 'ok');
});

test('offline start, then the laptop saves, then this phone comes back: no overwrite, the user is asked', async () => {
  const server = await signedIn();
  const base = (await server.putState(withXp(10))).updatedAt;
  const local = memLocal({ 'paukbar:v1': JSON.stringify(withXp(10)), 'paukbar:v1:base': base });
  server._offline = true;
  const store = createStore({ server, local, debounceMs: 1, cloudTimeoutMs: 50 });
  assert.equal((await store.load()).xp, 10);
  server._offline = false;
  await server.putState(withXp(50), { base, force: true }); // laptop
  store.save(withXp(11)); await store.flush();
  assert.equal(store.syncStatus, 'conflict');
  assert.equal((await server.getState()).state.xp, 50);
  const kept = await store.resolve('remote');
  assert.equal(kept.xp, 50);
  assert.equal(store.syncStatus, 'ok');
});

test('conflict resolved with this device: its state is forced up', async () => {
  const server = await signedIn();
  const base = (await server.putState(withXp(10))).updatedAt;
  const store = createStore({ server, local: memLocal({ 'paukbar:v1': JSON.stringify(withXp(10)), 'paukbar:v1:base': base }), debounceMs: 1 });
  await store.load();
  await server.putState(withXp(50), { base, force: true });
  store.save(withXp(12)); await store.flush();
  assert.equal(store.syncStatus, 'conflict');
  await store.resolve('local');
  assert.equal((await server.getState()).state.xp, 12);
  assert.equal(store.syncStatus, 'ok');
});

test('unsent phone changes based on the current account state are kept and uploaded at start', async () => {
  const server = await signedIn();
  const base = (await server.putState(withXp(10))).updatedAt;
  const local = memLocal({ 'paukbar:v1': JSON.stringify(withXp(15)), 'paukbar:v1:base': base, 'paukbar:v1:dirty': '1' });
  const store = createStore({ server, local, debounceMs: 1 });
  assert.equal((await store.load()).xp, 15);
  await store.flush();
  assert.equal((await server.getState()).state.xp, 15);
});

test('empty account: the phone state is uploaded', async () => {
  const server = await signedIn();
  const local = memLocal({ 'paukbar:v1': JSON.stringify(withXp(10)) });
  const store = createStore({ server, local, debounceMs: 1 });
  assert.equal((await store.load()).xp, 10);
  await store.flush();
  assert.equal((await server.getState()).state.xp, 10);
});

test('load({ prefer }) keeps the chosen side', async () => {
  const server = await signedIn();
  await server.putState(withXp(99));
  const local = memLocal({ 'paukbar:v1': JSON.stringify(withXp(10)) });
  const store = createStore({ server, local, debounceMs: 1 });
  assert.equal((await store.load({ prefer: 'remote' })).xp, 99);
  const store2 = createStore({ server, local: memLocal({ 'paukbar:v1': JSON.stringify(withXp(10)) }), debounceMs: 1 });
  assert.equal((await store2.load({ prefer: 'local' })).xp, 10);
  await store2.flush();
  assert.equal((await server.getState()).state.xp, 10);
});

test('save is debounced: one upload with the last state, phone copy written too', async () => {
  const server = await signedIn();
  let puts = 0;
  const put = server.putState;
  server.putState = async s => { puts++; return put(s); };
  const local = memLocal();
  const store = createStore({ server, local, debounceMs: 5 });
  await store.load();
  puts = 0;
  store.save(withXp(1)); store.save(withXp(2)); store.save(withXp(3));
  await new Promise(r => setTimeout(r, 30));
  await store.flush();
  assert.equal(puts, 1);
  assert.equal((await server.getState()).state.xp, 3);
  assert.equal(JSON.parse(local.getItem('paukbar:v1')).xp, 3);
});

test('server asleep or offline: phone copy loads fast and status says offline', async () => {
  const server = await signedIn({ latencyMs: 2000 });
  const local = memLocal({ 'paukbar:v1': JSON.stringify(withXp(7)) });
  const store = createStore({ server, local, debounceMs: 1, cloudTimeoutMs: 50 });
  const seen = [];
  store.onStatus(s => seen.push(s));
  const t0 = Date.now();
  assert.equal((await store.load()).xp, 7);
  assert.ok(Date.now() - t0 < 1000);
  assert.equal(store.syncStatus, 'offline');
  assert.deepEqual(seen.at(-1), 'offline');
});

test('failed upload is retried with the next save', async () => {
  const server = await signedIn();
  const store = createStore({ server, local: memLocal(), debounceMs: 1 });
  await store.load();
  server._offline = true;
  store.save(withXp(5)); await store.flush();
  assert.equal(store.syncStatus, 'offline');
  server._offline = false;
  store.save(withXp(6)); await store.flush();
  assert.equal(store.syncStatus, 'ok');
  assert.equal((await server.getState()).state.xp, 6);
});

test('own note pictures go to the account, with a phone copy', async () => {
  const server = await signedIn();
  const local = memLocal();
  const store = createStore({ server, local, debounceMs: 1 });
  await store.load();
  await store.saveThumb('u-1', 'data:image/jpeg;base64,AAA');
  assert.equal(await server.getThumb('u-1'), 'data:image/jpeg;base64,AAA');
  const other = createStore({ server, local: memLocal(), debounceMs: 1 });
  assert.equal(await other.loadThumb('u-1'), 'data:image/jpeg;base64,AAA');
});

test('forget(): after sign-out nothing is written any more, not even pending saves', async () => {
  const server = await signedIn();
  const local = memLocal();
  const store = createStore({ server, local, debounceMs: 50 });
  await store.load();
  await store.flush();
  store.save(withXp(5));
  store.forget();
  local.removeItem('paukbar:v1');
  await store.flush();
  store.save(withXp(6)); await store.flush();
  assert.equal(local.getItem('paukbar:v1'), null);
  assert.notEqual((await server.getState())?.state?.xp, 6);
});

test('own note pictures that fail to upload are retried with the next successful save', async () => {
  const server = await signedIn();
  const store = createStore({ server, local: memLocal(), debounceMs: 1 });
  await store.load();
  server._offline = true;
  await store.saveThumb('u-2', 'data:image/jpeg;base64,BBB');
  server._offline = false;
  store.save(withXp(1)); await store.flush();
  assert.equal(await server.getThumb('u-2'), 'data:image/jpeg;base64,BBB');
});
