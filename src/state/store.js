import { defaultState, migrate } from './schema.js';

const KEY = 'paukbar:v1';
const KEY_BASE = 'paukbar:v1:base';   // account version (server updatedAt) the phone copy is based on
const KEY_DIRTY = 'paukbar:v1:dirty'; // '1' = the phone copy has changes the account doesn't have yet
const KEY_THUMBQ = 'paukbar:thumbq';  // own-note pictures still to upload
const THUMB = id => `paukbar:thumb:${id}`;
function withTimeout(p, ms) {
  let t;
  return Promise.race([p, new Promise((_, rej) => { t = setTimeout(() => rej({ code: 'timeout' }), ms); })]).finally(() => clearTimeout(t));
}

const hasContent = s => !!s && ((s.xp || 0) > 0 || Object.keys(s.progress || {}).length > 0 || (s.uploads || []).length > 0 || (s.planner?.entries || []).length > 0);

// First login on a device: which state to keep? 'local' (phone), 'remote' (account) or 'ask' the user.
export function chooseInitial(localState, remote) {
  if (!remote?.state) return 'local';
  if (!hasContent(localState)) return 'remote';
  return hasContent(remote.state) ? 'ask' : 'local';
}

// Persistence: account on the server ("cloud", website), per-viewer db subtree (Claude),
// localStorage mirror/fallback, else memory.
// Cloud rule: never overwrite an account version this device has not seen. Every upload names the
// version it is based on; if another device saved in between, the status becomes 'conflict' and
// the user decides with resolve('local' | 'remote').
export function createStore({ db, userId, local, server, debounceMs = 500, cloudTimeoutMs = 8000 }) {
  const useDb = !!(db && userId);
  const statePath = useDb ? `data/users/${userId}/state` : null;
  let pending = null, unsent = null, timer = null, chain = Promise.resolve(), forceNext = false;
  const listeners = new Set();
  const setStatus = s => { store.syncStatus = s; listeners.forEach(fn => fn(s)); };
  const get = k => { try { return local?.getItem(k) ?? null; } catch { return null; } };
  const set = (k, v) => { try { if (v == null) local?.removeItem(k); else local?.setItem(k, v); } catch { /* storage full or blocked */ } };
  let base = get(KEY_BASE);
  const writeLocal = (state, { dirty, newBase } = {}) => {
    set(KEY, JSON.stringify(state));
    if (dirty !== undefined) set(KEY_DIRTY, dirty ? '1' : '0');
    if (newBase !== undefined) { base = newBase; set(KEY_BASE, newBase); }
  };
  const thumbQueue = () => { try { return JSON.parse(get(KEY_THUMBQ) || '[]'); } catch { return []; } };
  const retryThumbs = async () => {
    const left = [];
    for (const id of thumbQueue()) {
      const v = get(THUMB(id));
      if (!v) continue;
      try { await server.putThumb(id, v); } catch { left.push(id); }
    }
    set(KEY_THUMBQ, left.length ? JSON.stringify(left) : null);
  };

  const store = {
    mode: server ? 'cloud' : useDb ? 'db' : local ? 'local' : 'memory',
    syncStatus: 'ok',
    onStatus(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    // prefer: the user's answer on first login; remote: an account state the caller already fetched.
    async load({ prefer, remote: fetched, timeoutMs = cloudTimeoutMs } = {}) {
      let fromLocal = null;
      try { const raw = get(KEY); if (raw) fromLocal = JSON.parse(raw); } catch { fromLocal = null; }
      const phone = fromLocal ? migrate(fromLocal) : defaultState();
      if (store.mode === 'cloud') {
        let remote;
        try { remote = fetched !== undefined ? fetched : await withTimeout(server.getState(), timeoutMs); }
        catch { setStatus('offline'); return phone; }
        setStatus('ok');
        if (!remote?.state) { pending = phone; forceNext = false; base = null; return phone; } // empty account
        if (prefer === 'local') { pending = phone; forceNext = true; return phone; }
        const dirty = get(KEY_DIRTY) === '1';
        if (prefer === 'remote' || !dirty || !fromLocal) {
          const s = migrate(remote.state);
          writeLocal(s, { dirty: false, newBase: remote.updatedAt });
          return s;
        }
        if (base === remote.updatedAt) { pending = phone; return phone; } // unsent edits on top of the current version
        unsent = phone; setStatus('conflict'); return phone;              // both changed: ask
      }
      if (store.mode === 'db') {
        try {
          const snap = await withTimeout(db.doc(statePath).get(), 10000);
          if (snap.exists && snap.data()?.state) return migrate(snap.data().state);
          if (fromLocal) { pending = migrate(fromLocal); return pending; }
          return defaultState();
        } catch {
          store.mode = local ? 'local' : 'memory';
        }
      }
      return phone;
    },
    // Sign-out / account deleted: drop pending saves and never write again (page reloads next).
    forget() { clearTimeout(timer); pending = null; unsent = null; store.forgotten = true; },
    save(state) {
      if (store.forgotten) return;
      pending = state;
      clearTimeout(timer);
      timer = setTimeout(() => store.flush(), debounceMs);
    },
    flush() {
      clearTimeout(timer);
      const state = pending || (store.mode === 'cloud' ? unsent : null);
      pending = null;
      if (!state || store.forgotten) return chain;
      chain = chain.then(async () => {
        if (store.mode === 'cloud') {
          writeLocal(state, { dirty: true });
          if (store.syncStatus === 'conflict') { unsent = state; return; } // wait for the user's choice
          setStatus('saving');
          try {
            const r = await withTimeout(server.putState(state, { base, force: forceNext }), cloudTimeoutMs);
            if (r.conflict) { unsent = state; setStatus('conflict'); return; }
            forceNext = false; unsent = null;
            writeLocal(state, { dirty: false, newBase: r.updatedAt });
            setStatus('ok');
            if (thumbQueue().length) await retryThumbs();
          } catch { unsent = state; setStatus('offline'); }
          return;
        }
        writeLocal(state);
        if (store.mode === 'db') {
          try { await db.doc(statePath).set({ state, updatedAt: new Date().toISOString() }); }
          catch { store.mode = local ? 'local' : 'memory'; }
        }
      });
      return chain;
    },
    // After a conflict: keep this device's state ('local', uploaded with force) or take the
    // account's ('remote', returned so the app can show it).
    async resolve(choice) {
      if (choice === 'local') {
        forceNext = true; setStatus('saving');
        if (!pending) pending = unsent;
        await store.flush();
        return null;
      }
      const remote = await withTimeout(server.getState(), cloudTimeoutMs);
      const s = remote?.state ? migrate(remote.state) : defaultState();
      pending = null; unsent = null; forceNext = false;
      writeLocal(s, { dirty: false, newBase: remote?.updatedAt ?? null });
      setStatus('ok');
      return s;
    },
    async saveThumb(id, dataUrl) {
      if (store.mode === 'cloud') {
        set(THUMB(id), dataUrl);
        try { await server.putThumb(id, dataUrl); }
        catch { set(KEY_THUMBQ, JSON.stringify([...new Set([...thumbQueue(), id])])); }
        return;
      }
      if (store.mode === 'db') {
        try { await db.doc(`data/users/${userId}/thumb_${id}`).set({ dataUrl }); return; } catch { /* fall through */ }
      }
      set(THUMB(id), dataUrl);
    },
    async loadThumb(id) {
      if (store.mode === 'cloud') {
        const v = get(THUMB(id));
        if (v) return v;
        try { const r = await server.getThumb(id); if (r) set(THUMB(id), r); return r ?? null; } catch { return null; }
      }
      if (store.mode === 'db') {
        try { const s = await db.doc(`data/users/${userId}/thumb_${id}`).get(); if (s.exists) return s.data().dataUrl; } catch { /* fall through */ }
      }
      return get(THUMB(id));
    },
  };
  return store;
}
