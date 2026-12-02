import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

// Class timetable (klasse.sql) and the class of a Börse note (schema.sql).
let db;
const A = '00000000-0000-4000-8000-00000000000a', B = '00000000-0000-4000-8000-00000000000b', C = '00000000-0000-4000-8000-00000000000c', D = '00000000-0000-4000-8000-00000000000d';
const as = id => db.exec(`reset role; set request.jwt.claim.sub = '${id}'; set role authenticated;`);
const q = async (sql, p) => (await db.query(sql, p)).rows;
const err = async (sql, p) => { try { await db.query(sql, p); } catch (e) { return e.message; } return 'no error'; };
const one = async (sql, p) => Object.values((await q(sql, p))[0])[0];
const P = JSON.stringify([{ from: '07:45', to: '08:30' }, { from: '08:30', to: '09:15' }]);
let base = null; // updated_at of the plan this screen loaded
const save = async (mode, anchor, cells, periods = P) => { const r = await one(`select save_timetable($1, $2::date, $3::jsonb, $4::jsonb, $5::timestamptz)`, [mode, anchor, periods, JSON.stringify(cells), base]); base = r.updated_at; return r; };

before(async () => {
  db = new PGlite();
  await db.exec(readFileSync('tests/unit/support/supabase-stub.sql', 'utf8'));
  for (let i = 0; i < 2; i++) { await db.exec(readFileSync('supabase/schema.sql', 'utf8')); await db.exec(readFileSync('supabase/klasse.sql', 'utf8')); }
  for (const [id, email, name] of [[A, 'a@x.de', 'Noel'], [B, 'b@x.de', 'Hermine'], [C, 'c@x.de', 'Cleo'], [D, 'd@x.de', 'Dana']]) {
    await q(`insert into auth.users (id, email) values ($1, $2)`, [id, email]);
    await q(`insert into user_state (user_id, state) values ($1, $2)`, [id, JSON.stringify({ profile: { name } })]);
  }
  await as(A); const { code } = await one(`select create_class('FOW12')`);
  await as(B); await one(`select join_class($1)`, [code]);
  await as(C); await one(`select create_class('Andere')`);
});

test('timetable: every member can change it, the class sees who changed it last', async () => {
  await as(A);
  assert.equal(await one(`select get_timetable()`), null);
  await save('normal', null, { A: { '0-0': { s: 'Mathe', r: 'B12', c: '#5527d8' } } });
  await as(B);
  const t = await one(`select get_timetable()`);
  base = t.updated_at;
  assert.deepEqual([t.mode, t.anchor, t.cells.A['0-0'].s, t.updated_by_name, t.periods.length], ['normal', null, 'Mathe', 'Noel', 2]);
  await save('ab', '2026-11-30', { A: {}, B: { '4-1': { s: 'Sport' } } });
  await as(A);
  const u = await one(`select get_timetable()`);
  assert.deepEqual([u.mode, u.anchor, u.cells.B['4-1'].s, u.updated_by_name], ['ab', '2026-11-30', 'Sport', 'Hermine']);
  for (const bad of [A, B, 'b@x.de']) assert.equal(JSON.stringify(u).includes(bad), false);
});

test('timetable: other classes and people without a class cannot see or change it', async () => {
  await as(C);
  assert.equal(await one(`select get_timetable()`), null);
  base = null;
  await save('normal', null, { A: { '0-0': { s: 'Fremd' } } });
  await as(A);
  assert.equal((await one(`select get_timetable()`)).cells.B['4-1'].s, 'Sport'); // untouched
  await as(D);
  assert.match(await err(`select save_timetable('normal', null, '[]'::jsonb, '{}'::jsonb, null)`), /no_class/);
  assert.match(await err(`select * from class_timetable`), /permission denied/);
});

test('timetable: broken or huge data is refused', async () => {
  await as(A);
  assert.match(await err(`select save_timetable('quatsch', null, '[]'::jsonb, '{}'::jsonb, null)`), /bad_timetable/);
  const many = JSON.stringify(Array.from({ length: 13 }, () => ({ from: '08:00', to: '08:45' })));
  assert.match(await err(`select save_timetable('normal', null, $1::jsonb, '{}'::jsonb, null)`, [many]), /bad_timetable/);
  const huge = { A: Object.fromEntries(Array.from({ length: 60 }, (_, i) => [`${i % 5}-${i % 12}`, { s: 'x'.repeat(400) }])) };
  assert.match(await err(`select save_timetable('normal', null, '[]'::jsonb, $1::jsonb, null)`, [JSON.stringify(huge)]), /bad_timetable/);
});

test('Börse: a note can carry its class (Bildungsgang + Jahrgang), old notes have none', async () => {
  await as(A);
  await q(`insert into zettel (title, subject_id, image_path, cohort) values ('Zinsen', 'lg4', '${A}/00000000-0000-4000-8000-0000000000a1.jpg', 'fachabi-wirtschaft-12')`);
  await q(`insert into zettel (title, subject_id, image_path) values ('Alt', 'lg4', '${A}/00000000-0000-4000-8000-0000000000b1.jpg')`);
  assert.match(await err(`insert into zettel (title, subject_id, image_path, cohort) values ('x', 'lg4', '${A}/00000000-0000-4000-8000-0000000000c1.jpg', 'Klasse 12!')`), /check constraint|violates/);
  const rows = await q(`select title, cohort from zettel order by title`);
  assert.deepEqual(rows.map(r => [r.title, r.cohort]), [['Alt', null], ['Zinsen', 'fachabi-wirtschaft-12']]);
});

test('timetable: a screen that loaded an older plan cannot overwrite a newer one', async () => {
  await as(A);
  const mine = (await one(`select get_timetable()`)).updated_at;
  await as(B);
  base = (await one(`select get_timetable()`)).updated_at;
  await save('ab', '2026-11-30', { A: { '1-1': { s: 'Bio' } }, B: {} }); // Hermine saves first
  await as(A);
  assert.match(await err(`select save_timetable('normal', null, '[]'::jsonb, '{}'::jsonb, $1::timestamptz)`, [mine]), /timetable_changed/);
  assert.match(await err(`select save_timetable('normal', null, '[]'::jsonb, '{}'::jsonb, null)`), /timetable_changed/); // "set up" on an old screen
  assert.equal((await one(`select get_timetable()`)).cells.A['1-1'].s, 'Bio');
});
