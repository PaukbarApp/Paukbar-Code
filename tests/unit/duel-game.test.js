import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFakeServer } from '../../src/server/fake.js';
import { createDuelGame, DUEL_TIMING } from '../../src/logic/duelGame.js';
import { defaultState } from '../../src/state/schema.js';

const T = { answerMs: 300, revealMs: 60, graceMs: 80, goneMs: 200, watchMs: 150 };
const tick = (ms = 10) => new Promise(r => setTimeout(r, ms));
const waitFor = async (cond, ms = 4000) => { const end = Date.now() + ms; while (!cond()) { if (Date.now() > end) throw new Error('waitFor: timeout'); await tick(); } };
const Q = n => Array.from({ length: n }, (_, i) => ({ topicId: 'ma-lgs', qi: i }));

// Two classmates on one fake server; the host created a duel with n questions and the guest joined.
async function pair(n = 3, { wrapGuest } = {}) {
  const server = createFakeServer();
  const noel = server._view('noel@x.de'), hermine = server._view('hermine@x.de');
  for (const [v, name] of [[noel, 'Noel'], [hermine, 'Hermine']]) { const s = defaultState(); s.profile.name = name; await v.putState(s, { force: true }); }
  await hermine.joinClass((await noel.createClass('FOW12')).code);
  const id = await noel.createDuel({ settings: { label: 'Mathe' }, questions: Q(n) });
  const log = { host: [], guest: [] };
  const h = { v: null }, g = { v: null };
  h.game = createDuelGame({ server: noel, duel: await noel.duelState(id), name: 'Noel', timing: T, onChange: v => { h.v = v; log.host.push(`${v.phase}:${v.idx}`); } });
  const gs = wrapGuest ? wrapGuest(hermine) : hermine;
  g.game = createDuelGame({ server: gs, duel: await hermine.joinDuel(id), name: 'Hermine', timing: T, onChange: v => { g.v = v; log.guest.push(`${v.phase}:${v.idx}`); } });
  await waitFor(() => h.v?.themOnline && g.v?.themOnline);
  return { server, noel, hermine, id, h, g, log };
}
const seen = (list, s) => list.includes(s);

test('default timing is 20 s per question and 30 s until someone counts as gone', () => {
  assert.equal(DUEL_TIMING.answerMs, 20000);
  assert.equal(DUEL_TIMING.goneMs, 30000);
});

test('a whole duel: same question for both, reveal after both answered, result from the server', async () => {
  const { h, g, log } = await pair(3);
  assert.equal(h.v.phase, 'lobby'); assert.equal(h.v.themName, 'Hermine'); assert.equal(g.v.themName, 'Noel');
  await h.game.start();
  for (let i = 0; i < 3; i++) {
    await waitFor(() => h.v.phase === 'question' && h.v.idx === i && g.v.phase === 'question' && g.v.idx === i);
    h.game.answer(true);
    await tick(20);
    g.game.answer(i !== 1);
    await waitFor(() => (h.v.phase === 'reveal' && h.v.idx === i) || h.v.phase === 'done');
  }
  await waitFor(() => h.v.phase === 'done' && g.v.phase === 'done');
  assert.equal(h.v.duel.result, 'win'); assert.equal(g.v.duel.result, 'loss');
  assert.equal(h.v.duel.totals.me, g.v.duel.totals.them);
  assert.ok(h.v.duel.totals.me > 400 && g.v.duel.totals.me > 200);
  for (const i of [0, 1, 2]) { assert.ok(seen(log.host, `reveal:${i}`), `host reveal ${i}`); assert.ok(seen(log.guest, `reveal:${i}`), `guest reveal ${i}`); }
  h.game.dispose(); g.game.dispose();
});

test('nobody answers: time runs out, reveal anyway, 0 points, draw', async () => {
  const { h, g } = await pair(1);
  await h.game.start();
  await waitFor(() => h.v.phase === 'done' && g.v.phase === 'done');
  assert.deepEqual([h.v.duel.totals, h.v.duel.result], [{ me: 0, them: 0 }, 'tie']);
  h.game.dispose(); g.game.dispose();
});

test('the guest gives up: the host sees the result at once and wins', async () => {
  const { h, g } = await pair(3);
  await h.game.start();
  await waitFor(() => g.v.phase === 'question');
  await g.game.quit();
  await waitFor(() => h.v.phase === 'done');
  assert.deepEqual([h.v.duel.result, h.v.duel.endedReason], ['win', 'forfeit']);
  assert.equal(g.v.phase, 'done');
  h.game.dispose(); g.game.dispose();
});

test('the guest just disappears: after the gone time the host ends the duel by points', async () => {
  const { h, g } = await pair(5);
  await h.game.start();
  await waitFor(() => g.v.phase === 'question' && h.v.phase === 'question');
  h.game.answer(true);
  g.game.dispose(); // app closed, no goodbye
  await waitFor(() => h.v.phase === 'done', 3000);
  assert.deepEqual([h.v.duel.result, h.v.duel.endedReason], ['win', 'gone']);
  h.game.dispose();
});

test('a lost message does not hang the guest: it catches up from the server', async () => {
  let dropped = 0;
  const wrapGuest = view => ({ ...view, channel: (name, opts) => view.channel(name, { ...opts, onMessage: m => { if (m.t === 'q' && m.idx === 1 && !dropped) { dropped++; return; } opts.onMessage(m); } }) });
  const { h, g, log } = await pair(2, { wrapGuest });
  await h.game.start();
  await waitFor(() => g.v.phase === 'question' && g.v.idx === 0);
  h.game.answer(true); g.game.answer(true);
  await waitFor(() => g.v.phase === 'question' && g.v.idx === 1);
  assert.equal(dropped, 1);
  g.game.answer(true); h.game.answer(false);
  await waitFor(() => h.v.phase === 'done' && g.v.phase === 'done');
  assert.ok(seen(log.guest, 'question:1'));
  assert.equal(g.v.duel.result, 'win');
  h.game.dispose(); g.game.dispose();
});

