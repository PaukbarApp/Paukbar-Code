import { defaultState, migrate } from './schema.js';

const KEY = 'paukbar:v1';
const KEY_AT = 'paukbar:v1:at'; // when the phone copy was last written (compared with the account's updatedAt)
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
export function createStore({ db, userId, local, server, debounceMs = 500, cloudTimeoutMs = 8000 }) {
  const useDb = !!(db && userId);
  const statePath = useDb ? `data/users/${userId}/state` : null;
  let pending = null, unsent = null, timer = null, chain = Promise.resolve();
  const listeners = new Set();
  const setStatus = s => { store.syncStatus = s; listeners.forEach(fn => fn(s)); };
  const writeLocal = (state, at = new Date().toISOString()) => {
    try { local?.setItem(KEY, JSON.stringify(state)); local?.setItem(KEY_AT, at); } catch { /* storage full or blocked */ }
  };

  const store = {
    mode: server ? 'cloud' : useDb ? 'db' : local ? 'local' : 'memory',
    syncStatus: 'ok',
    onStatus(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    async load({ prefer } = {}) {
      let fromLocal = null, localAt = null;
      try { const raw = local?.getItem(KEY); if (raw) fromLocal = JSON.parse(raw); localAt = local?.getItem(KEY_AT) || null; } catch { fromLocal = null; }
      if (store.mode === 'cloud') {
        try {
          const remote = await withTimeout(server.getState(), cloudTimeoutMs);
          setStatus('ok');
          const useRemote = remote?.state && prefer !== 'local' && (prefer === 'remote' || !fromLocal || !localAt || remote.updatedAt >= localAt);
          if (useRemote) {
            const s = migrate(remote.state);
            writeLocal(s, remote.updatedAt);
            return s;
          }
          pending = fromLocal ? migrate(fromLocal) : defaultState();
          return pending;
        } catch {
          setStatus('offline');
          return fromLocal ? migrate(fromLocal) : defaultState();
        }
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
      return fromLocal ? migrate(fromLocal) : defaultState();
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
        writeLocal(state);
        if (store.mode === 'cloud') {
          setStatus('saving');
          try { await withTimeout(server.putState(state), cloudTimeoutMs); unsent = null; setStatus('ok'); }
          catch { unsent = state; setStatus('offline'); }
        }
        if (store.mode === 'db') {
          try { await db.doc(statePath).set({ state, updatedAt: new Date().toISOString() }); }
          catch { store.mode = local ? 'local' : 'memory'; }
        }
      });
      return chain;
    },
    async saveThumb(id, dataUrl) {
      if (store.mode === 'cloud') {
        try { local?.setItem(THUMB(id), dataUrl); } catch { /* ignore */ }
        try { await server.putThumb(id, dataUrl); } catch { /* phone copy stays */ }
        return;
      }
      if (store.mode === 'db') {
        try { await db.doc(`data/users/${userId}/thumb_${id}`).set({ dataUrl }); return; } catch { /* fall through */ }
      }
      try { local?.setItem(THUMB(id), dataUrl); } catch { /* ignore */ }
    },
    async loadThumb(id) {
      if (store.mode === 'cloud') {
        try { const v = local?.getItem(THUMB(id)); if (v) return v; } catch { /* ignore */ }
        try { const v = await server.getThumb(id); if (v) { try { local?.setItem(THUMB(id), v); } catch { /* ignore */ } } return v ?? null; } catch { return null; }
      }
      if (store.mode === 'db') {
        try { const s = await db.doc(`data/users/${userId}/thumb_${id}`).get(); if (s.exists) return s.data().dataUrl; } catch { /* fall through */ }
      }
      try { return local?.getItem(THUMB(id)) ?? null; } catch { return null; }
    },
  };
  return store;
}
