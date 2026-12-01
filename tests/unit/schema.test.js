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
const post = (title = 'Zettel') => q(`insert into zettel (title, subject_id, image_path) values ($1, 'mathe', 'x/y.jpg') returning id, status`, [title]);

before(async () => {
  db = new PGlite();
  await db.exec(readFileSync('tests/unit/support/supabase-stub.sql', 'utf8'));
  await db.exec(readFileSync('supabase/schema.sql', 'utf8'));
  await db.exec(readFileSync('supabase/schema.sql', 'utf8')); // runs twice without error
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

test('first 3 notes are pending, then notes go live; anon sees only visible', async () => {
  await as(B);
  const ids = [];
  for (let i = 0; i < 3; i++) { const [r] = await post(`B${i}`); assert.equal(r.status, 'pending'); ids.push(r.id); }
  await anon();
  assert.equal((await q(`select * from zettel where owner = $1`, [B])).length, 0);
  await as(ADMIN);
  for (const id of ids) await q(`select admin_set_status($1, 'visible')`, [id]);
  await as(B);
  assert.equal((await post('B4'))[0].status, 'visible');
  await anon();
  assert.equal((await q(`select * from zettel where owner = $1`, [B])).length, 4);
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
  await as(C);
  assert.match(await err(`insert into zettel (title, subject_id, image_path) values ('x', 'mathe', 'c.jpg')`), /banned/);
});

test('delete_my_account removes everything of the caller only', async () => {
  await as(D); await q(`insert into user_state (user_id, state) values ($1, '{}')`, [D]); await post('D1');
  await q(`select delete_my_account()`);
  await root();
  assert.equal((await q(`select * from profiles where id = $1`, [D])).length, 0);
  assert.equal((await q(`select * from user_state where user_id = $1`, [D])).length, 0);
  assert.equal((await q(`select * from zettel where owner = $1`, [D])).length, 0);
  assert.equal((await q(`select * from profiles where id = $1`, [A])).length, 1);
});
