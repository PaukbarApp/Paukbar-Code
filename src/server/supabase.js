// The Paukbar server on Supabase (website only). Same interface as fake.js; the rules live in
// supabase/schema.sql + storage.sql. Errors become Error objects with a short .code.
import { createClient } from '@supabase/supabase-js';
import { getTopic } from '../content/catalog.js';
import { peerLook } from '../logic/pass.js';

const BUCKET = 'zettel';
const COHORT = /^(fachabi|abi)-[a-z]{2,20}-1[0-3]$/;
// The database has no zettel.cohort yet (schema.sql not run again): the Börse keeps working without classes.
const noCohortColumn = e => ['42703', 'PGRST204'].includes(e?.cause?.code) && /cohort|more_paths/.test(String(e?.cause?.message));

function toError(e) {
  const err = code => Object.assign(new Error(code), { code, cause: e });
  const msg = String(e?.message || '').toLowerCase();
  if (/already_in_class/.test(msg)) return err('already_in_class');
  if (/\bbad_code\b/.test(msg)) return err('bad_code');
  if (/no_class/.test(msg)) return err('no_class');
  if (/too_many_attempts/.test(msg)) return err('too_many_attempts');
  for (const c of ['duel_taken', 'duel_over', 'not_your_class', 'bad_idx', 'bad_duel', 'no_guest', 'bad_timetable', 'timetable_changed']) if (msg.includes(c)) return err(c);
  if (/banned/.test(msg)) return err('banned');
  if (/not_signed_in/.test(msg)) return err('not_signed_in');
  if (e?.code === '42501' || /forbidden|permission denied|row-level security/.test(msg)) return err('forbidden');
  if (e?.code === 'otp_expired' || /expired|invalid.*(token|otp|code)/.test(msg)) return err('bad_code');
  if (e?.status === 429 || e?.code === 'over_email_send_rate_limit' || /rate limit|too many/.test(msg)) return err('rate_limited');
  if (e?.code === 'email_address_invalid' || /email.*invalid|invalid.*email|unable to validate email/.test(msg)) return err('bad_email');
  if (e?.code === '23505') return err('duplicate');
  if (e instanceof TypeError || e?.name === 'AuthRetryableFetchError' || /fetch|network|load failed/.test(msg)) return err('offline');
  return err('server');
}
// Runs a supabase call: thrown network errors and returned { error } both become our errors.
async function run(fn) {
  let res;
  try { res = await fn(); } catch (e) { throw toError(e); }
  if (res?.error) throw toError(res.error);
  return res?.data;
}

const duelOut = d => ({
  id: d.id, status: d.status, settings: d.settings || {}, questions: d.questions || [], curIdx: d.cur_idx, role: d.role,
  hostName: d.host_name, guestName: d.guest_name ?? null, answers: d.answers || [], totals: d.totals || { me: 0, them: 0 },
  result: d.result ?? null, endedReason: d.ended_reason ?? null,
});

const readSavedSession = () => { try { return JSON.parse(localStorage.getItem('paukbar:auth')); } catch { return null; } };

