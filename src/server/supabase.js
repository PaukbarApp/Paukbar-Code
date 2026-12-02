// The Paukbar server on Supabase (website only). Same interface as fake.js; the rules live in
// supabase/schema.sql + storage.sql. Errors become Error objects with a short .code.
import { createClient } from '@supabase/supabase-js';
import { getTopic } from '../content/catalog.js';
import { peerLook } from '../logic/pass.js';

const BUCKET = 'zettel'; // old public pictures (before Börse phase 1)
const MATERIALS = 'materials'; // private bucket for everything new
const PAGE = 30;
const FN_CODES = ['bad_pdf', 'pdf_encrypted', 'too_big', 'too_many_pages', 'bad_image', 'missing_file', 'bad_meta', 'bad_paths', 'not_found', 'reason_required', 'rate_limited', 'banned', 'forbidden', 'not_signed_in'];
const fail = code => { throw Object.assign(new Error(code), { code }); };

// Upload with progress straight into the signed quarantine link (Supabase Storage "upload/sign").
function xhrPut(url, blob, type, onBytes, apikey) {
  return new Promise((resolve, reject) => {
    const x = new XMLHttpRequest();
    x.open('PUT', url);
    x.setRequestHeader('content-type', type);
    x.setRequestHeader('x-upsert', 'false');
    if (apikey) x.setRequestHeader('apikey', apikey);
    x.upload.onprogress = e => { if (e.lengthComputable) onBytes?.(e.loaded); };
    x.onload = () => (x.status >= 200 && x.status < 300 ? resolve() : reject(Object.assign(new Error('upload'), { code: x.status === 413 ? 'too_big' : 'server' })));
    x.onerror = () => reject(Object.assign(new Error('offline'), { code: 'offline' }));
    x.send(blob);
  });
}
const fetchBlobDefault = async url => { const r = await fetch(url); if (!r.ok) fail('not_found'); return r.blob(); };

