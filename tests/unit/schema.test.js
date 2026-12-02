import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

let db;
const A = '00000000-0000-4000-8000-00000000000a';
const B = '00000000-0000-4000-8000-00000000000b';
const C = '00000000-0000-4000-8000-00000000000c';
const D = '00000000-0000-4000-8000-00000000000d';
const ADMIN = '00000000-0000-4000-8000-0000000000ad';
const root = () => db.exec(`reset role; set request.jwt.claim.sub = '';`);
const as = id => db.exec(`reset role; set request.jwt.claim.sub = '${id}'; set role authenticated;`);
const anon = () => db.exec(`reset role; set request.jwt.claim.sub = ''; set role anon;`);
const q = async (sql, p) => (await db.query(sql, p)).rows;
const err = async (sql, p) => { try { await db.query(sql, p); } catch (e) { return e.message; } return 'no error'; };
const svc = () => db.exec(`reset role; set request.jwt.claim.sub = ''; set role service_role;`);
// Uploads go through the server functions (Edge Function "materials"); see boerse-schema.test.js.
const post = async (title = 'Zettel', uid) => {
  await svc();
  const { id } = (await q(`select svc_begin_upload($1, $2::jsonb) as r`, [uid, JSON.stringify({ title, subject_id: 'mathe', category: 'lernzettel', kind: 'images', pages: 1, cohorts: [] })]))[0].r;
  const { status } = (await q(`select svc_finish_upload($1, $2, $3::jsonb) as r`, [uid, id, JSON.stringify({ image_path: `${uid}/${id}-p1.jpg`, thumb_path: `${uid}/${id}.thumb.jpg`, file_size: 100, page_count: 1 })]))[0].r;
  return [{ id, status }];
};

before(async () => {
  db = new PGlite();
  await db.exec(readFileSync('tests/unit/support/supabase-stub.sql', 'utf8'));
  await db.exec(readFileSync('supabase/schema.sql', 'utf8'));
  await db.exec(readFileSync('supabase/schema.sql', 'utf8')); // runs twice without error
  await db.exec(readFileSync('supabase/storage.sql', 'utf8'));
  for (const [id, email] of [[A, 'a@x.de'], [B, 'b@x.de'], [C, 'c@x.de'], [D, 'd@x.de'], [ADMIN, 'boss@x.de']]) await q(`insert into auth.users (id, email) values ($1, $2)`, [id, email]);
  await q(`update profiles set is_admin = true where id = $1`, [ADMIN]);
});

test('a user can neither read nor change another user\'s state', async () => {
  await as(A); await q(`insert into user_state (user_id, state) values ($1, '{"xp": 5}')`, [A]);
  await as(B);
  assert.equal((await q(`select * from user_state`)).length, 0);
  await q(`update user_state set state = '{"xp": 999}' where user_id = $1`, [A]);
  await root();
  assert.equal((await q(`select state->>'xp' as xp from user_state where user_id = $1`, [A]))[0].xp, '5');
});

test('users cannot make themselves admin; newsletter switch works', async () => {
  await as(A);
  assert.match(await err(`update profiles set is_admin = true where id = $1`, [A]), /permission denied/);
  await q(`update profiles set newsletter = true where id = $1`, [A]);
  await root();
  const [p] = await q(`select is_admin, newsletter, newsletter_at from profiles where id = $1`, [A]);
  assert.equal(p.is_admin, false); assert.equal(p.newsletter, true); assert.ok(p.newsletter_at);
});

test('anon sees only visible notes and cannot post', async () => {
  await anon();
  assert.match(await err(`insert into zettel (title, subject_id, image_path) values ('x', 'mathe', 'a.jpg')`), /permission denied|not_signed_in|row-level security/);
});

test('first 2 uploads wait for approval, then uploads go live; signed-in users see live ones, anon never new ones', async () => {
  const ids = [];
  for (let i = 0; i < 2; i++) { const [r] = await post(`B${i}`, B); assert.equal(r.status, 'pending'); ids.push(r.id); }
  await as(A);
  assert.equal((await q(`select * from zettel where owner = $1`, [B])).length, 0);
  await as(ADMIN);
  for (const id of ids) await q(`select admin_set_status($1, 'visible')`, [id]);
  assert.equal((await post('B4', B))[0].status, 'visible');
  await as(A);
  assert.equal((await q(`select * from zettel where owner = $1`, [B])).length, 3);
  await anon();
  assert.equal((await q(`select * from zettel where owner = $1`, [B])).length, 0);
});

