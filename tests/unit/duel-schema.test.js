import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

// Live duels (supabase/klasse.sql): only inside one class, points by the server, realtime only for the right people.
let db;
const A = '00000000-0000-4000-8000-00000000000a', B = '00000000-0000-4000-8000-00000000000b', C = '00000000-0000-4000-8000-00000000000c', D = '00000000-0000-4000-8000-00000000000d';
const root = () => db.exec(`reset role; set request.jwt.claim.sub = ''; set realtime.topic = '';`);
const as = id => db.exec(`reset role; set request.jwt.claim.sub = '${id}'; set role authenticated;`);
const q = async (sql, p) => (await db.query(sql, p)).rows;
const err = async (sql, p) => { try { await db.query(sql, p); } catch (e) { return e.message; } return 'no error'; };
const one = async (sql, p) => Object.values((await q(sql, p))[0])[0];
const QS = JSON.stringify([{ topicId: 'ma-kubisch', qi: 0 }, { topicId: 'ma-kubisch', qi: 1 }, { topicId: 'ma-lgs', qi: 2 }]);
const SET = JSON.stringify({ scope: 'subject', id: 'mathe', label: 'Mathe', count: 5, level: 'leicht', build: 'abc123' });
const newDuel = () => one(`select create_duel($1::jsonb, $2::jsonb)`, [SET, QS]);
let classId, code, duelId;

before(async () => {
  db = new PGlite();
  await db.exec(readFileSync('tests/unit/support/supabase-stub.sql', 'utf8'));
  await db.exec(readFileSync('supabase/schema.sql', 'utf8'));
  await db.exec(readFileSync('supabase/klasse.sql', 'utf8'));
  await db.exec(readFileSync('supabase/klasse.sql', 'utf8')); // runs twice without error
  for (const [id, email, name] of [[A, 'a@x.de', 'Noel'], [B, 'b@x.de', 'Hermine'], [C, 'c@x.de', 'Cleo'], [D, 'd@x.de', 'Dana']]) {
    await q(`insert into auth.users (id, email) values ($1, $2)`, [id, email]);
    await q(`insert into user_state (user_id, state) values ($1, $2)`, [id, JSON.stringify({ profile: { name } })]);
  }
  await as(A); ({ id: classId, code } = await one(`select create_class('FOW12')`));
  await as(B); await one(`select join_class($1)`, [code]);
  await as(C); await one(`select create_class('Andere')`);
});

test('without a class there are no duels; broken question lists are refused', async () => {
  await as(D);
  assert.match(await err(`select create_duel($1::jsonb, $2::jsonb)`, [SET, QS]), /no_class/);
  await as(A);
  const many = JSON.stringify(Array.from({ length: 16 }, (_, i) => ({ topicId: 'ma-lgs', qi: i % 6 })));
  for (const bad of ['[]', many, '[{"topicId": 5, "qi": 0}]', '[{"topicId": "ma-lgs", "qi": "x"}]', '[{"topicId": "ma-lgs", "qi": 1.5}]', '{"a": 1}'])
    assert.match(await err(`select create_duel($1::jsonb, $2::jsonb)`, [SET, bad]), /bad_duel/, bad);
});

test('a duel from start to result: first answer counts, points by speed, winner by points', async () => {
  await as(A); duelId = await newDuel();
  await as(B);
  const joined = await one(`select join_duel($1)`, [duelId]);
  assert.equal(joined.role, 'guest'); assert.equal(joined.host_name, 'Noel'); assert.equal(joined.guest_name, 'Hermine'); assert.equal(joined.status, 'lobby');
  assert.deepEqual(joined.questions, JSON.parse(QS));
  assert.equal(joined.settings.label, 'Mathe');
  assert.match(await err(`select start_duel($1)`, [duelId]), /forbidden|permission/); // only the host starts
  await as(A);
  await q(`select start_duel($1)`, [duelId]);
  assert.equal((await one(`select duel_state($1)`, [duelId])).cur_idx, 0);
  assert.match(await err(`select submit_answer($1, 1, true, 0)`, [duelId]), /bad_idx/); // not asked yet
  assert.deepEqual(await one(`select submit_answer($1, 0, true, 0)`, [duelId]), { count: 1 }); // 150
  await as(B);
  assert.deepEqual(await one(`select submit_answer($1, 0, true, 20000)`, [duelId]), { count: 2 }); // 100
  assert.deepEqual(await one(`select submit_answer($1, 0, false, 0)`, [duelId]), { count: 2 }); // second answer ignored
  await as(A);
  await q(`select set_question($1, 1)`, [duelId]);
  assert.match(await err(`select set_question($1, 3)`, [duelId]), /bad_idx/);
  await q(`select submit_answer($1, 1, false, 100)`, [duelId]); // 0
  await as(B); await q(`select submit_answer($1, 1, true, 30000)`, [duelId]); // too slow is clamped: 100
  await as(A); await q(`select set_question($1, 2)`, [duelId]);
  await q(`select submit_answer($1, 2, true, 10000)`, [duelId]); // 125, B does not answer
  const done = await one(`select finish_duel($1)`, [duelId]);
  assert.equal(done.status, 'done');
  assert.deepEqual(done.totals, { me: 275, them: 200 });
  assert.equal(done.result, 'win');
  assert.deepEqual(done.answers.filter(a => a.who === 'me').map(a => a.points), [150, 0, 125]);
  await as(B);
  const theirs = await one(`select duel_state($1)`, [duelId]);
  assert.equal(theirs.result, 'loss'); assert.deepEqual(theirs.totals, { me: 200, them: 275 });
  assert.match(await err(`select submit_answer($1, 2, true, 0)`, [duelId]), /duel_over/);
});