function toError(e) {
  const err = code => Object.assign(new Error(code), { code, cause: e });
  const msg = String(e?.message || '').toLowerCase();
  if (/already_in_class/.test(msg)) return err('already_in_class');
  if (/\bbad_code\b/.test(msg)) return err('bad_code');
  if (/no_class/.test(msg)) return err('no_class');
  if (/too_many_attempts/.test(msg)) return err('too_many_attempts');
  for (const c of ['duel_taken', 'duel_over', 'not_your_class', 'bad_idx', 'bad_duel', 'no_guest', 'bad_timetable', 'timetable_changed', 'reason_required', 'bad_meta', 'bad_paths', 'not_found']) if (msg.includes(c)) return err(c);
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

export function createSupabaseServer({ url, key, client, readSaved = readSavedSession, put = null, fetchBlob = fetchBlobDefault } = {}) {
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
  const privateFiles = sb.storage.from(MATERIALS);
  const putFile = put || ((u, blob, type, onBytes) => xhrPut(u, blob, type, onBytes, key));
  // Calls the Edge Function "materials"; its { error } code survives (bad_pdf, too_big, …).
  const fn = async body => {
    let res;
    try { res = await sb.functions.invoke('materials', { body }); } catch (e) { throw toError(e); }
    if (!res.error) return res.data;
    let c = null;
    try { c = (await res.error.context?.json?.())?.error; } catch { /* no JSON body */ }
    if (FN_CODES.includes(c)) fail(c);
    if (res.error.name === 'FunctionsFetchError' || res.error.name === 'FunctionsRelayError') fail('offline');
    throw toError(res.error);
  };
  const entryOut = r => ({
    id: r.id, title: r.title, description: r.description || '', subjectId: r.subject_id, category: r.category, kind: r.kind, cohorts: r.cohorts || [],
    status: r.status, mine: !!r.mine, createdAt: r.created_at, helpful: r.helpful || 0, iVoted: !!r.i_voted, iSaved: !!r.i_saved,
    pageCount: r.page_count || 1, fileName: r.file_name || null, fileSize: r.file_size || null, legacy: r.bucket === 'zettel', thumbUrl: null,
    rejectReason: r.reject_reason || null, deletedByAdmin: !!r.deleted_by_admin, available: r.available ?? true,
    ...(r.owner ? { ownerId: r.owner, ownerName: r.owner_name, reports: Number(r.reports) || 0, reportReasons: r.report_reasons || [] } : {}),
    files: { bucket: r.bucket, file: r.file_path || null, pages: [r.image_path, ...(r.more_paths || [])].filter(Boolean), thumb: r.thumb_path || null },
  });
  // Previews: old entries by their public link, new ones by one batch of 10-minute links.
  const withThumbs = async rows => {
    const list = (rows || []).map(entryOut);
    const sign = list.filter(e => !e.legacy && e.files.thumb).map(e => e.files.thumb);
    let urls = {};
    if (sign.length) {
      const signed = await run(() => privateFiles.createSignedUrls(sign, 600));
      urls = Object.fromEntries((signed || []).filter(x => x.signedUrl).map(x => [x.path, x.signedUrl]));
    }
    for (const e of list) e.thumbUrl = e.legacy ? (e.files.thumb || e.files.pages[0] ? publicUrl(e.files.thumb || e.files.pages[0]) : null) : urls[e.files.thumb] || null;
    return list;
  };
  const purgeQuietly = async () => { try { await fn({ action: 'purge' }); } catch { /* function not set up yet: the queue keeps the files */ } };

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

    // Börse (supabase/schema.sql + Edge Function "materials").
    async listBoerse({ subjectId = null, category = null, cohort = null, sort = 'new', offset = 0 } = {}) {
      const rows = await run(() => sb.rpc('list_boerse', { p_subject: subjectId, p_category: category, p_cohort: cohort, p_sort: sort, p_offset: offset }));
      return { items: await withThumbs((rows || []).slice(0, PAGE)), more: (rows || []).length > PAGE };
    },
    async myEntries() { await uid(); return withThumbs(await run(() => sb.rpc('my_zettel'))); },
    async savedEntries() { await uid(); return withThumbs(await run(() => sb.rpc('my_saved_zettel'))); },
    // The files of one entry: old pictures stay public links; new files come with 60-second links and are
    // loaded into memory right away (so an expired link never breaks the viewer).
    async entryFiles(e) {
      if (e.legacy) return { pages: e.files.pages.map(publicUrl) };
      const paths = e.kind === 'pdf' ? [e.files.file] : e.files.pages;
      const signed = await run(() => privateFiles.createSignedUrls(paths, 60));
      const blobs = [];
      for (const x of signed || []) { if (!x.signedUrl) fail('not_found'); try { blobs.push(await fetchBlob(x.signedUrl)); } catch (err) { throw toError(err); } }
      return e.kind === 'pdf' ? { pdf: blobs[0] } : { images: blobs };
    },
    async uploadEntry({ title, description = '', subjectId, category, cohorts = [], pdf = null, fileName = null, images = [], thumb, pageCount = 0, onProgress } = {}) {
      await uid();
      const kind = pdf ? 'pdf' : 'images';
      const meta = { title, description, subject_id: subjectId, category, kind, cohorts, pages: pdf ? pageCount : images.length, file_name: pdf ? fileName : null, file_size: pdf ? pdf.size : null };
      const started = await fn({ action: 'start', meta });
      const byKey = { thumb, ...(pdf ? { file: pdf } : Object.fromEntries(images.map((b, i) => [`p${i + 1}`, b]))) };
      const total = Object.values(byKey).reduce((x, b) => x + (b?.size || 0), 0) || 1;
      let done = 0;
      for (const u of started.uploads || []) {
        const blob = byKey[u.key];
        if (!blob) fail('missing_file');
        await putFile(u.url, blob, u.key === 'file' ? 'application/pdf' : 'image/jpeg', b => onProgress?.(Math.min(0.99, (done + b) / total)));
        done += blob.size;
      }
      const r = await fn({ action: 'finish', id: started.id });
      onProgress?.(1);
      return { id: started.id, status: r.status };
    },
    async toggleHelpful(id) { await uid(); return run(() => sb.rpc('toggle_helpful', { p_id: id })); },
    async toggleSaved(id) { await uid(); return run(() => sb.rpc('toggle_saved', { p_id: id })); },
    async reportEntry(id, reason = '') { await uid(); await run(() => sb.rpc('report_zettel', { p_id: id, p_reason: reason })); },
    async updateEntry(id, { title, description = '', subjectId, category, cohorts = [] }) {
      await uid();
      await run(() => sb.rpc('update_zettel_meta', { p_id: id, p_title: title, p_description: description, p_subject: subjectId, p_category: category, p_cohorts: cohorts }));
    },
    // Old public entries are deleted for good (and their public pictures right away); new ones go to the trash.
    async deleteEntry(id) {
      await uid();
      const r = await run(() => sb.rpc('delete_zettel', { p_id: id }));
      if (r?.final && r.paths?.length) { try { await run(() => files.remove(r.paths)); } catch { /* the clean-up queue has them */ } }
      return { final: !!r?.final };
    },
    async restoreEntry(id) { await uid(); await run(() => sb.rpc('restore_zettel', { p_id: id })); },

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
    async adminQueue(tab) { return withThumbs(await run(() => sb.rpc('admin_queue', { p_tab: tab }))); },
    async adminModerate(id, action, reason = '') {
      await run(() => sb.rpc('admin_moderate', { p_id: id, p_action: action, p_reason: reason }));
      if (action === 'remove' || action === 'purge') await purgeQuietly(); // removed files go right away
    },
    async adminSetCohorts(id, cohorts) { await run(() => sb.rpc('admin_set_cohorts', { p_id: id, p_cohorts: cohorts })); },
    async adminModeration() { const m = await run(() => sb.rpc('admin_get_moderation')); return { mode: m?.mode || 'erste', firstN: m?.first_n || 2 }; },
    async adminSetModeration(mode, firstN) { await run(() => sb.rpc('admin_set_moderation', { p_mode: mode, p_first_n: firstN })); },
    async adminOpenCount() { return Number(await run(() => sb.rpc('admin_open_count'))) || 0; },
    async adminStorage() { const u = await run(() => sb.rpc('admin_storage_usage')); return { totalBytes: Number(u?.total_bytes) || 0, trashBytes: Number(u?.trash_bytes) || 0 }; },
    async adminEmptyTrash() { const n = await run(() => sb.rpc('admin_empty_trash')); await purgeQuietly(); return Number(n) || 0; },
    async adminCleanup() { const r = await fn({ action: 'purge' }); return { deleted: Number(r?.deleted) || 0 }; },
    async adminBan(userId, banned) { await run(() => sb.rpc('admin_ban', { target: userId, is_banned: !!banned })); },
    async adminNewsletterList() { return ((await run(() => sb.rpc('admin_newsletter'))) || []).map(r => r.email); },
  };
  return server;
}