export function createSupabaseServer({ url, key, client, readSaved = readSavedSession } = {}) {
  const leaving = new Map(); // topic -> removal still running
  const sb = client || createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: 'paukbar:auth' } });
  const files = sb.storage.from(BUCKET);
  const publicUrl = path => files.getPublicUrl(path).data.publicUrl;
  const user = async () => (await sb.auth.getSession()).data?.session?.user || null;
  const uid = async () => {
    const u = await user();
    if (!u) throw Object.assign(new Error('not_signed_in'), { code: 'not_signed_in' });
    return u.id;
  };
  const note = me => z => ({ id: z.id, title: z.title, subjectId: z.subject_id, cohort: z.cohort || null, imageUrl: publicUrl(z.image_path), pages: [z.image_path, ...(z.more_paths || [])].map(publicUrl), status: z.status, mine: !!me && z.owner === me, createdAt: z.created_at });

  const server = {
    async sendCode(email) { await run(() => sb.auth.signInWithOtp({ email, options: { shouldCreateUser: true } })); },
    async verifyCode(email, code) {
      const data = await run(() => sb.auth.verifyOtp({ email, token: code, type: 'email' }));
      return { userId: data.user.id, email: data.user.email };
    },
    // Offline with an expired token, getSession() gives no session although the login is still saved:
    // then the saved user counts, so the app can open from the phone copy (and refreshes later).
    async currentUser() {
      let res;
      try { res = await sb.auth.getSession(); } catch (e) { res = { error: e }; }
      const u = res?.data?.session?.user;
      if (u) return { userId: u.id, email: u.email };
      if (res?.error && toError(res.error).code === 'offline') {
        const saved = readSaved()?.user;
        if (saved?.id) return { userId: saved.id, email: saved.email };
      }
      return null;
    },
    async signOut() { try { await sb.auth.signOut({ scope: 'local' }); } catch { /* local session is cleared anyway */ } },
    async deleteAccount() {
      const me = await uid();
      const listed = await run(() => files.list(me, { limit: 1000 }));
      if (listed?.length) await run(() => files.remove(listed.map(f => `${me}/${f.name}`)));
      await run(() => sb.rpc('delete_my_account'));
      await server.signOut();
    },
    async getProfile() {
      const me = await uid();
      const p = await run(() => sb.from('profiles').select('newsletter, is_admin, banned, approved_count').eq('id', me).maybeSingle());
      return { newsletter: !!p?.newsletter, isAdmin: !!p?.is_admin, banned: !!p?.banned, approvedCount: p?.approved_count || 0 };
    },
    async setNewsletter(on) { const me = await uid(); await run(() => sb.from('profiles').update({ newsletter: !!on }).eq('id', me)); },
    async getState() {
      const me = await uid();
      const row = await run(() => sb.from('user_state').select('state, updated_at').eq('user_id', me).maybeSingle());
      return row ? { state: row.state, updatedAt: row.updated_at } : null;
    },
    // put_state refuses when another device saved since `base` (unless force) → { conflict: true }.
    async putState(state, { base = null, force = false } = {}) {
      await uid();
      const r = await run(() => sb.rpc('put_state', { new_state: state, base, force }));
      return { conflict: !!r?.conflict, updatedAt: r?.updated_at };
    },
    async getThumb(id) {
      const me = await uid();
      const row = await run(() => sb.from('user_thumbs').select('data_url').eq('user_id', me).eq('id', id).maybeSingle());
      return row?.data_url ?? null;
    },
    async putThumb(id, dataUrl) { const me = await uid(); await run(() => sb.from('user_thumbs').upsert({ user_id: me, id, data_url: dataUrl })); },

    async listZettel({ subjectId, cohort } = {}) {
      const me = (await user())?.id || null;
      const query = withCohort => run(() => {
        let q = sb.from('zettel').select(`id, title, subject_id, ${withCohort ? 'cohort, more_paths, ' : ''}image_path, status, owner, created_at`).order('created_at', { ascending: false }).limit(200);
        if (subjectId) q = q.eq('subject_id', subjectId);
        if (withCohort && cohort && COHORT.test(cohort)) q = q.or(`cohort.eq.${cohort},cohort.is.null`); // checked format only
        return q;
      });
      let rows;
      try { rows = await query(true); } catch (e) { if (!noCohortColumn(e)) throw e; rows = await query(false); }
      return (rows || []).filter(z => z.status === 'visible' || z.owner === me).map(note(me));
    },
    // Several pages (blobs) become ONE note: cover = image_path, the rest = more_paths.
    async uploadZettel({ title, subjectId, blob, blobs = null, cohort = null }) {
      const me = await uid();
      if ((await server.getProfile()).banned) throw Object.assign(new Error('banned'), { code: 'banned' });
      const list = blobs?.length ? blobs.slice(0, 6) : [blob];
      const paths = [];
      try {
        for (const b of list) { const path = `${me}/${crypto.randomUUID()}.jpg`; await run(() => files.upload(path, b, { contentType: 'image/jpeg', upsert: false })); paths.push(path); }
        const insert = values => run(() => sb.from('zettel').insert(values).select('id, status').single());
        try {
          const row = await insert({ title, subject_id: subjectId, image_path: paths[0], cohort: COHORT.test(cohort || '') ? cohort : null, more_paths: paths.slice(1) });
          return { id: row.id, status: row.status };
        } catch (e) {
          if (!noCohortColumn(e)) throw e;
          // Older database (schema.sql not run again): one note per page, like before.
          const rows = [];
          for (let i = 0; i < paths.length; i++) rows.push(await insert({ title: paths.length > 1 ? `${title} (Seite ${i + 1}/${paths.length})` : title, subject_id: subjectId, image_path: paths[i] }));
          return { id: rows[0].id, status: rows.some(r => r.status === 'pending') ? 'pending' : rows[0].status };
        }
      } catch (e) {
        if (paths.length) { try { await files.remove(paths); } catch { /* best effort */ } }
        throw e;
      }
    },
    async reportZettel(id) {
      await uid();
      try { await run(() => sb.from('zettel_reports').insert({ zettel_id: id })); }
      catch (e) { if (e.code !== 'duplicate') throw e; }
    },
    async deleteZettel(id) {
      const me = await uid();
      const own = cols => run(() => sb.from('zettel').select(cols).eq('id', id).eq('owner', me).maybeSingle());
      let row;
      try { row = await own('image_path, more_paths'); } catch (e) { if (!noCohortColumn(e)) throw e; row = await own('image_path'); }
      if (!row) throw Object.assign(new Error('forbidden'), { code: 'forbidden' });
      await run(() => sb.from('zettel').delete().eq('id', id));
      try { await files.remove([row.image_path, ...(row.more_paths || [])]); } catch { /* row is gone, files are orphaned at worst */ }
    },

    // Classes (supabase/klasse.sql).
    async createClass(name) { await uid(); return run(() => sb.rpc('create_class', { class_name: name })); },
    async joinClass(code) {
      await uid();
      const c = await run(() => sb.rpc('join_class', { class_code: code }));
      if (!c) throw Object.assign(new Error('bad_code'), { code: 'bad_code' }); // wrong code (the attempt is counted)
      return c;
    },
    async leaveClass() { await uid(); await run(() => sb.rpc('leave_class')); },
    async classOverview() {
      await uid();
      const o = await run(() => sb.rpc('class_overview'));
      if (!o) return null;
      return { class: o.class, members: (o.members || []).map(m => ({ name: m.name, weekXp: Number(m.week_xp) || 0, weekWins: Number(m.week_wins) || 0, me: !!m.me, look: peerLook(m.look || {}) })) };
    },
    async listClassEntries() {
      const me = await uid();
      const rows = await run(() => sb.from('class_entries').select('id, ref, author, kind, subject_id, subject_name, subject_color, title, date, time, topic_ids').order('date', { ascending: true }));
      return (rows || []).map(e => ({ id: e.id, ref: e.ref, kind: e.kind, subjectId: e.subject_id, subjectName: e.subject_name, subjectColor: e.subject_color, title: e.title, date: e.date, time: e.time, topicIds: e.topic_ids || [], mine: e.author === me }));
    },
    async shareEntry(entry, subject = {}) {
      const me = await uid();
      const cid = await run(() => sb.rpc('my_class_id'));
      if (!cid) throw Object.assign(new Error('no_class'), { code: 'no_class' });
      await run(() => sb.from('class_entries').upsert({ class_id: cid, author: me, ref: entry.id, kind: entry.kind, subject_id: entry.subjectId || null, subject_name: subject.name || null, subject_color: subject.color || null, title: String(entry.title).slice(0, 120), date: entry.date, time: entry.time || null, topic_ids: entry.topicIds || [] }, { onConflict: 'class_id,author,ref' }));
    },
    async unshareEntry(ref) { const me = await uid(); await run(() => sb.from('class_entries').delete().eq('author', me).eq('ref', ref)); },

    // Class timetable (supabase/klasse.sql): last save wins; only the name of who saved it comes back.
    async getTimetable() {
      await uid();
      const t = await run(() => sb.rpc('get_timetable'));
      return t ? { mode: t.mode, anchor: t.anchor ?? null, periods: t.periods || [], cells: t.cells || {}, updatedBy: t.updated_by_name ?? null, updatedAt: t.updated_at } : null;
    },
    // base = updatedAt of the plan this screen loaded → timetable_changed if someone saved since.
    async saveTimetable(tt, base = null) {
      await uid();
      const r = await run(() => sb.rpc('save_timetable', { tt_mode: tt.mode, tt_anchor: tt.anchor ?? null, tt_periods: tt.periods, tt_cells: tt.cells, tt_base: base }));
      return { updatedAt: r?.updated_at ?? null };
    },

    // Duels (supabase/klasse.sql). Points and winners come from the server.
    async createDuel({ settings, questions }) { await uid(); return run(() => sb.rpc('create_duel', { duel_settings: settings, duel_questions: questions })); },
    async joinDuel(id) { await uid(); return duelOut(await run(() => sb.rpc('join_duel', { duel: id }))); },
    async duelState(id) { await uid(); return duelOut(await run(() => sb.rpc('duel_state', { duel: id }))); },
    async startDuel(id) { await uid(); await run(() => sb.rpc('start_duel', { duel: id })); },
    async setQuestion(id, idx) { await uid(); await run(() => sb.rpc('set_question', { duel: id, q_idx: idx })); },
    async submitAnswer(id, idx, correct, ms) {
      await uid();
      const r = await run(() => sb.rpc('submit_answer', { duel: id, q_idx: idx, is_correct: !!correct, answer_ms: Math.round(ms) }));
      return { count: Number(r?.count) || 0 };
    },
    async finishDuel(id, reason = 'normal') { await uid(); return duelOut(await run(() => sb.rpc('finish_duel', { duel: id, end_reason: reason }))); },
    async cancelDuel(id) { await uid(); await run(() => sb.rpc('cancel_duel', { duel: id })); },
    async classDuels() {
      await uid();
      const r = await run(() => sb.rpc('class_duels'));
      if (!r) return null;
      return {
        open: (r.open || []).map(d => ({ id: d.id, hostName: d.host_name, settings: d.settings || {} })),
        recent: (r.recent || []).map(d => ({ id: d.id, opponent: d.opponent, mine: Number(d.mine) || 0, theirs: Number(d.theirs) || 0, result: d.result, endedAt: d.ended_at })),
      };
    },
    // Private realtime channel (policies in klasse.sql): broadcast event "msg" and presence.
    // supabase-js hands out an existing channel of the same topic, so a new one waits until an old
    // one of that topic is fully removed; leaving before joining never joins.
    channel(name, { key, meta = null, onMessage, onPresence, onStatus } = {}) {
      let ch = null, left = false, joined = false;
      (async () => {
        try { await leaving.get(name); } catch { /* removed anyway */ }
        if (left) return;
        ch = sb.channel(name, { config: { private: true, broadcast: { self: false }, presence: { key, enabled: true } } });
        ch.on('broadcast', { event: 'msg' }, ({ payload }) => onMessage?.(payload));
        ch.on('presence', { event: 'sync' }, () => onPresence?.(Object.entries(ch.presenceState()).map(([k, metas]) => {
          const { presence_ref, ...rest } = metas[0] || {}; // eslint-disable-line no-unused-vars
          return { key: k, ...rest };
        })));
        try { await sb.realtime.setAuth(); } catch { /* subscribe reports the problem */ }
        if (left) return;
        try {
          ch.subscribe(async status => {
            onStatus?.(status);
            if (status === 'SUBSCRIBED') { joined = true; if (meta) { try { await ch.track(meta); } catch { /* presence is best effort */ } } }
          });
        } catch { onStatus?.('CHANNEL_ERROR'); }
      })();
      return {
        send: msg => { if (!left) ch?.send({ type: 'broadcast', event: 'msg', payload: msg }); },
        track: m => { meta = m; if (joined && !left) ch?.track(m).catch?.(() => {}); },
        leave: () => {
          if (left) return;
          left = true;
          if (!ch) return;
          const done = Promise.resolve(sb.removeChannel(ch)).catch(() => {}).finally(() => { if (leaving.get(name) === done) leaving.delete(name); });
          leaving.set(name, done);
        },
      };
    },

    async adminStats() {
      const s = await run(() => sb.rpc('admin_stats'));
      const bySubject = {};
      for (const t of s.top_topics || []) {
        const subjectId = getTopic(t.topic_id)?.subject.id;
        if (subjectId) bySubject[subjectId] = (bySubject[subjectId] || 0) + t.n;
      }
      const topSubjects = Object.entries(bySubject).map(([subjectId, n]) => ({ subjectId, n })).sort((a, b) => b.n - a.n).slice(0, 5);
      return { users: s.users, active7: s.active7, xpTotal: Number(s.xp_total) || 0, quizTotal: s.quiz_total, topSubjects };
    },
    async adminPending() {
      const rows = await run(() => sb.rpc('admin_pending'));
      return (rows || []).map(z => ({ ...note(null)(z), ownerId: z.owner, reports: z.reports }));
    },
    async adminSetStatus(id, status) { await run(() => sb.rpc('admin_set_status', { zettel_id: id, new_status: status })); },
    async adminDelete(id) {
      const paths = [].concat((await run(() => sb.rpc('admin_delete', { zettel_id: id }))) || []).filter(Boolean); // older database: one path
      if (paths.length) { try { await files.remove(paths); } catch { /* best effort */ } }
    },
    async adminBan(userId, banned) { await run(() => sb.rpc('admin_ban', { target: userId, is_banned: !!banned })); },
    async adminNewsletterList() { return ((await run(() => sb.rpc('admin_newsletter'))) || []).map(r => r.email); },
  };
  return server;
}