test('the class sees open duels and my last results; the ranking counts wins of this week', async () => {
  await as(A);
  const mine = await one(`select class_duels()`);
  assert.equal(mine.recent[0].opponent, 'Hermine');
  assert.deepEqual([mine.recent[0].mine, mine.recent[0].theirs, mine.recent[0].result], [275, 200, 'win']);
  await as(B);
  const open = await newDuel();
  assert.deepEqual((await one(`select class_duels()`)).open, []); // not my own
  await as(A);
  const list = (await one(`select class_duels()`)).open;
  assert.deepEqual(list.map(d => [d.id, d.host_name, d.settings.label]), [[open, 'Hermine', 'Mathe']]);
  const o = await one(`select class_overview()`);
  assert.deepEqual(o.members.map(m => [m.name, Number(m.week_wins)]), [['Hermine', 0], ['Noel', 1]]); // same XP: by name
  for (const bad of ['a@x.de', A, B]) assert.equal(JSON.stringify(await one(`select class_duels()`)).includes(bad), false, bad);
});

test('strangers cannot join or read; a taken duel cannot be joined twice', async () => {
  await as(B); const d = await newDuel();
  await as(C);
  assert.match(await err(`select join_duel($1)`, [d]), /not_your_class/);
  assert.match(await err(`select duel_state($1)`, [d]), /forbidden|permission/);
  await as(D); await one(`select join_class($1)`, [code]);
  await as(A); assert.equal((await one(`select join_duel($1)`, [d])).role, 'guest');
  await as(D);
  assert.match(await err(`select join_duel($1)`, [d]), /duel_taken/);
  assert.match(await err(`select join_duel($1)`, [duelId]), /duel_over/);
  assert.match(await err(`select * from duels`), /permission denied/);
  assert.match(await err(`select * from duel_answers`), /permission denied/);
});

test('giving up: in the lobby the guest frees the seat, while running the other one wins', async () => {
  await as(B); const d = await newDuel();
  await as(A); await one(`select join_duel($1)`, [d]); await q(`select cancel_duel($1)`, [d]);
  await as(D); assert.equal((await one(`select join_duel($1)`, [d])).role, 'guest'); // seat is free again
  await as(B); await q(`select start_duel($1)`, [d]);
  await as(D); await q(`select cancel_duel($1)`, [d]);
  await as(B);
  const s = await one(`select duel_state($1)`, [d]);
  assert.deepEqual([s.status, s.result, s.ended_reason], ['done', 'win', 'forfeit']);
  const h = await newDuel(); await q(`select cancel_duel($1)`, [h]);
  assert.equal((await one(`select duel_state($1)`, [h])).status, 'cancelled');
});

test('a new duel replaces my open one; duels older than 15 minutes count as cancelled; leaving the class ends my duels', async () => {
  await as(A);
  const first = await newDuel(); const second = await newDuel();
  assert.equal((await one(`select duel_state($1)`, [first])).status, 'cancelled');
  await root(); await q(`update duels set created_at = now() - interval '16 minutes' where id = $1`, [second]);
  await as(A); assert.equal((await one(`select duel_state($1)`, [second])).status, 'cancelled');
  await as(D); const third = await newDuel(); await q(`select leave_class()`);
  await root(); assert.equal(await one(`select status from duels where id = $1`, [third]), 'cancelled');
  await as(D); await one(`select join_class($1)`, [code]);
});

test('realtime: only my class hears class:<id>, only host and guest hear duel:<id>', async () => {
  await root();
  await q(`insert into realtime.messages (topic, payload) values ($1, '{}'), ($2, '{}')`, [`class:${classId}`, `duel:${duelId}`]);
  const can = async (who, topic) => { await as(who); return one(`select can_use_topic($1)`, [topic]); };
  assert.equal(await can(A, `class:${classId}`), true);
  assert.equal(await can(C, `class:${classId}`), false);
  assert.equal(await can(B, `duel:${duelId}`), true);
  assert.equal(await can(D, `duel:${duelId}`), false); // same class, not in this duel
  for (const t of ['duel:kaputt', 'class:', 'other:' + classId, null]) assert.equal(await can(A, t), false, String(t));
  const seen = async (who, topic) => { await as(who); await db.exec(`set realtime.topic = '${topic}'`); return (await q(`select * from realtime.messages`)).length; };
  assert.ok(await seen(A, `class:${classId}`) > 0);
  assert.equal(await seen(C, `class:${classId}`), 0);
  await as(C); await db.exec(`set realtime.topic = 'class:${classId}'`);
  assert.match(await err(`insert into realtime.messages (topic, payload) values ($1, '{}')`, [`class:${classId}`]), /row-level security/);
  await as(A); await db.exec(`set realtime.topic = 'duel:${duelId}'`);
  await q(`insert into realtime.messages (topic, payload) values ($1, '{}')`, [`duel:${duelId}`]);
  await root();
});

test("overview shows each member's look, but only safe ids", async () => {
  await root();
  await q(`update user_state set state = jsonb_set(state, '{profile,look}', $2::jsonb) where user_id = $1`, [A, JSON.stringify({ avatar: 'cool', frame: 'lila', title: 'quizfan' })]);
  await q(`update user_state set state = jsonb_set(state, '{profile,look}', $2::jsonb) where user_id = $1`, [B, JSON.stringify({ avatar: '<img src=x>', frame: 5, title: 'a'.repeat(40) })]);
  await as(A);
  const m = Object.fromEntries((await one(`select class_overview()`)).members.map(x => [x.name, x.look]));
  assert.deepEqual(m.Noel, { avatar: 'cool', frame: 'lila', title: 'quizfan' });
  assert.deepEqual(m.Hermine, { avatar: null, frame: null, title: null });
});
