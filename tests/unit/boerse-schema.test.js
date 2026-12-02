import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

// Börse phase 1 (supabase/schema.sql + storage.sql): one central Börse for everybody; classes only sort.
let db;
const A = '00000000-0000-4000-8000-00000000000a', B = '00000000-0000-4000-8000-00000000000b', C = '00000000-0000-4000-8000-00000000000c';
const D = '00000000-0000-4000-8000-00000000000d', E = '00000000-0000-4000-8000-00000000000e', F = '00000000-0000-4000-8000-00000000000f';
const ADMIN = '00000000-0000-4000-8000-0000000000ad';
const WI12 = 'fachabi-wirtschaft-12', GUS12 = 'fachabi-gesundheit-12', ABI = 'abi-wirtschaft-13';
const root = () => db.exec(`reset role; set request.jwt.claim.sub = '';`);
const as = id => db.exec(`reset role; set request.jwt.claim.sub = '${id}'; set role authenticated;`);
const anon = () => db.exec(`reset role; set request.jwt.claim.sub = ''; set role anon;`);
const svc = () => db.exec(`reset role; set request.jwt.claim.sub = ''; set role service_role;`);
const q = async (sql, p) => (await db.query(sql, p)).rows;
const one = async (sql, p) => Object.values((await q(sql, p))[0])[0];
const err = async (sql, p) => { try { await db.query(sql, p); } catch (e) { return e.message; } return 'no error'; };
const rows = async (sql, p) => (await q(sql, p)).map(r => r.x);
const list = (subject = null, category = null, cohort = null, sort = 'new', offset = 0) => rows(`select x from list_boerse($1, $2, $3, $4, $5) x`, [subject, category, cohort, sort, offset]);
const seen = async () => (await q(`select id from zettel order by id`)).map(r => r.id);

const begin = async (uid, meta = {}) => { await svc(); return one(`select svc_begin_upload($1, $2::jsonb)`, [uid, JSON.stringify({ title: 'Mitschrift', subject_id: 'mathe', category: 'mitschrift', kind: 'images', pages: 2, cohorts: [], ...meta })]); };
const filesFor = (uid, id, kind) => (kind === 'pdf'
  ? { file_path: `${uid}/${id}.pdf`, thumb_path: `${uid}/${id}.thumb.jpg`, file_size: 4000, page_count: 3, file_name: 'Skript.pdf' }
  : { image_path: `${uid}/${id}-p1.jpg`, more_paths: [`${uid}/${id}-p2.jpg`], thumb_path: `${uid}/${id}.thumb.jpg`, file_size: 2000, page_count: 2 });
const finish = async (uid, id, kind = 'images', files = filesFor(uid, id, kind)) => { await svc(); return one(`select svc_finish_upload($1, $2, $3::jsonb)`, [uid, id, JSON.stringify(files)]); };
const upload = async (uid, meta = {}) => { const b = await begin(uid, meta); const f = await finish(uid, b.id, meta.kind); return { id: b.id, status: f.status }; };
const moderate = async (id, action, reason = null) => { await as(ADMIN); return one(`select admin_moderate($1, $2, $3)`, [id, action, reason]); };

const legacy = {}; // old notes from before the update: id -> visibility per viewer
const before0 = {};

