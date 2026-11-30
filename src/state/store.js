import { defaultState, migrate } from './schema.js';

const KEY = 'paukbar:v1';
const THUMB = id => `paukbar:thumb:${id}`;
function withTimeout(p, ms) {
  let t;
  return Promise.race([p, new Promise((_, rej) => { t = setTimeout(() => rej({ code: 'timeout' }), ms); })]).finally(() => clearTimeout(t));
}

// Persistence: per-viewer db subtree when available, localStorage mirror/fallback, else memory.
export function createStore({ db, userId, local, debounceMs = 500 }) {
  const useDb = !!(db && userId);
  const statePath = useDb ? `data/users/${userId}/state` : null;
  let pending = null, timer = null, chain = Promise.resolve();

  const store = {
    mode: useDb ? 'db' : local ? 'local' : 'memory',
    async load() {
      let fromLocal = null;
      try { const raw = local?.getItem(KEY); if (raw) fromLocal = JSON.parse(raw); } catch { fromLocal = null; }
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
    save(state) {
      pending = state;
      clearTimeout(timer);
      timer = setTimeout(() => store.flush(), debounceMs);
    },
    flush() {
      clearTimeout(timer);
      const state = pending;
      pending = null;
      if (!state) return chain;
      chain = chain.then(async () => {
        try { local?.setItem(KEY, JSON.stringify(state)); } catch { /* storage full or blocked */ }
        if (store.mode === 'db') {
          try { await db.doc(statePath).set({ state, updatedAt: new Date().toISOString() }); }
          catch { store.mode = local ? 'local' : 'memory'; }
        }
      });
      return chain;
    },
    async saveThumb(id, dataUrl) {
      if (store.mode === 'db') {
        try { await db.doc(`data/users/${userId}/thumb_${id}`).set({ dataUrl }); return; } catch { /* fall through */ }
      }
      try { local?.setItem(THUMB(id), dataUrl); } catch { /* ignore */ }
    },
    async loadThumb(id) {
      if (store.mode === 'db') {
        try { const s = await db.doc(`data/users/${userId}/thumb_${id}`).get(); if (s.exists) return s.data().dataUrl; } catch { /* fall through */ }
      }
      try { return local?.getItem(THUMB(id)) ?? null; } catch { return null; }
    },
  };
  return store;
}