test('three different reporters hide a note; reporting twice is refused', async () => {
  await as(B); const [{ id }] = await q(`select id from zettel where title = 'B4'`);
  await as(A); await q(`insert into zettel_reports (zettel_id) values ($1)`, [id]);
  assert.match(await err(`insert into zettel_reports (zettel_id) values ($1)`, [id]), /duplicate|unique/);
  await as(C); await q(`insert into zettel_reports (zettel_id) values ($1)`, [id]);
  await as(D); await q(`insert into zettel_reports (zettel_id) values ($1)`, [id]);
  await root();
  assert.equal((await q(`select status from zettel where id = $1`, [id]))[0].status, 'hidden');
});

test('admin functions are forbidden for normal users; stats are aggregates', async () => {
  await as(A);
  assert.match(await err(`select admin_stats()`), /forbidden/);
  assert.match(await err(`select * from admin_newsletter()`), /forbidden/);
  await as(ADMIN);
  const [{ admin_stats: s }] = await q(`select admin_stats()`);
  assert.equal(s.users, 5);
  assert.equal(s.xp_total, 5);
  assert.equal(JSON.stringify(s).includes('@'), false);
  assert.deepEqual((await q(`select * from admin_newsletter()`)).map(r => r.email), ['a@x.de']);
});

test('a banned user cannot post', async () => {
  await as(ADMIN); await q(`select admin_ban($1, true)`, [C]);
  await svc();
  assert.match(await err(`select svc_begin_upload($1, $2::jsonb)`, [C, JSON.stringify({ title: 'x', subject_id: 'mathe', category: 'lernzettel', kind: 'images', pages: 1, cohorts: [] })]), /banned/);
});

test('delete_my_account removes everything of the caller only', async () => {
  await as(D); await q(`insert into user_state (user_id, state) values ($1, '{}')`, [D]); await post('D1', D);
  await as(D); await q(`select delete_my_account()`);
  await root();
  assert.equal((await q(`select * from profiles where id = $1`, [D])).length, 0);
  assert.equal((await q(`select * from user_state where user_id = $1`, [D])).length, 0);
  assert.equal((await q(`select * from zettel where owner = $1`, [D])).length, 0);
  assert.equal((await q(`select * from profiles where id = $1`, [A])).length, 1);
});

test('storage: own files are visible and deletable, others\' are not; admin may delete', async () => {
  await root();
  await q(`insert into storage.objects (bucket_id, name) values ('zettel', $1), ('zettel', $2)`, [`${A}/a.jpg`, `${B}/b.jpg`]);
  await as(A);
  assert.deepEqual((await q(`select name from storage.objects`)).map(r => r.name), [`${A}/a.jpg`]);
  assert.match(await err(`insert into storage.objects (bucket_id, name) values ('zettel', $1)`, [`${B}/evil.jpg`]), /row-level security/);
  await q(`delete from storage.objects where name = $1`, [`${B}/b.jpg`]);
  await q(`delete from storage.objects where name = $1`, [`${A}/a.jpg`]);
  await root();
  assert.deepEqual((await q(`select name from storage.objects`)).map(r => r.name), [`${B}/b.jpg`]);
  await as(ADMIN);
  await q(`delete from storage.objects where name = $1`, [`${B}/b.jpg`]);
  await root();
  assert.equal((await q(`select * from storage.objects`)).length, 0);
});

test('put_state refuses to overwrite a newer account state unless forced', async () => {
  await as(B);
  const put = async (xp, base, force = false) => (await q(`select put_state($1::jsonb, $2::timestamptz, $3) as r`, [JSON.stringify({ xp }), base, force]))[0].r;
  const first = await put(1, null);
  assert.equal(first.conflict, false);
  const second = await put(2, first.updated_at);
  assert.equal(second.conflict, false);
  const stale = await put(3, first.updated_at);
  assert.equal(stale.conflict, true);
  assert.equal((await q(`select state->>'xp' as xp from user_state where user_id = $1`, [B]))[0].xp, '2');
  assert.equal((await put(4, null)).conflict, true);
  const forced = await put(5, first.updated_at, true);
  assert.equal(forced.conflict, false);
  assert.equal((await q(`select state->>'xp' as xp from user_state where user_id = $1`, [B]))[0].xp, '5');
});