before(async () => {
  db = new PGlite();
  await db.exec(readFileSync('tests/unit/support/supabase-stub.sql', 'utf8'));
  await db.exec(readFileSync('tests/unit/support/schema-before-boerse.sql', 'utf8'));
  for (const [id, email, profile] of [[A, 'a@x.de', { name: 'Anna', degree: 'fachabi', track: 'wirtschaft', grade: '12' }], [B, 'b@x.de', { name: 'Ben', degree: 'abi', track: 'wirtschaft', grade: '13' }],
    [C, 'c@x.de', null], [D, 'd@x.de', { name: 'Dana', degree: 'fachabi', track: 'wirtschaft', grade: '12' }], [E, 'e@x.de', { name: 'Eli' }], [F, 'f@x.de', { name: 'Fynn' }], [ADMIN, 'boss@x.de', { name: 'Boss' }]]) {
    await q(`insert into auth.users (id, email) values ($1, $2)`, [id, email]);
    if (profile) await q(`insert into user_state (user_id, state) values ($1, $2)`, [id, JSON.stringify({ profile })]);
  }
  await q(`update profiles set is_admin = true where id = $1`, [ADMIN]);
  // Old notes, made the old way (client insert into the public bucket).
  const old = async (uid, title, cohort = null) => { await as(uid); return one(`insert into zettel (title, subject_id, image_path, cohort, more_paths) values ($1, 'mathe', $2, $3, $4) returning id`, [title, `${uid}/${crypto.randomUUID()}.jpg`, cohort, [`${uid}/${crypto.randomUUID()}.jpg`]]); };
  legacy.visible = await old(A, 'Alt sichtbar', WI12);
  legacy.pending = await old(A, 'Alt wartet');
  legacy.hidden = await old(B, 'Alt gemeldet');
  await as(ADMIN);
  await q(`select admin_set_status($1, 'visible')`, [legacy.visible]);
  await q(`select admin_set_status($1, 'visible')`, [legacy.hidden]);
  for (const r of [C, D, ADMIN]) { await as(r); await q(`insert into zettel_reports (zettel_id) values ($1)`, [legacy.hidden]); }
  for (const [who, set] of [['anon', anon], ['A', () => as(A)], ['B', () => as(B)], ['C', () => as(C)], ['admin', () => as(ADMIN)]]) { await set(); before0[who] = await seen(); }
  // The update: run the new files twice (they must be safe to run again).
  await root();
  for (let i = 0; i < 2; i++) { await db.exec(readFileSync('supabase/schema.sql', 'utf8')); await db.exec(readFileSync('supabase/storage.sql', 'utf8')); }
});

test('upgrade keeps old notes exactly as readable as before and only adds sorting data', async () => {
  for (const [who, set] of [['anon', anon], ['A', () => as(A)], ['B', () => as(B)], ['C', () => as(C)], ['admin', () => as(ADMIN)]]) { await set(); assert.deepEqual(await seen(), before0[who], who); }
  await root();
  const [v] = await q(`select bucket, category, kind, cohorts, status from zettel where id = $1`, [legacy.visible]);
  assert.deepEqual(v, { bucket: 'zettel', category: 'lernzettel', kind: 'images', cohorts: [WI12], status: 'visible' });
  assert.equal((await q(`select 1 from pg_policies where policyname = 'zettel upload own folder'`)).length, 0);
  await anon();
  assert.deepEqual((await list()).map(x => x.id), [legacy.visible], 'old visible note stays in the list without login');
});

test('old admin functions still work for older app versions', async () => {
  await as(ADMIN);
  const pend = (await q(`select id from admin_pending()`)).map(r => r.id).sort();
  assert.deepEqual(pend, [legacy.pending, legacy.hidden].sort());
});

test('clients can no longer insert or delete notes directly', async () => {
  await as(A);
  assert.match(await err(`insert into zettel (title, subject_id, image_path) values ('x', 'mathe', $1)`, [`${A}/${crypto.randomUUID()}.jpg`]), /permission denied/);
  assert.match(await err(`delete from zettel where id = $1`, [legacy.visible]), /permission denied/);
  assert.match(await err(`select svc_begin_upload($1, '{}'::jsonb)`, [A]), /permission denied/);
});

test('upload: begin → finish; visible for every signed-in user whatever their class, never for anon', async () => {
  await as(ADMIN); await q(`select admin_set_moderation('aus', 2)`);
  const { id, status } = await upload(D, { cohorts: [GUS12], kind: 'pdf', pages: 3, file_name: 'Skript.pdf', file_size: 4000 });
  assert.equal(status, 'visible');
  for (const u of [A, B, C, E]) { await as(u); assert.ok((await list()).some(x => x.id === id), `user ${u}`); assert.ok((await seen()).includes(id)); }
  await anon();
  assert.ok(!(await list()).some(x => x.id === id));
  assert.ok(!(await seen()).includes(id));
  await as(B);
  const [x] = (await list()).filter(e => e.id === id);
  assert.equal(x.kind, 'pdf'); assert.equal(x.page_count, 3); assert.equal(x.file_path, `${D}/${id}.pdf`); assert.equal(x.bucket, 'materials'); assert.equal(x.mine, false);
  await as(ADMIN); await q(`select admin_set_moderation('erste', 2)`);
});

