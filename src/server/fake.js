// In-memory stand-in for the Paukbar server. Mirrors the rules of supabase/schema.sql
// (first 3 notes need approval, 3 reports hide a note, banned users cannot post) so unit
// and e2e tests can run without a network. The login code is always 123456.
import { getTopic } from '../content/catalog.js';
import { defaultState } from '../state/schema.js';

const APPROVALS_NEEDED = 3;
const REPORTS_TO_HIDE = 3;

const fail = code => { const e = new Error(code); e.code = code; throw e; };
const wait = ms => new Promise(r => setTimeout(r, ms));
async function toDataUrl(blob) {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return `data:${blob.type || 'image/jpeg'};base64,${btoa(bin)}`;
}

// Test switches: signedIn (email with a saved session), seedXp (new accounts start with progress).
export function createFakeServer({ latencyMs = 0, offline = false, signedIn = null, seedXp = 0 } = {}) {
  const users = new Map(); // email -> user
  const zettel = new Map(); // id -> note
  let current = null; // email
  let n = 0;
  let lastT = 0;
  const nextTs = () => { lastT = Math.max(Date.now(), lastT + 1); return new Date(lastT).toISOString(); };
  const newUser = email => {
    if (!users.has(email)) users.set(email, { userId: `u${++n}`, email, isAdmin: false, banned: false, approvedCount: 0, newsletter: false, state: null, updatedAt: null, lastActive: Date.now(), thumbs: new Map() });
    return users.get(email);
  };
  const me = () => (current ? users.get(current) : null);
  const need = () => me() || fail('not_signed_in');
  const admin = () => { const u = need(); if (!u.isAdmin) fail('forbidden'); return u; };
  const byId = id => [...users.values()].find(u => u.userId === id);
  const note = (z, viewer) => ({ id: z.id, title: z.title, subjectId: z.subjectId, imageUrl: z.imageUrl, status: z.status, mine: !!viewer && z.owner === viewer.userId, createdAt: z.createdAt });

  const api = {
    async sendCode(email) { if (!/^\S+@\S+\.\S+$/.test(email)) fail('bad_email'); },
    async verifyCode(email, code) {
      if (String(code).trim() !== '123456') fail('bad_code');
      const fresh = !users.has(email.trim().toLowerCase());
      const u = newUser(email.trim().toLowerCase());
      if (fresh && seedXp) { const st = defaultState(); st.profile = { ...st.profile, onboarded: true, name: 'Alex', subjects: ['mathe'], degree: 'fachabi', track: 'wirtschaft', grade: 12 }; st.xp = seedXp; st.tourDone = true; u.state = st; u.updatedAt = nextTs(); }
      current = u.email;
      return { userId: u.userId, email: u.email };
    },
    async currentUser() { const u = me(); return u ? { userId: u.userId, email: u.email } : null; },
    async signOut() { current = null; },
    async deleteAccount() {
      const u = need();
      for (const [id, z] of zettel) if (z.owner === u.userId) zettel.delete(id);
      users.delete(u.email);
      current = null;
    },
    async getProfile() { const u = need(); return { newsletter: u.newsletter, isAdmin: u.isAdmin, banned: u.banned, approvedCount: u.approvedCount }; },
    async setNewsletter(on) { need().newsletter = !!on; },
    async getState() { const u = need(); return u.state ? { state: structuredClone(u.state), updatedAt: u.updatedAt } : null; },
    // Like the put_state RPC: refuse when someone saved since `base`, unless forced.
    async putState(state, { base = null, force = false } = {}) {
      const u = need();
      if (u.state && !force && (base == null || base !== u.updatedAt)) return { conflict: true, updatedAt: u.updatedAt };
      u.state = structuredClone(state); u.updatedAt = nextTs(); u.lastActive = Date.now();
      return { conflict: false, updatedAt: u.updatedAt };
    },
    async getThumb(id) { return need().thumbs.get(id) ?? null; },
    async putThumb(id, dataUrl) { need().thumbs.set(id, dataUrl); },

    async listZettel({ subjectId } = {}) {
      const u = me();
      return [...zettel.values()]
        .filter(z => z.status === 'visible' || (u && z.owner === u.userId))
        .filter(z => !subjectId || z.subjectId === subjectId)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .map(z => note(z, u));
    },
    async uploadZettel({ title, subjectId, blob }) {
      const u = need();
      if (u.banned) fail('banned');
      const id = `z${++n}`;
      const status = u.approvedCount >= APPROVALS_NEEDED ? 'visible' : 'pending';
      zettel.set(id, { id, owner: u.userId, title: String(title).slice(0, 80), subjectId, imageUrl: await toDataUrl(blob), status, reporters: new Set(), createdAt: new Date(Date.now() + n).toISOString() });
      return { id, status };
    },
    async reportZettel(id) {
      const u = need();
      const z = zettel.get(id) || fail('not_found');
      z.reporters.add(u.userId);
      if (z.reporters.size >= REPORTS_TO_HIDE && z.status === 'visible') z.status = 'hidden';
    },
    async deleteZettel(id) {
      const u = need();
      const z = zettel.get(id) || fail('not_found');
      if (z.owner !== u.userId) fail('forbidden');
      zettel.delete(id);
    },

    async adminStats() {
      admin();
      const all = [...users.values()];
      const week = Date.now() - 7 * 864e5;
      const bySubject = {};
      let quizTotal = 0;
      for (const u of all) for (const id of Object.keys(u.state?.progress || {})) {
        quizTotal++;
        const s = getTopic(id)?.subject.id;
        if (s) bySubject[s] = (bySubject[s] || 0) + 1;
      }
      return {
        users: all.length,
        active7: all.filter(u => u.lastActive >= week).length,
        xpTotal: all.reduce((sum, u) => sum + (u.state?.xp || 0), 0),
        quizTotal,
        topSubjects: Object.entries(bySubject).map(([subjectId, count]) => ({ subjectId, n: count })).sort((a, b) => b.n - a.n).slice(0, 5),
      };
    },
    async adminPending() {
      admin();
      return [...zettel.values()].filter(z => z.status !== 'visible').map(z => ({ ...note(z, null), ownerId: z.owner, reports: z.reporters.size }));
    },
    async adminSetStatus(id, status) {
      admin();
      const z = zettel.get(id) || fail('not_found');
      if (z.status === 'pending' && status === 'visible') { const o = byId(z.owner); if (o) o.approvedCount++; }
      if (status === 'visible') z.reporters.clear();
      z.status = status;
    },
    async adminDelete(id) { admin(); zettel.delete(id); },
    async adminBan(userId, banned) { admin(); const u = byId(userId) || fail('not_found'); u.banned = !!banned; },
    async adminNewsletterList() { admin(); return [...users.values()].filter(u => u.newsletter).map(u => u.email); },
  };

  // Every call: optional latency, then fail when offline.
  const server = {};
  // currentUser reads the saved session like supabase-js does, so it also works offline.
  for (const [name, fn] of Object.entries(api)) server[name] = async (...args) => { if (latencyMs) await wait(latencyMs); if (server._offline && name !== 'currentUser') fail('offline'); return fn(...args); };
  server._offline = offline;
  server._makeAdmin = email => { newUser(email).isAdmin = true; };
  server._as = async email => { newUser(email); current = email; };
  if (signedIn) { newUser(signedIn); current = signedIn; }
  return server;
}
