import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

// Before Börse phase 1 (the server may still run it until schema.sql is run again): a note with several
// pages is ONE row (cover in image_path, further pages in more_paths), made by the old client insert.
let db;
const A = '00000000-0000-4000-8000-00000000000a', B = '00000000-0000-4000-8000-00000000000b';
const pic = (owner, n) => `${owner}/00000000-0000-4000-8000-${String(n).padStart(12, '0')}.jpg`;
const root = () => db.exec(`reset role; set request.jwt.claim.sub = '';`);
const as = id => db.exec(`reset role; set request.jwt.claim.sub = '${id}'; set role authenticated;`);
const q = async (sql, p) => (await db.query(sql, p)).rows;
const err = async (sql, p) => { try { await db.query(sql, p); } catch (e) { return e.message; } return 'no error'; };
const one = async (sql, p) => Object.values((await q(sql, p))[0])[0];

before(async () => {
  db = new PGlite();
  await db.exec(readFileSync('tests/unit/support/supabase-stub.sql', 'utf8'));
  for (let i = 0; i < 2; i++) await db.exec(readFileSync('tests/unit/support/schema-before-boerse.sql', 'utf8'));
  for (const [id, email] of [[A, 'a@x.de'], [B, 'b@x.de']]) await q(`insert into auth.users (id, email) values ($1, $2)`, [id, email]);
  await root(); await q(`update profiles set is_admin = true where id = $1`, [B]);
});

test('one note, several pages: all pictures must be the own uploads, at most 6 pages', async () => {
  await as(A);
  const id = await one(`insert into zettel (title, subject_id, image_path, more_paths) values ('Zinsen', 'lg4', $1, $2) returning id`, [pic(A, 1), [pic(A, 2), pic(A, 3)]]);
  assert.deepEqual((await q(`select more_paths from zettel where id = $1`, [id]))[0].more_paths, [pic(A, 2), pic(A, 3)]);
  assert.match(await err(`insert into zettel (title, subject_id, image_path, more_paths) values ('x', 'lg4', $1, $2)`, [pic(A, 4), [pic(B, 5)]]), /bad_image_path/); // someone else's picture
  assert.match(await err(`insert into zettel (title, subject_id, image_path, more_paths) values ('x', 'lg4', $1, $2)`, [pic(A, 6), ['../x.jpg']]), /bad_image_path/);
  const six = [7, 8, 9, 10, 11, 12].map(n => pic(A, n));
  assert.match(await err(`insert into zettel (title, subject_id, image_path, more_paths) values ('x', 'lg4', $1, $2)`, [pic(A, 13), six]), /check constraint|violates/);
  assert.equal(await one(`select count(*)::int from zettel`), 1);
});

test('admin sees all pages when checking and deleting removes all pictures', async () => {
  await as(B);
  const p = await q(`select title, image_path, more_paths from admin_pending()`);
  assert.deepEqual(p.map(r => [r.title, r.more_paths.length]), [['Zinsen', 2]]);
  const id = await one(`select id from admin_pending()`);
  assert.deepEqual(await one(`select admin_delete($1)`, [id]), [pic(A, 1), pic(A, 2), pic(A, 3)]);
});