test('an unfinished upload is invisible, even for its owner, and finish checks the paths', async () => {
  const b = await begin(E);
  await as(E); assert.ok(!(await seen()).includes(b.id));
  assert.match(await err(`select svc_finish_upload($1, $2, $3::jsonb)`, [E, b.id, JSON.stringify(filesFor(E, b.id))]), /permission denied/);
  await svc();
  assert.match(await err(`select svc_finish_upload($1, $2, $3::jsonb)`, [E, b.id, JSON.stringify(filesFor(A, b.id))]), /bad_paths/);
  assert.match(await err(`select svc_finish_upload($1, $2, $3::jsonb)`, [A, b.id, JSON.stringify(filesFor(A, b.id))]), /not_found/);
  assert.deepEqual(await one(`select svc_upload_row($1, $2)`, [E, b.id]), { id: b.id, kind: 'images', page_count: 2, file_name: null });
  await one(`select svc_fail_upload($1)`, [b.id]);
  await root(); assert.equal((await q(`select 1 from zettel where id = $1`, [b.id])).length, 0);
});

test('moderation "erste 2": first two uploads wait, approvals count, then uploads go live', async () => {
  const one1 = await upload(E), two = await upload(E);
  assert.equal(one1.status, 'pending'); assert.equal(two.status, 'pending');
  await as(A); assert.ok(!(await seen()).includes(one1.id));
  await moderate(one1.id, 'approve'); await moderate(two.id, 'approve');
  await root(); assert.equal(await one(`select approved_count from profiles where id = $1`, [E]), 2);
  assert.equal((await upload(E)).status, 'visible');
});

test('classes: at most 3 valid ones, and the class filter also shows notes without a class', async () => {
  await svc();
  for (const bad of [[WI12, GUS12, ABI, 'fachabi-technik-12'], ['bogus'], [WI12, WI12]]) assert.match(await err(`select svc_begin_upload($1, $2::jsonb)`, [E, JSON.stringify({ title: 'x', subject_id: 'mathe', category: 'lernzettel', kind: 'images', pages: 1, cohorts: bad })]), /bad_meta/, JSON.stringify(bad));
  const tagged = await upload(E, { cohorts: [WI12, GUS12], category: 'lernzettel' });
  const other = await upload(E, { cohorts: [ABI] });
  const none = await upload(E, { cohorts: [] });
  await as(B);
  const ids = (await list(null, null, WI12)).map(x => x.id);
  assert.ok(ids.includes(tagged.id)); assert.ok(ids.includes(none.id)); assert.ok(!ids.includes(other.id));
  assert.ok(ids.includes(legacy.visible), 'old note with the same class');
  assert.deepEqual((await list(null, 'lernzettel', WI12)).filter(x => x.bucket === 'materials').map(x => x.id), [tagged.id]);
  await root(); assert.equal(await one(`select cohort from zettel where id = $1`, [tagged.id]), WI12);
});

test('helpful star and saving: one per person, counted, the owner cannot star their own note', async () => {
  const { id } = await upload(E);
  await as(B);
  assert.deepEqual(await one(`select toggle_helpful($1)`, [id]), { on: true, count: 1 });
  await as(C); assert.deepEqual(await one(`select toggle_helpful($1)`, [id]), { on: true, count: 2 });
  await as(B); assert.deepEqual(await one(`select toggle_helpful($1)`, [id]), { on: false, count: 1 });
  await as(E); assert.match(await err(`select toggle_helpful($1)`, [id]), /forbidden/);
  await as(B);
  assert.deepEqual(await one(`select toggle_saved($1)`, [id]), { on: true });
  const [x] = (await list()).filter(e => e.id === id);
  assert.equal(x.i_saved, true); assert.equal(x.i_voted, false); assert.equal(x.helpful, 1);
  const saved = await rows(`select x from my_saved_zettel() x`);
  assert.deepEqual(saved.map(s => [s.id, s.available]), [[id, true]]);
  await as(E); await one(`select delete_zettel($1)`, [id]);
  await as(B);
  const [gone] = await rows(`select x from my_saved_zettel() x`);
  assert.equal(gone.available, false); assert.equal(gone.thumb_path, null); assert.equal(gone.image_path, null);
  await as(E); await one(`select restore_zettel($1)`, [id]);
  await as(B); assert.equal((await rows(`select x from my_saved_zettel() x`))[0].available, true);
  await root(); assert.equal(await one(`select helpful_count from zettel where id = $1`, [id]), 1);
});

