// In-memory stand-in for the Paukbar server. Mirrors the rules of supabase/schema.sql (Börse: one central
// exchange, classes only sort; first 2 approvals checked; 3 reports hide an entry; trash; banned users cannot
// upload) so unit and e2e tests can run without a network. The login code is always 123456.
import { getTopic } from '../content/catalog.js';
import { defaultState } from '../state/schema.js';
import { todayKey, weekOf } from '../logic/dates.js';
import { duelPoints } from '../logic/duel.js';
import { createDuelGame } from '../logic/duelGame.js';
import { peerLook } from '../logic/pass.js';
import { uploadError, LIMITS, PAGE_SIZE } from '../logic/boerse.js';

const REPORTS_TO_HIDE = 3;
const COHORT_RE = /^(fachabi|abi)-[a-z]{2,20}-1[0-3]$/;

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
  const zettel = new Map(); // id -> Börse entry (like table zettel)
  const moderation = { mode: 'erste', firstN: 2 };
  const classes = new Map(); // id -> { id, code, name }
  let classEntries = []; // { classId, author, ref, ... }
  const duels = new Map(); // id -> duel (like supabase/klasse.sql)
  const topics = new Map(); // realtime channel name -> Set of subscribers
  const timetables = new Map(); // classId -> timetable (like class_timetable)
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
  // Börse: same read rule as can_read_zettel (no class condition; old entries readable without login).
  const canRead = (z, u) => !!u?.isAdmin || (!!u && z.owner === u.userId && z.status !== 'uploading') || (z.status === 'visible' && (!!u || z.legacy));
  const boerseOut = (z, u) => ({
    id: z.id, title: z.title, description: z.description || '', subjectId: z.subjectId, category: z.category, kind: z.kind, cohorts: [...z.cohorts],
    status: z.status, mine: !!u && z.owner === u.userId, createdAt: z.createdAt, helpful: z.votes.size, iVoted: !!u && z.votes.has(u.userId), iSaved: !!u && z.saves.has(u.userId),
    pageCount: z.pageCount, fileName: z.fileName || null, fileSize: z.fileSize || null, legacy: !!z.legacy, thumbUrl: z.thumb || z.pages?.[0] || null,
    rejectReason: u && (z.owner === u.userId || u.isAdmin) ? z.rejectReason || null : null, deletedByAdmin: !!z.deletedByAdmin, available: true,
  });
  const entry = id => zettel.get(id) || fail('not_found');
  const startStatus = u => (moderation.mode === 'aus' ? 'visible' : moderation.mode === 'alle' ? 'pending' : u.approvedCount >= moderation.firstN ? 'visible' : 'pending');
  const trash = (z, by, admin) => { if (z.status !== 'deleted') Object.assign(z, { prevStatus: z.status, status: 'deleted', deletedBy: by, deletedByAdmin: admin }); };
  const restore = z => Object.assign(z, { status: z.prevStatus === 'visible' ? 'visible' : 'pending', prevStatus: null, deletedBy: null, deletedByAdmin: false });
  const startsWith = async (blob, bytes) => { const b = new Uint8Array(await blob.slice(0, 8).arrayBuffer()); return bytes.every((x, i) => b[i] === x); };

  const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const myClass = () => { const u = me(); return u?.classId ? classes.get(u.classId) : null; };
  const weekXp = u => { const today = todayKey(); return weekOf(today).filter(d => d <= today).reduce((a, d) => a + (u.state?.log?.[d]?.xp || 0), 0); };
  const monday = () => { const [y, m, d] = weekOf(todayKey())[0].split('-').map(Number); return new Date(y, m - 1, d).getTime(); };
  const weekWins = u => [...duels.values()].filter(d => d.classId === u.classId && d.status === 'done' && d.winner === u.userId && d.endedAt >= monday()).length;
  const nameOf = id => (byId(id)?.state?.profile?.name || '').trim() || 'Ohne Namen';
  const DUEL_MAX_AGE = 15 * 60000;
  const expireDuels = () => { for (const d of duels.values()) if ((d.status === 'lobby' || d.status === 'running') && Date.now() - (d.startedAt || d.createdAt) > DUEL_MAX_AGE) Object.assign(d, { status: 'cancelled', endedAt: Date.now(), endedReason: 'expired' }); };
  const myDuel = (u, id) => { expireDuels(); const d = duels.get(id); if (!d || (u.userId !== d.host && u.userId !== d.guest)) fail('forbidden'); return d; };
  const points = (d, uid) => [...d.answers.values()].filter(a => a.userId === uid).reduce((x, a) => x + a.points, 0);
  const duelOut = (d, u) => {
    const other = u.userId === d.host ? d.guest : d.host;
    const answers = [...d.answers.values()].sort((a, b) => a.idx - b.idx || a.at - b.at);
    return {
      id: d.id, status: d.status, settings: structuredClone(d.settings), questions: structuredClone(d.questions), curIdx: d.curIdx,
      role: u.userId === d.host ? 'host' : 'guest', hostName: nameOf(d.host), guestName: d.guest ? nameOf(d.guest) : null,
      answers: answers.map(a => ({ idx: a.idx, who: a.userId === u.userId ? 'me' : 'them', correct: a.correct, points: a.points })),
      totals: { me: points(d, u.userId), them: other ? points(d, other) : 0 },
      result: d.status !== 'done' ? null : d.winner == null ? 'tie' : d.winner === u.userId ? 'win' : 'loss',
      endedReason: d.endedReason || null,
    };
  };
  const end = (d, patch) => Object.assign(d, { endedAt: Date.now() }, patch);
  // Like can_use_topic(): class:<my class>, duel:<id> for host and guest.
  const canUse = (u, name) => {
    const [kind, id] = String(name).split(':');
    if (!u || !id) return false;
    if (kind === 'class') return u.classId === id;
    if (kind === 'duel') { const d = duels.get(id); return !!d && (d.host === u.userId || d.guest === u.userId); }
    return false;
  };
  const classOut = c => ({ id: c.id, code: c.code, name: c.name });
  const entryOut = (e, viewer) => ({ id: e.id, ref: e.ref, kind: e.kind, subjectId: e.subjectId, subjectName: e.subjectName, subjectColor: e.subjectColor, title: e.title, date: e.date, time: e.time, topicIds: [...e.topicIds], mine: e.author === viewer.userId });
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
      for (const [id, d] of duels) { if (d.host === u.userId) duels.delete(id); else if (d.guest === u.userId) d.guest = null; }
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

    // Börse (like supabase/schema.sql: list_boerse, svc_* upload, stars, saving, trash).
    async listBoerse({ subjectId = null, category = null, cohort = null, sort = 'new', offset = 0 } = {}) {
      const u = me();
      const all = [...zettel.values()]
        .filter(z => z.status === 'visible' && canRead(z, u))
        .filter(z => (!subjectId || z.subjectId === subjectId) && (!category || z.category === category) && (!cohort || !z.cohorts.length || z.cohorts.includes(cohort)))
        .sort((a, b) => (sort === 'helpful' ? b.votes.size - a.votes.size : 0) || b.createdAt.localeCompare(a.createdAt));
      return { items: all.slice(offset, offset + PAGE_SIZE).map(z => boerseOut(z, u)), more: all.length > offset + PAGE_SIZE };
    },
    async myEntries() {
      const u = need();
      return [...zettel.values()].filter(z => z.owner === u.userId && z.status !== 'uploading').sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map(z => boerseOut(z, u));
    },
    async savedEntries() {
      const u = need();
      return [...zettel.values()].filter(z => z.saves.has(u.userId)).map(z => (z.status === 'visible' && canRead(z, u)
        ? boerseOut(z, u)
        : { ...boerseOut(z, u), available: false, thumbUrl: null }));
    },
    async entryFiles(e) {
      const z = entry(e.id);
      if (!canRead(z, me())) fail('forbidden');
      return z.kind === 'pdf' ? { pdf: z.pdf } : { pages: [...z.pages] };
    },
    async uploadEntry({ title, description = '', subjectId, category, cohorts = [], pdf = null, fileName = null, images = [], thumb, pageCount = 0, onProgress } = {}) {
      const u = need();
      if (u.banned) fail('banned');
      const problem = uploadError({ title, subjectId, category, cohorts, description, images: pdf ? 0 : images.length, pdfBytes: pdf ? Math.max(1, pdf.size) : 0, pdfPages: pageCount });
      if (problem === 'too_big' || problem === 'too_many_pages') fail(problem);
      if (problem || cohorts.some(c => !COHORT_RE.test(c)) || new Set(cohorts).size !== cohorts.length) fail('bad_meta');
      if (pdf && !(await startsWith(pdf, [0x25, 0x50, 0x44, 0x46, 0x2d]))) fail('bad_pdf'); // %PDF-
      for (const b of [...(pdf ? [] : images), thumb]) if (!b || !(await startsWith(b, [0xff, 0xd8, 0xff]))) fail('bad_image');
      onProgress?.(1);
      const id = `z${++n}`;
      zettel.set(id, {
        id, owner: u.userId, title: String(title).trim().slice(0, LIMITS.title), description: String(description || '').trim(), subjectId, category, cohorts: [...cohorts],
        kind: pdf ? 'pdf' : 'images', pdf, fileName: pdf ? fileName : null, fileSize: pdf ? pdf.size : images.reduce((x, b) => x + b.size, 0),
        pages: pdf ? null : await Promise.all(images.map(toDataUrl)), thumb: await toDataUrl(thumb), pageCount: pdf ? pageCount : images.length,
        status: startStatus(u), votes: new Set(), saves: new Set(), reporters: new Map(), createdAt: nextTs(),
      });
      return { id, status: zettel.get(id).status };
    },
    async toggleHelpful(id) {
      const u = need(), z = entry(id);
      if (z.owner === u.userId) fail('forbidden');
      if (z.status !== 'visible' || !canRead(z, u)) fail('not_found');
      const on = !z.votes.delete(u.userId);
      if (on) z.votes.add(u.userId);
      return { on, count: z.votes.size };
    },
    async toggleSaved(id) {
      const u = need(), z = entry(id);
      if (z.saves.delete(u.userId)) return { on: false };
      if (z.status !== 'visible' || !canRead(z, u)) fail('not_found');
      z.saves.add(u.userId);
      return { on: true };
    },
    async reportEntry(id, reason = '') {
      const u = need(), z = entry(id);
      if (z.owner === u.userId) fail('forbidden');
      if (z.status !== 'visible' || !canRead(z, u)) fail('not_found');
      if (!z.reporters.has(u.userId)) z.reporters.set(u.userId, String(reason || '').trim().slice(0, LIMITS.report) || null);
      if (z.reporters.size >= REPORTS_TO_HIDE) z.status = 'hidden';
    },
    async updateEntry(id, { title, description = '', subjectId, category, cohorts = [] }) {
      const u = need(), z = entry(id);
      if (z.owner !== u.userId) fail('forbidden');
      if (uploadError({ title, subjectId, category, cohorts, description, images: 1 }) || cohorts.some(c => !COHORT_RE.test(c))) fail('bad_meta');
      Object.assign(z, { title: String(title).trim(), description: String(description || '').trim(), subjectId, category, cohorts: [...cohorts] });
    },
    async deleteEntry(id) {
      const u = need(), z = entry(id);
      if (z.owner !== u.userId) fail('forbidden');
      if (z.legacy) { zettel.delete(id); return { final: true }; }
      trash(z, u.userId, false);
      return { final: false };
    },
    async restoreEntry(id) {
      const u = need(), z = entry(id);
      if (z.status !== 'deleted') fail('not_found');
      if (z.owner !== u.userId || z.deletedByAdmin) fail('forbidden');
      restore(z);
    },

    // Classes (like supabase/klasse.sql): one per person, code PREFIX-XXX, last one out closes it.
    async createClass(name) {
      const u = need();
      if (u.classId) fail('already_in_class');
      const prefix = String(name || '').replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 5) || 'KLASSE';
      let code;
      do { code = `${prefix}-${[0, 1, 2, 3, 4].map(() => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join('')}`; } while ([...classes.values()].some(c => c.code === code));
      const c = { id: `c${++n}`, code, name: String(name).trim().slice(0, 40) };
      classes.set(c.id, c); u.classId = c.id;
      return classOut(c);
    },
    async joinClass(input) {
      const u = need();
      const n = String(input || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
      const wanted = n.length >= 6 ? `${n.slice(0, -5)}-${n.slice(-5)}` : '';
      if (u.classId) { // like the SQL: no hint whether another code exists
        const own = classes.get(u.classId);
        if (own?.code === wanted) return classOut(own);
        fail('already_in_class');
      }
      const c = [...classes.values()].find(x => x.code === wanted);
      if (!c) fail('bad_code');
      u.classId = c.id;
      return classOut(c);
    },
    async leaveClass() {
      const u = need();
      const cid = u.classId;
      if (!cid) return;
      for (const d of duels.values()) if ((d.status === 'lobby' || d.status === 'running') && (d.host === u.userId || d.guest === u.userId)) end(d, { status: 'cancelled', endedReason: 'left' });
      u.classId = null;
      classEntries = classEntries.filter(e => !(e.classId === cid && e.author === u.userId));
      if (![...users.values()].some(x => x.classId === cid)) { classes.delete(cid); timetables.delete(cid); classEntries = classEntries.filter(e => e.classId !== cid); }
    },
    async classOverview() {
      const u = need();
      const c = myClass();
      if (!c) return null;
      const members = [...users.values()].filter(x => x.classId === c.id)
        .map(x => ({ name: (x.state?.profile?.name || '').trim() || 'Ohne Namen', weekXp: weekXp(x), weekWins: weekWins(x), me: x.userId === u.userId, look: peerLook(x.state?.profile?.look || {}) }))
        .sort((a, b) => b.weekXp - a.weekXp || a.name.localeCompare(b.name));
      return { class: classOut(c), members };
    },
    async listClassEntries() {
      const u = need();
      return classEntries.filter(e => e.classId === u.classId).sort((a, b) => a.date.localeCompare(b.date)).map(e => entryOut(e, u));
    },
    async shareEntry(entry, subject = {}) {
      const u = need();
      if (!u.classId) fail('no_class');
      const row = { classId: u.classId, author: u.userId, ref: entry.id, kind: entry.kind, subjectId: entry.subjectId || null, subjectName: subject.name || null, subjectColor: subject.color || null, title: String(entry.title).slice(0, 120), date: entry.date, time: entry.time || null, topicIds: [...(entry.topicIds || [])] };
      const i = classEntries.findIndex(e => e.classId === u.classId && e.author === u.userId && e.ref === entry.id);
      if (i >= 0) classEntries[i] = { ...classEntries[i], ...row }; else classEntries.push({ id: `ce${++n}`, ...row });
    },
    async unshareEntry(ref) {
      const u = need();
      classEntries = classEntries.filter(e => !(e.author === u.userId && e.ref === ref));
    },

    // Class timetable (like class_timetable in supabase/klasse.sql): every member may change it.
    async getTimetable() {
      const u = need();
      const t = u.classId && timetables.get(u.classId);
      return t ? { ...structuredClone(t.tt), updatedBy: nameOf(t.by), updatedAt: t.at } : null;
    },
    async saveTimetable(tt = {}, base = null) {
      const u = need();
      if (!u.classId) fail('no_class');
      const ok = ['normal', 'ab'].includes(tt.mode) && Array.isArray(tt.periods) && tt.periods.length <= 12 && tt.cells && typeof tt.cells === 'object' && JSON.stringify(tt.cells).length < 16000;
      if (!ok) fail('bad_timetable');
      const cur = timetables.get(u.classId);
      if (cur && cur.at !== base) fail('timetable_changed'); // the screen loaded an older plan
      const at = nextTs();
      timetables.set(u.classId, { tt: { mode: tt.mode, anchor: tt.mode === 'ab' ? tt.anchor || null : null, periods: structuredClone(tt.periods), cells: structuredClone(tt.cells) }, by: u.userId, at });
      return { updatedAt: at };
    },

    // Duels (like supabase/klasse.sql).
    async createDuel({ settings = {}, questions } = {}) {
      const u = need();
      if (!u.classId) fail('no_class');
      const ok = Array.isArray(questions) && questions.length >= 1 && questions.length <= 15 && questions.every(q => typeof q?.topicId === 'string' && q.topicId.length >= 1 && q.topicId.length <= 40 && Number.isInteger(q.qi) && q.qi >= 0 && q.qi < 100);
      if (!ok) fail('bad_duel');
      expireDuels();
      for (const d of duels.values()) if (d.host === u.userId && d.status === 'lobby') end(d, { status: 'cancelled', endedReason: 'replaced' });
      const id = `d${++n}`;
      const clean = {
        scope: settings.scope ?? null, id: settings.id ?? null, label: String(settings.label ?? '').slice(0, 60),
        count: Number.isInteger(settings.count) ? settings.count : null, level: ['leicht', 'mittel', 'schwer'].includes(settings.level) ? settings.level : 'mittel', build: settings.build ?? null,
      };
      duels.set(id, { id, classId: u.classId, host: u.userId, guest: null, status: 'lobby', settings: clean, questions: questions.map(({ topicId, qi }) => ({ topicId, qi })), curIdx: -1, winner: null, endedReason: null, createdAt: Date.now(), startedAt: null, endedAt: null, answers: new Map() });
      return id;
    },
    async joinDuel(id) {
      const u = need();
      expireDuels();
      const d = duels.get(id) || fail('duel_over');
      if (d.classId !== u.classId) fail('not_your_class');
      if (d.host === u.userId || d.guest === u.userId) return duelOut(d, u);
      if (d.status !== 'lobby') fail('duel_over');
      if (d.guest) fail('duel_taken');
      d.guest = u.userId;
      return duelOut(d, u);
    },
    async duelState(id) { const u = need(); return duelOut(myDuel(u, id), u); },
    async startDuel(id) {
      const u = need();
      const d = myDuel(u, id);
      if (d.host !== u.userId) fail('forbidden');
      if (d.status === 'running') return;
      if (d.status !== 'lobby') fail('duel_over');
      if (!d.guest) fail('no_guest');
      Object.assign(d, { status: 'running', startedAt: Date.now(), curIdx: 0 });
    },
    async setQuestion(id, idx) {
      const u = need();
      const d = myDuel(u, id);
      if (d.host !== u.userId) fail('forbidden');
      if (d.status !== 'running') fail('duel_over');
      if (idx <= d.curIdx) return;
      if (idx !== d.curIdx + 1 || idx >= d.questions.length) fail('bad_idx');
      d.curIdx = idx;
    },
    async submitAnswer(id, idx, correct, ms) {
      const u = need();
      const d = myDuel(u, id);
      if (d.status !== 'running') fail('duel_over');
      if (idx !== d.curIdx) fail('bad_idx');
      const key = `${u.userId}#${idx}`;
      const t = Math.min(Math.max(Number.isFinite(ms) ? Math.round(ms) : 20000, 0), 20000);
      if (!d.answers.has(key)) d.answers.set(key, { userId: u.userId, idx, correct: !!correct, ms: t, points: duelPoints(!!correct, t), at: Date.now() + d.answers.size / 1000 });
      return { count: [...d.answers.values()].filter(a => a.idx === idx).length };
    },
    async finishDuel(id, reason = 'normal') {
      const u = need();
      const d = myDuel(u, id);
      if (d.status === 'running') {
        const hp = points(d, d.host), gp = points(d, d.guest);
        end(d, { status: 'done', endedReason: reason === 'gone' ? 'gone' : 'normal', winner: hp > gp ? d.host : gp > hp ? d.guest : null });
      } else if (d.status === 'lobby') end(d, { status: 'cancelled', endedReason: 'cancelled' });
      return duelOut(d, u);
    },
    async cancelDuel(id) {
      const u = need();
      const d = myDuel(u, id);
      if (d.status === 'lobby') { if (d.host === u.userId) end(d, { status: 'cancelled', endedReason: 'cancelled' }); else d.guest = null; }
      else if (d.status === 'running') end(d, { status: 'done', endedReason: 'forfeit', winner: d.host === u.userId ? d.guest : d.host });
    },
    async classDuels() {
      const u = need();
      if (!u.classId) return null;
      expireDuels();
      const mine = [...duels.values()].filter(d => d.classId === u.classId);
      return {
        open: mine.filter(d => d.status === 'lobby' && !d.guest && d.host !== u.userId).sort((a, b) => b.createdAt - a.createdAt).map(d => ({ id: d.id, hostName: nameOf(d.host), settings: structuredClone(d.settings) })),
        recent: mine.filter(d => d.status === 'done' && (d.host === u.userId || d.guest === u.userId)).sort((a, b) => b.endedAt - a.endedAt).slice(0, 5).map(d => {
          const other = d.host === u.userId ? d.guest : d.host;
          return { id: d.id, opponent: nameOf(other), mine: points(d, u.userId), theirs: other ? points(d, other) : 0, result: d.winner == null ? 'tie' : d.winner === u.userId ? 'win' : 'loss', endedAt: new Date(d.endedAt).toISOString() };
        }),
      };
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
    async adminQueue(tab) {
      admin();
      const st = { pending: 'pending', recheck: 'hidden', rejected: 'rejected', trash: 'deleted' }[tab] || fail('bad_meta');
      return [...zettel.values()].filter(z => z.status === st).map(z => ({
        ...boerseOut(z, me()), ownerId: z.owner, ownerName: nameOf(z.owner), reports: z.reporters.size, reportReasons: [...z.reporters.values()].filter(Boolean),
      }));
    },
    async adminModerate(id, action, reason = '') {
      admin();
      const why = String(reason || '').trim();
      if ((action === 'reject' || action === 'remove') && !why) fail('reason_required');
      const z = entry(id);
      if (action === 'approve') {
        if (z.status === 'pending') { const o = byId(z.owner); if (o) o.approvedCount++; }
        z.reporters.clear(); Object.assign(z, { status: 'visible', rejectReason: null });
      } else if (action === 'reject') Object.assign(z, { status: 'rejected', rejectReason: why });
      else if (action === 'recheck') z.status = 'hidden';
      else if (action === 'remove') { if (z.legacy) zettel.delete(id); else trash(z, me().userId, true); }
      else if (action === 'restore') { if (z.status !== 'deleted') fail('not_found'); restore(z); }
      else if (action === 'purge') zettel.delete(id);
      else fail('bad_meta');
    },
    async adminSetCohorts(id, cohorts) { admin(); const z = entry(id); if (cohorts.length > 3 || cohorts.some(c => !COHORT_RE.test(c))) fail('bad_meta'); z.cohorts = [...cohorts]; },
    async adminModeration() { admin(); return { ...moderation }; },
    async adminSetModeration(mode, firstN) { admin(); if (!['aus', 'erste', 'alle'].includes(mode) || !(firstN >= 1 && firstN <= 20)) fail('bad_meta'); Object.assign(moderation, { mode, firstN }); },
    async adminOpenCount() { admin(); return [...zettel.values()].filter(z => z.status === 'pending' || z.status === 'hidden').length; },
    async adminStorage() {
      admin();
      const all = [...zettel.values()];
      return { totalBytes: all.reduce((x, z) => x + (z.fileSize || 0), 0), trashBytes: all.filter(z => z.status === 'deleted').reduce((x, z) => x + (z.fileSize || 0), 0) };
    },
    async adminEmptyTrash() { admin(); let k = 0; for (const [id, z] of zettel) if (z.status === 'deleted') { zettel.delete(id); k++; } return k; },
    async adminCleanup() { admin(); return { deleted: 0 }; },
    async adminBan(userId, banned) { admin(); const u = byId(userId) || fail('not_found'); u.banned = !!banned; },
    async adminNewsletterList() { admin(); return [...users.values()].filter(u => u.newsletter).map(u => u.email); },
  };

  // Every call: optional latency, then fail when offline.
  const server = {};
  // currentUser reads the saved session like supabase-js does, so it also works offline.
  for (const [name, fn] of Object.entries(api)) server[name] = async (...args) => { if (latencyMs) await wait(latencyMs); if (server._offline && name !== 'currentUser') fail('offline'); return fn(...args); };
  server._offline = offline;
  // Realtime stand-in: broadcast to the other subscribers (not back to me), presence = everyone with meta.
  const channelFor = u => (name, { key, meta = null, onMessage, onPresence, onStatus } = {}) => {
    if (!canUse(u, name)) fail('forbidden');
    const subs = topics.get(name) || new Set();
    topics.set(name, subs);
    const me = { key, meta, onMessage, onPresence };
    const later = fn => setTimeout(fn, latencyMs);
    const presence = () => { const list = [...subs].filter(x => x.meta).map(x => ({ key: x.key, ...x.meta })); for (const x of subs) later(() => x.onPresence?.(structuredClone(list))); };
    subs.add(me);
    later(() => onStatus?.('SUBSCRIBED'));
    presence();
    return {
      send(msg) { if (server._offline || !subs.has(me)) return; for (const x of subs) if (x !== me) later(() => { if (subs.has(x)) x.onMessage?.(structuredClone(msg)); }); },
      leave() { if (subs.delete(me)) presence(); },
      track(meta) { if (!subs.has(me)) return; me.meta = meta; presence(); },
    };
  };
  server.channel = (name, opts) => channelFor(me())(name, opts);
  // Test helper: the same server seen by another user (e.g. a classmate or a bot), independent of who is signed in.
  server._view = email => {
    const u = newUser(email);
    const view = { channel: (name, opts) => channelFor(users.get(email))(name, opts) };
    for (const [name, fn] of Object.entries(api)) view[name] = async (...args) => {
      if (latencyMs) await wait(latencyMs);
      if (server._offline) fail('offline');
      // Switch the user only for the synchronous start of the call (the fake checks the user there),
      // so calls of the signed-in user running at the same time are not affected.
      const prev = current; current = u.email;
      let result;
      try { result = fn(...args); } finally { current = prev; }
      return result;
    };
    return view;
  };
  // Test helper: a classmate bot in my class – online in the class channel, accepts invites (or joins/hosts
  // a duel on request) and answers each question after delayMs (correct: true/false or idx => bool).
  let bots = 0;
  server._bot = ({ name = 'Bot', correct = true, delayMs = 150, timing, look = null } = {}) => {
    const k = ++bots;
    const email = `bot${k}@x.de`;
    const view = server._view(email);
    const u = users.get(email);
    const st = defaultState(); st.profile = { ...st.profile, onboarded: true, name, ...(look ? { look } : {}) };
    u.state = st; u.updatedAt = nextTs(); u.classId = need().classId;
    const key = `bot${k}`;
    let game = null, pending = null;
    const play = duel => {
      game?.dispose();
      const g = createDuelGame({ server: view, duel, name, look: st.profile.look, timing, onChange: v => {
        if (v.phase === 'lobby' && v.duel.role === 'host' && v.themOnline) g.start();
        if (v.phase === 'question' && !v.answeredMe && !pending) {
          const i = v.idx;
          pending = setTimeout(() => { pending = null; if (g.view().idx === i) g.answer(typeof correct === 'function' ? correct(i) : correct); }, delayMs);
        }
      } });
      game = g;
    };
    const join = async id => play(await view.joinDuel(id));
    let present = [];
    const cls = view.channel(`class:${u.classId}`, { key, meta: { name, look: st.profile.look }, onPresence: l => { present = l; }, onMessage: m => { if (m?.t === 'invite' && m.to === key) join(m.duelId); } });
    return {
      key, join,
      async host({ settings = {}, questions }) { const id = await view.createDuel({ settings, questions }); play(await view.duelState(id)); return id; },
      quit: () => game?.quit(),
      inviteAll: (duelId, label = '') => { for (const p of present) if (p.key !== key) cls.send({ t: 'invite', to: p.key, duelId, from: name, label }); },
      vanish: () => { clearTimeout(pending); game?.dispose(); cls.leave(); },
    };
  };
  server._makeAdmin = email => { newUser(email).isAdmin = true; };
  // An entry from before the update (public bucket, readable without login, deleted for good).
  server._seedLegacy = ({ owner, title, subjectId, cohort = null, status = 'visible', pages = 1 }) => {
    const id = `z${++n}`;
    const pic = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="300" height="400"><rect width="300" height="400" fill="#fffdf6"/><text x="20" y="60" font-size="28">Alt</text></svg>');
    zettel.set(id, { id, owner: newUser(owner).userId, title, description: '', subjectId, category: 'lernzettel', cohorts: cohort ? [cohort] : [], kind: 'images', pdf: null, fileName: null, fileSize: null,
      pages: Array.from({ length: pages }, () => pic), thumb: null, pageCount: pages, status, legacy: true, votes: new Set(), saves: new Set(), reporters: new Map(), createdAt: nextTs() });
    return id;
  };
  server._as = async email => { newUser(email); current = email; };
  if (signedIn) { newUser(signedIn); current = signedIn; }
  return server;
}