test('both answer at the same moment: each question is revealed and advanced exactly once', async () => {
  const calls = [];
  const { h, g, log, noel } = await pair(3);
  const orig = noel.setQuestion;
  noel.setQuestion = (id, idx) => { calls.push(idx); return orig(id, idx); };
  await h.game.start();
  for (let i = 0; i < 3; i++) {
    await waitFor(() => h.v.phase === 'question' && h.v.idx === i && g.v.phase === 'question' && g.v.idx === i);
    h.game.answer(true); g.game.answer(true); h.game.answer(false); // a double tap counts once
  }
  await waitFor(() => h.v.phase === 'done' && g.v.phase === 'done');
  assert.deepEqual(calls, [1, 2]);
  for (const i of [0, 1, 2]) assert.equal(log.host.filter(x => x === `reveal:${i}`).length >= 1, true);
  assert.equal(new Set(log.host.filter(x => x.startsWith('question:')).map(x => x)).size, 3);
  assert.equal(h.v.duel.answers.filter(a => a.who === 'me').every(a => a.correct), true);
  h.game.dispose(); g.game.dispose();
});

test('test bot: joins my class, shows up online, accepts an invite and plays; can also host', async () => {
  const server = createFakeServer({ signedIn: 'noel@x.de' });
  const s = defaultState(); s.profile.name = 'Noel'; await server.putState(s, { force: true });
  const c = await server.createClass('FOW12');
  const bot = server._bot({ name: 'Hermine', correct: false, timing: T });
  let online = [];
  const cls = server.channel(`class:${c.id}`, { key: 'me', meta: { name: 'Noel' }, onPresence: l => { online = l; } });
  await waitFor(() => online.some(p => p.name === 'Hermine' && p.key === bot.key));
  const id = await server.createDuel({ settings: { label: 'Mathe' }, questions: Q(2) });
  let v = null;
  const game = createDuelGame({ server, duel: await server.duelState(id), name: 'Noel', timing: T, onChange: x => { v = x; } });
  cls.send({ t: 'invite', to: bot.key, duelId: id, from: 'Noel' });
  await waitFor(() => v?.themOnline && v.duel.guestName === 'Hermine');
  await game.start();
  for (let i = 0; i < 2; i++) { await waitFor(() => v.phase === 'question' && v.idx === i); game.answer(true); }
  await waitFor(() => v.phase === 'done');
  assert.equal(v.duel.result, 'win');
  game.dispose();

  const hosted = await bot.host({ settings: { label: 'LG 4' }, questions: Q(1) });
  let w = null;
  const guest = createDuelGame({ server, duel: await server.joinDuel(hosted), name: 'Noel', timing: T, onChange: x => { w = x; } });
  await waitFor(() => w?.phase === 'question');
  guest.answer(true);
  await waitFor(() => w.phase === 'done');
  assert.equal(w.duel.result, 'win');
  guest.dispose(); bot.vanish(); cls.leave();
});

test('guest leaves the lobby: the host keeps waiting and someone else can join', async () => {
  const { server, h, g, id } = await pair(1);
  await g.game.quit();
  await tick(60);
  assert.equal(h.v.phase, 'lobby');
  assert.equal(h.v.duel.guestName, null);
  const ron = server._view('ron@x.de');
  const s = defaultState(); s.profile.name = 'Ron'; await ron.putState(s, { force: true });
  const code = (await server._view('noel@x.de').classOverview()).class.code;
  await ron.joinClass(code);
  assert.ok((await ron.classDuels()).open.some(d => d.id === id));
  let r = null;
  const rg = createDuelGame({ server: ron, duel: await ron.joinDuel(id), name: 'Ron', timing: T, onChange: v => { r = v; } });
  await waitFor(() => h.v.themOnline && h.v.duel.guestName === 'Ron');
  await h.game.start();
  await waitFor(() => h.v.phase === 'done' && r?.phase === 'done');
  h.game.dispose(); rg.dispose(); g.game.dispose();
});

test('started just as the opponent left: the duel still ends after the gone time', async () => {
  const { h, g } = await pair(10);
  g.game.dispose(); // gone without goodbye, still guest on the server
  await waitFor(() => !h.v.themOnline);
  await h.game.start();
  await waitFor(() => h.v.phase === 'done', 1500); // 10 questions would take > 4 s
  assert.equal(h.v.duel.endedReason, 'gone');
  h.game.dispose();
});

test('the class channel can be updated with a new name without leaving it', async () => {
  const server = createFakeServer({ signedIn: 'noel@x.de' });
  const c = await server.createClass('FOW12');
  const other = server._view('hermine@x.de');
  await other.joinClass(c.code);
  let seen = [];
  const watch = other.channel(`class:${c.id}`, { key: 'h', onPresence: l => { seen = l; } });
  const mine = server.channel(`class:${c.id}`, { key: 'n', meta: { name: 'Noel' } });
  await waitFor(() => seen.some(p => p.name === 'Noel'));
  mine.track({ name: 'Noel B.' });
  await waitFor(() => seen.some(p => p.name === 'Noel B.'));
  mine.leave(); watch.leave();
});
