import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFakeServer } from '../../src/server/fake.js';
import { defaultState } from '../../src/state/schema.js';

const QS = [{ topicId: 'ma-kubisch', qi: 0 }, { topicId: 'ma-kubisch', qi: 1 }, { topicId: 'ma-lgs', qi: 2 }];
const SET = { scope: 'subject', id: 'mathe', label: 'Mathe', count: 5, level: 'leicht', build: 'b1' };
const tick = (ms = 5) => new Promise(r => setTimeout(r, ms));
const code = async p => { try { await p; } catch (e) { return e.code; } return 'no error'; };

async function setup() {
  const server = createFakeServer();
  const [noel, hermine, cleo, dana] = ['noel@x.de', 'hermine@x.de', 'cleo@x.de', 'dana@x.de'].map(e => server._view(e));
  for (const [v, name] of [[noel, 'Noel'], [hermine, 'Hermine'], [cleo, 'Cleo'], [dana, 'Dana']]) { const s = defaultState(); s.profile.name = name; await v.putState(s, { force: true }); }
  const c = await noel.createClass('FOW12');
  await hermine.joinClass(c.code); await dana.joinClass(c.code);
  await cleo.createClass('Andere');
  return { server, noel, hermine, cleo, dana, c };
}

test('fake duel: same rules as the database – points, first answer, winner, results, wins', async () => {
  const { noel, hermine } = await setup();
  const id = await noel.createDuel({ settings: SET, questions: QS });
  const g = await hermine.joinDuel(id);
  assert.deepEqual([g.role, g.hostName, g.guestName, g.status, g.curIdx], ['guest', 'Noel', 'Hermine', 'lobby', -1]);
  assert.equal(await code(hermine.startDuel(id)), 'forbidden');
  await noel.startDuel(id);
  assert.equal(await code(noel.submitAnswer(id, 1, true, 0)), 'bad_idx');
  assert.deepEqual(await noel.submitAnswer(id, 0, true, 0), { count: 1 });
  assert.deepEqual(await hermine.submitAnswer(id, 0, true, 20000), { count: 2 });
  assert.deepEqual(await hermine.submitAnswer(id, 0, false, 0), { count: 2 });
  await noel.setQuestion(id, 1); await noel.setQuestion(id, 1); // asking again is fine
  assert.equal(await code(noel.setQuestion(id, 3)), 'bad_idx');
  await noel.submitAnswer(id, 1, false, 100); await hermine.submitAnswer(id, 1, true, 30000);
  await noel.setQuestion(id, 2); await noel.submitAnswer(id, 2, true, 10000);
  const done = await noel.finishDuel(id);
  assert.deepEqual([done.status, done.result, done.totals], ['done', 'win', { me: 275, them: 200 }]);
  assert.deepEqual(done.answers.filter(a => a.who === 'me').map(a => a.points), [150, 0, 125]);
  assert.deepEqual((await hermine.duelState(id)).totals, { me: 200, them: 275 });
  const r = (await noel.classDuels()).recent[0];
  assert.deepEqual([r.opponent, r.mine, r.theirs, r.result], ['Hermine', 275, 200, 'win']);
  const o = await noel.classOverview();
  assert.deepEqual(o.members.map(m => [m.name, m.weekWins]), [['Dana', 0], ['Hermine', 0], ['Noel', 1]]);
});

test('fake duel: class only, one guest, giving up, a new duel replaces the old one', async () => {
  const { noel, hermine, cleo, dana } = await setup();
  const id = await hermine.createDuel({ settings: SET, questions: QS });
  assert.deepEqual((await noel.classDuels()).open.map(d => [d.id, d.hostName, d.settings.label]), [[id, 'Hermine', 'Mathe']]);
  assert.deepEqual((await hermine.classDuels()).open, []);
  assert.equal(await code(cleo.joinDuel(id)), 'not_your_class');
  assert.equal(await code(cleo.duelState(id)), 'forbidden');
  await noel.joinDuel(id);
  assert.equal(await code(dana.joinDuel(id)), 'duel_taken');
  await noel.cancelDuel(id); // guest frees the seat
  assert.equal((await dana.joinDuel(id)).role, 'guest');
  await hermine.startDuel(id);
  await dana.cancelDuel(id);
  const s = await hermine.duelState(id);
  assert.deepEqual([s.status, s.result, s.endedReason], ['done', 'win', 'forfeit']);
  assert.equal(await code(noel.joinDuel(id)), 'duel_over');
  const a = await noel.createDuel({ settings: SET, questions: QS });
  const b = await noel.createDuel({ settings: SET, questions: QS });
  assert.equal((await noel.duelState(a)).status, 'cancelled');
  assert.equal(await code(noel.createDuel({ settings: SET, questions: [] })), 'bad_duel');
  await noel.leaveClass();
  assert.equal((await noel.duelState(b)).status, 'cancelled');
  assert.equal(await code(noel.createDuel({ settings: SET, questions: QS })), 'no_class');
});

test('fake channels: messages reach the others (not me), presence lists who is there', async () => {
  const { noel, hermine, cleo, c } = await setup();
  const got = { noel: [], hermine: [] };
  let seen = [];
  const a = noel.channel(`class:${c.id}`, { key: 'k1', meta: { name: 'Noel' }, onMessage: m => got.noel.push(m), onPresence: list => { seen = list; } });
  const b = hermine.channel(`class:${c.id}`, { key: 'k2', meta: { name: 'Hermine' }, onMessage: m => got.hermine.push(m) });
  await tick();
  assert.deepEqual(seen.map(p => [p.key, p.name]).sort(), [['k1', 'Noel'], ['k2', 'Hermine']]);
  a.send({ t: 'invite', to: 'k2' });
  await tick();
  assert.deepEqual(got, { noel: [], hermine: [{ t: 'invite', to: 'k2' }] });
  b.leave(); await tick();
  assert.deepEqual(seen.map(p => p.key), ['k1']);
  assert.throws(() => cleo.channel(`class:${c.id}`, { key: 'x' }), e => e.code === 'forbidden');
  const id = await noel.createDuel({ settings: SET, questions: QS });
  assert.throws(() => hermine.channel(`duel:${id}`, { key: 'guest' }), e => e.code === 'forbidden'); // join first
  await hermine.joinDuel(id);
  hermine.channel(`duel:${id}`, { key: 'guest' }).leave();
  a.leave();
});

test("fake class overview carries each member's look (unknown ids become the default)", async () => {
  const { noel, hermine } = await setup();
  const s = (await hermine.getState()).state; s.profile.look = { avatar: 'cool', frame: 'lila', title: 'quizfan' }; await hermine.putState(s, { force: true });
  const n = (await noel.getState()).state; n.profile.look = { avatar: 'x"><b>', frame: 'gold', title: '' }; await noel.putState(n, { force: true });
  const m = Object.fromEntries((await noel.classOverview()).members.map(x => [x.name, x.look]));
  assert.deepEqual(m.Hermine, { avatar: 'cool', frame: 'lila', title: 'quizfan' });
  assert.deepEqual(m.Noel, { avatar: 'blitzi', frame: 'gold', title: '' });
});
