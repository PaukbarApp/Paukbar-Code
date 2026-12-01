import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

let db;
const A = '00000000-0000-4000-8000-00000000000a', B = '00000000-0000-4000-8000-00000000000b', C = '00000000-0000-4000-8000-00000000000c', D = '00000000-0000-4000-8000-00000000000d';
const root = () => db.exec(`reset role; set request.jwt.claim.sub = '';`);
const as = id => db.exec(`reset role; set request.jwt.claim.sub = '${id}'; set role authenticated;`);
const q = async (sql, p) => (await db.query(sql, p)).rows;
const err = async (sql, p) => { try { await db.query(sql, p); } catch (e) { return e.message; } return 'no error'; };
const one = async (sql, p) => Object.values((await q(sql, p))[0])[0];
let code, classId;

before(async () => {
  db = new PGlite();
  await db.exec(readFileSync('tests/unit/support/supabase-stub.sql', 'utf8'));
  await db.exec(readFileSync('supabase/schema.sql', 'utf8'));
  await db.exec(readFileSync('supabase/klasse.sql', 'utf8'));
  await db.exec(readFileSync('supabase/klasse.sql', 'utf8')); // runs twice without error
  for (const [id, email] of [[A, 'a@x.de'], [B, 'b@x.de'], [C, 'c@x.de'], [D, 'd@x.de']]) await q(`insert into auth.users (id, email) values ($1, $2)`, [id, email]);
  const today = await one(`select to_char((now() at time zone 'Europe/Berlin')::date, 'YYYY-MM-DD')`);
  const old = await one(`select to_char((now() at time zone 'Europe/Berlin')::date - 8, 'YYYY-MM-DD')`);
  await q(`insert into user_state (user_id, state) values ($1, $2), ($3, $4)`, [A, JSON.stringify({ profile: { name: 'Noel' }, log: { [today]: { xp: 30 }, [old]: { xp: 50 } } }), B, JSON.stringify({ profile: { name: 'Hermine' } })]);
});

test('create a class: code like FOW12-7KQ; a second class is refused', async () => {
  await as(A);
  const c = await one(`select create_class('FOW 12!')`);
  assert.match(c.code, /^FOW12-[A-HJKMNP-Z2-9]{5}$/);
  assert.equal(c.name, 'FOW 12!');
  ({ code } = c); classId = c.id;
  assert.match(await err(`select create_class('Noch eine')`), /already_in_class/);
});

test('join with the code: case and spaces do not matter; wrong code and second class are refused', async () => {
  await as(B);
  assert.equal(await one(`select join_class('NOPE-12345')`), null); // wrong code: no error, just nothing
  const j = await one(`select join_class($1)`, [` ${code.toLowerCase().replace('-', '')} `]); // no dash, lower case, spaces
  assert.equal(j.id, classId);
  assert.equal((await one(`select join_class($1)`, [code])).id, classId); // joining again is fine
  await as(C);
  await one(`select create_class('Andere')`);
  assert.match(await err(`select join_class($1)`, [code]), /already_in_class/);
});

test('overview: names and this week\'s XP of my class only', async () => {
  await as(A);
  const o = await one(`select class_overview()`);
  assert.equal(o.class.code, code);
  assert.deepEqual(o.members.map(m => [m.name, Number(m.week_xp), m.me]), [['Noel', 30, true], ['Hermine', 0, false]]);
  const txt = JSON.stringify(o);
  for (const bad of ['@', 'Andere', 'user_id', A]) assert.equal(txt.includes(bad), false, bad);
});

test('class dates: members read, only the author changes, strangers see nothing', async () => {
  await as(A);
  await q(`insert into class_entries (class_id, ref, kind, title, date) values ($1, 'e1', 'exam', 'LG 4', '2026-12-02')`, [classId]);
  await as(B);
  assert.equal((await q(`select * from class_entries`)).length, 1);
  await q(`update class_entries set title = 'gehackt'`);
  await q(`delete from class_entries`);
  await as(C);
  assert.equal((await q(`select * from class_entries`)).length, 0);
  assert.match(await err(`insert into class_entries (class_id, ref, kind, title, date) values ($1, 'x', 'exam', 'fremd', '2026-12-02')`, [classId]), /row-level security/);
  await root();
  assert.equal(await one(`select title from class_entries where ref = 'e1'`), 'LG 4');
});

test('a member probing codes learns nothing; members cannot read the member table', async () => {
  const other = await (async () => { await as(C); return (await one(`select class_overview()`)).class.code; })();
  await as(B);
  assert.match(await err(`select join_class($1)`, [other]), /already_in_class/);
  assert.match(await err(`select join_class('FOW12-ZZZZZ')`), /already_in_class/); // same answer for a code that does not exist
  assert.match(await err(`select * from class_members`), /permission denied/);
});

test('too many wrong codes in a row are blocked for a while', async () => {
  await as(D);
  for (let i = 0; i < 10; i++) assert.equal(await one(`select join_class($1)`, [`XX-${String(i).padStart(5, '0')}`]), null);
  assert.match(await err(`select join_class('XX-99999')`), /too_many_attempts/);
});

test('subject colours must be plain hex colours', async () => {
  await as(B);
  const cid = (await one(`select class_overview()`)).class.id;
  assert.match(await err(`insert into class_entries (class_id, ref, kind, title, date, subject_color) values ($1, 'c1', 'exam', 'x', '2026-12-02', 'red;background:url(x)')`, [cid]), /check constraint|violates/);
  await q(`insert into class_entries (class_id, ref, kind, title, date, subject_color) values ($1, 'c2', 'exam', 'x', '2026-12-02', '#2f9e44')`, [cid]);
});

test('the last member leaving removes the class and its dates', async () => {
  await as(B); await q(`select leave_class()`);
  await as(A); assert.equal((await one(`select class_overview()`)).members.length, 1);
  await q(`select leave_class()`);
  assert.equal(await one(`select class_overview()`), null);
  await root();
  assert.equal((await q(`select * from classes where id = $1`, [classId])).length, 0);
  assert.equal((await q(`select * from class_entries where class_id = $1`, [classId])).length, 0);
});