test('reports with a reason: once per person, 3 hide the note for re-check', async () => {
  const { id } = await upload(E);
  await as(A); await q(`select report_zettel($1, 'Arbeitsblatt von Lehrkraft')`, [id]);
  await q(`select report_zettel($1, 'nochmal')`, [id]); // twice: no error, still one report
  for (const u of [B, C]) { await as(u); await q(`select report_zettel($1, 'Arbeitsblatt von Lehrkraft')`, [id]); }
  await as(E); assert.match(await err(`select report_zettel($1, 'x')`, [id]), /forbidden/);
  await root();
  assert.equal(await one(`select status from zettel where id = $1`, [id]), 'hidden');
  assert.equal(await one(`select count(*)::int from zettel_reports where zettel_id = $1`, [id]), 3);
  await as(ADMIN);
  const [r] = (await rows(`select x from admin_queue('recheck') x`)).filter(x => x.id === id);
  assert.equal(r.reports, 3); assert.deepEqual(r.report_reasons, ['Arbeitsblatt von Lehrkraft', 'Arbeitsblatt von Lehrkraft', 'Arbeitsblatt von Lehrkraft']);
  assert.equal(r.owner_name, 'Eli');
});

test('delete: new notes go to the trash and come back; old public notes are deleted for good', async () => {
  const { id } = await upload(E);
  await as(E);
  assert.deepEqual(await one(`select delete_zettel($1)`, [id]), { final: false, paths: [] });
  await as(A); assert.ok(!(await seen()).includes(id));
  await as(E);
  assert.equal((await rows(`select x from my_zettel() x`)).find(x => x.id === id).status, 'deleted');
  await one(`select restore_zettel($1)`, [id]);
  await root(); assert.equal(await one(`select status from zettel where id = $1`, [id]), 'visible');
  await as(A);
  const paths = await one(`select (select image_path from zettel where id = $1)`, [legacy.visible]);
  const r = await one(`select delete_zettel($1)`, [legacy.visible]);
  assert.equal(r.final, true); assert.ok(r.paths.includes(paths));
  await root();
  assert.equal((await q(`select 1 from zettel where id = $1`, [legacy.visible])).length, 0);
  assert.deepEqual((await q(`select bucket from storage_purge_queue where path = $1`, [paths])).map(x => x.bucket), ['zettel']);
  await as(B); assert.match(await err(`select delete_zettel($1)`, [id]), /forbidden/);
});

test('admin moderation: reasons required, audit log, owner sees the reason; non-admins are refused', async () => {
  const p1 = await upload(F), p2 = await upload(F);
  await as(B); assert.match(await err(`select admin_moderate($1, 'approve', null)`, [p1.id]), /forbidden/);
  assert.match(await err(`select x from admin_queue('pending') x`), /forbidden/);
  await as(ADMIN);
  assert.ok((await rows(`select x from admin_queue('pending') x`)).some(x => x.id === p1.id));
  assert.match(await err(`select admin_moderate($1, 'reject', ' ')`, [p1.id]), /reason_required/);
  await moderate(p1.id, 'reject', 'Enthält Namen');
  await as(F);
  const mine = await rows(`select x from my_zettel() x`);
  assert.deepEqual([mine.find(x => x.id === p1.id).status, mine.find(x => x.id === p1.id).reject_reason], ['rejected', 'Enthält Namen']);
  await moderate(p2.id, 'approve');
  await moderate(p2.id, 'remove', 'Doppelt');
  await as(F); assert.match(await err(`select restore_zettel($1)`, [p2.id]), /forbidden/);
  await moderate(p2.id, 'restore');
  await root(); assert.equal(await one(`select status from zettel where id = $1`, [p2.id]), 'visible');
  await moderate(p2.id, 'recheck');
  await moderate(p2.id, 'purge');
  await root();
  assert.equal((await q(`select 1 from zettel where id = $1`, [p2.id])).length, 0);
  const log = (await q(`select action, reason from audit_log where target_id = $1 order by id`, [p2.id])).map(r => `${r.action}:${r.reason ?? ''}`);
  assert.deepEqual(log, ['approve:', 'remove:Doppelt', 'restore:', 'recheck:', 'purge:']);
  await as(ADMIN);
  await q(`select admin_set_cohorts($1, $2)`, [p1.id, [GUS12]]);
  await root(); assert.deepEqual(await one(`select cohorts from zettel where id = $1`, [p1.id]), [GUS12]);
  await as(ADMIN);
  assert.ok(await one(`select admin_open_count()`) >= 1);
  assert.deepEqual(await one(`select admin_get_moderation()`), { mode: 'erste', first_n: 2 });
  assert.match(await err(`select admin_set_moderation('bald', 2)`), /bad_meta/);
});

