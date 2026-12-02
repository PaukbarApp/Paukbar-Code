import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

// Short update for a live database that already has the older schema.sql (easier to paste on a phone).
let db;
const A = '00000000-0000-4000-8000-00000000000a', B = '00000000-0000-4000-8000-00000000000b';
const pic = (o, n) => `${o}/00000000-0000-4000-8000-${String(n).padStart(12, '0')}.jpg`;
const as = id => db.exec(`reset role; set request.jwt.claim.sub = '${id}'; set role authenticated;`);
const q = async (sql, p) => (await db.query(sql, p)).rows;
const one = async (sql, p) => Object.values((await q(sql, p))[0])[0];

before(async () => {
  db = new PGlite();
  await db.exec(readFileSync('tests/unit/support/supabase-stub.sql', 'utf8'));
  await db.exec(readFileSync('tests/unit/support/schema-before-2026-12-02.sql', 'utf8')); // what the server has now
  for (const [id, email] of [[A, 'a@x.de'], [B, 'b@x.de']]) await q(`insert into auth.users (id, email) values ($1, $2)`, [id, email]);
  await as(A);
  await q(`insert into zettel (title, subject_id, image_path) values ('Alt', 'lg4', $1)`, [pic(A, 1)]);
  await db.exec(`reset role; update profiles set is_admin = true where id = '${B}';`);
  for (let i = 0; i < 2; i++) await db.exec(readFileSync('supabase/update-2026-12-02.sql', 'utf8')); // can run twice
});

test('update: old notes stay, new notes get a class and several pages, admin sees and deletes all pages', async () => {
  await as(A);
  await q(`insert into zettel (title, subject_id, image_path, cohort, more_paths) values ('Neu', 'lg4', $1, 'fachabi-wirtschaft-12', $2)`, [pic(A, 2), [pic(A, 3)]]);
  assert.deepEqual((await q(`select title, cohort, more_paths from zettel order by title`)).map(r => [r.title, r.cohort, r.more_paths.length]), [['Alt', null, 0], ['Neu', 'fachabi-wirtschaft-12', 1]]);
  await as(B);
  const neu = (await q(`select id, more_paths from admin_pending() where title = 'Neu'`))[0];
  assert.equal(neu.more_paths.length, 1);
  assert.deepEqual(await one(`select admin_delete($1)`, [neu.id]), [pic(A, 2), pic(A, 3)]);
});

// The 2026-12-02 update matched schema.sql as it was then (before Börse phase 1, which needs the full schema.sql).
test('update: the result is the same as the full schema.sql of that day (same columns and checks)', async () => {
  const full = new PGlite();
  await full.exec(readFileSync('tests/unit/support/supabase-stub.sql', 'utf8'));
  await full.exec(readFileSync('tests/unit/support/schema-before-boerse.sql', 'utf8'));
  const cols = async d => (await d.query(`select column_name, data_type from information_schema.columns where table_name = 'zettel' order by column_name`)).rows.map(r => `${r.column_name}:${r.data_type}`);
  const checks = async d => (await d.query(`select conname from pg_constraint where conrelid = 'public.zettel'::regclass and contype = 'c' order by conname`)).rows.map(r => r.conname);
  await db.exec('reset role');
  assert.deepEqual(await cols(db), await cols(full));
  assert.deepEqual(await checks(db), await checks(full));
});
