import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStore } from '../../src/state/store.js';
import { defaultState } from '../../src/state/schema.js';

function fakeStorage({ throwOnSet = false } = {}) {
  const m = new Map();
  return { m, getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { if (throwOnSet) throw new Error('quota'); m.set(k, String(v)); }, removeItem: k => m.delete(k) };
}
function fakeDb(initial = {}, { rejectWrites = false } = {}) {
  const docs = new Map(Object.entries(initial));
  return {
    docs,
    doc: path => ({
      get: async () => ({ exists: docs.has(path), data: () => docs.get(path) }),
      set: async data => { if (rejectWrites) throw { code: 'invalid_argument', message: 'no' }; docs.set(path, data); },
    }),
  };
}

test('loads from db when the state doc exists', async () => {
  const st = { ...defaultState(), xp: 42 };
  const store = createStore({ db: fakeDb({ 'data/users/u1/state': { state: st } }), userId: 'u1', local: fakeStorage() });
  const s = await store.load();
  assert.equal(s.xp, 42);
  assert.equal(store.mode, 'db');
});
test('loads from local when db is null', async () => {
  const local = fakeStorage();
  local.setItem('paukbar:v1', JSON.stringify({ ...defaultState(), xp: 7 }));
  const store = createStore({ db: null, userId: null, local });
  assert.equal((await store.load()).xp, 7);
  assert.equal(store.mode, 'local');
});
test('pushes local state to db when db is empty', async () => {
  const local = fakeStorage();
  local.setItem('paukbar:v1', JSON.stringify({ ...defaultState(), xp: 9 }));
  const db = fakeDb();
  const store = createStore({ db, userId: 'u1', local });
  assert.equal((await store.load()).xp, 9);
  await store.flush();
  assert.equal(db.docs.get('data/users/u1/state').state.xp, 9);
});
test('saves to db and mirrors to local', async () => {
  const db = fakeDb(); const local = fakeStorage();
  const store = createStore({ db, userId: 'u1', local });
  await store.load();
  store.save({ ...defaultState(), xp: 3 });
  await store.flush();
  assert.equal(db.docs.get('data/users/u1/state').state.xp, 3);
  assert.equal(JSON.parse(local.getItem('paukbar:v1')).xp, 3);
});
test('store falls back to local when db write rejects', async () => {
  const local = fakeStorage();
  const store = createStore({ db: fakeDb({}, { rejectWrites: true }), userId: 'u1', local });
  await store.load();
  store.save({ ...defaultState(), xp: 11 });
  await store.flush();
  assert.equal(store.mode, 'local');
  assert.equal(JSON.parse(local.getItem('paukbar:v1')).xp, 11);
});
test('memory mode when nothing is available', async () => {
  const store = createStore({ db: null, userId: null, local: null });
  assert.deepEqual(await store.load(), defaultState());
  assert.equal(store.mode, 'memory');
  store.save({ ...defaultState(), xp: 1 });
  await store.flush();
});
test('local throwing on setItem does not throw from save', async () => {
  const store = createStore({ db: null, userId: null, local: fakeStorage({ throwOnSet: true }) });
  await store.load();
  store.save({ ...defaultState(), xp: 2 });
  await store.flush();
});
test('thumbs go to db docs or local keys', async () => {
  const db = fakeDb();
  const s1 = createStore({ db, userId: 'u1', local: fakeStorage() });
  await s1.load();
  await s1.saveThumb('t1', 'data:x');
  assert.equal(db.docs.get('data/users/u1/thumb_t1').dataUrl, 'data:x');
  assert.equal(await s1.loadThumb('t1'), 'data:x');
  const local = fakeStorage();
  const s2 = createStore({ db: null, userId: null, local });
  await s2.load();
  await s2.saveThumb('t2', 'data:y');
  assert.equal(local.getItem('paukbar:thumb:t2'), 'data:y');
  assert.equal(await s2.loadThumb('t2'), 'data:y');
  assert.equal(await s2.loadThumb('nope'), null);
});