test('profiles_guard: admin flags change only via admin functions or the SQL editor, and is_admin changes are logged', async () => {
  await as(ADMIN); await q(`select admin_ban($1, true)`, [C]);
  await root(); assert.equal(await one(`select banned from profiles where id = $1`, [C]), true);
  // A buggy function running for a signed-in user must not be able to make anyone admin.
  await db.exec(`reset role; set request.jwt.claim.sub = '${A}';`);
  assert.match(await err(`update profiles set is_admin = true where id = $1`, [A]), /forbidden/);
  await root();
  await q(`update profiles set is_admin = true where id = $1`, [F]);
  await q(`update profiles set is_admin = false where id = $1`, [F]);
  assert.equal(await one(`select count(*)::int from audit_log where action = 'set_admin' and target_id = $1`, [F]), 2);
  await svc();
  assert.match(await err(`select svc_begin_upload($1, $2::jsonb)`, [C, JSON.stringify({ title: 'x', subject_id: 'mathe', category: 'lernzettel', kind: 'images', pages: 1, cohorts: [] })]), /banned/);
  await as(ADMIN); await q(`select admin_ban($1, false)`, [C]);
});

test('rate limit: 20 upload starts in 10 minutes, then rate_limited', async () => {
  for (let i = 0; i < 20; i++) await begin(B);
  await svc();
  assert.match(await err(`select svc_begin_upload($1, $2::jsonb)`, [B, JSON.stringify({ title: 'x', subject_id: 'mathe', category: 'lernzettel', kind: 'images', pages: 1, cohorts: [] })]), /rate_limited/);
});

test('clean-up: old unfinished uploads, old quarantine files and orphans are collected; files in use are not', async () => {
  const { id } = await upload(E);
  await root();
  await q(`update zettel set created_at = now() - interval '25 hours' where owner = $1 and status = 'uploading'`, [B]);
  await q(`insert into storage.objects (bucket_id, name, created_at) values ('materials', 'q/x/y/file.pdf', now() - interval '2 days'), ('materials', 'q/x/z/file.pdf', now()), ('materials', $1, now() - interval '2 days'), ('materials', $2, now() - interval '2 days')`, [`${E}/orphan.jpg`, `${E}/${id}.thumb.jpg`]);
  await svc();
  const got = (await rows(`select x from svc_purge_collect() x`)).map(x => `${x.bucket}:${x.path}`);
  assert.ok(got.includes('materials:q/x/y/file.pdf')); assert.ok(got.includes(`materials:${E}/orphan.jpg`));
  assert.ok(!got.includes('materials:q/x/z/file.pdf')); assert.ok(!got.includes(`materials:${E}/${id}.thumb.jpg`));
  await root(); assert.equal(await one(`select count(*)::int from zettel where owner = $1 and status = 'uploading'`, [B]), 0);
  await svc(); await q(`select svc_purge_done($1::jsonb)`, [JSON.stringify(got.map(g => { const [bucket, ...p] = g.split(':'); return { bucket, path: p.join(':'), ok: true }; }))]);
  await root(); assert.equal(await one(`select count(*)::int from storage_purge_queue`), 0);
});

test('storage: a new file is readable exactly when its note is, never without login', async () => {
  const live = await upload(A), wait = { id: (await begin(A)).id };
  await moderate(live.id, 'approve');
  await finish(A, wait.id);
  await root();
  await q(`update zettel set status = 'pending' where id = $1`, [wait.id]);
  await q(`insert into storage.objects (bucket_id, name) values ('materials', $1), ('materials', $2)`, [`${A}/${live.id}.thumb.jpg`, `${A}/${wait.id}.thumb.jpg`]);
  const files = async () => (await q(`select name from storage.objects where bucket_id = 'materials' and name like $1 order by name`, [`${A}/%`])).map(r => r.name);
  await as(B); assert.deepEqual(await files(), [`${A}/${live.id}.thumb.jpg`]);
  await as(A); assert.equal((await files()).length, 2);
  await anon(); assert.deepEqual(await files(), []);
});

test('admin storage numbers and emptying the trash', async () => {
  const { id } = await upload(E);
  await as(E); await one(`select delete_zettel($1)`, [id]);
  await root(); await q(`update storage.objects set metadata = '{"size": 1000}'`);
  await as(ADMIN);
  const u = await one(`select admin_storage_usage()`);
  assert.ok(u.total_bytes >= 1000); assert.ok(u.trash_bytes >= 2000);
  assert.ok(await one(`select admin_empty_trash()`) >= 1);
  await root(); assert.equal(await one(`select count(*)::int from zettel where status = 'deleted'`), 0);
});
