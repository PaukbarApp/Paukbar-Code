import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSupabaseServer } from '../../src/server/supabase.js';
import { getServer } from '../../src/server/index.js';

// A small stand-in for the supabase-js client: records calls, answers from a script.
function mockClient({ session = { user: { id: 'uid-1', email: 'a@x.de' } }, answers = {} } = {}) {
  const calls = [];
  const answer = key => answers[key] ?? { data: null, error: null };
  const query = table => {
    const q = { ops: [] };
    for (const op of ['select', 'eq', 'order', 'limit', 'insert', 'upsert', 'update', 'delete', 'maybeSingle', 'single', 'in']) {
      q[op] = (...args) => { q.ops.push([op, ...args]); calls.push([`from:${table}.${op}`, ...args]); return q; };
    }
    q.then = (res, rej) => Promise.resolve(answer(`from:${table}`)).then(res, rej);
    return q;
  };
  return {
    calls,
    auth: {
      signInWithOtp: async a => { calls.push(['signInWithOtp', a]); return answer('signInWithOtp'); },
      verifyOtp: async a => { calls.push(['verifyOtp', a]); return answer('verifyOtp'); },
      getSession: async () => ({ data: { session }, error: null }),
      signOut: async a => { calls.push(['signOut', a]); return { error: null }; },
    },
    from: query,
    rpc: async (name, args) => { calls.push(['rpc', name, args]); return answer(`rpc:${name}`); },
    realtime: { setAuth: async () => { calls.push(['setAuth']); } },
    channels: [],
    channel(name, opts) {
      const ch = { name, opts, handlers: [], sent: [], tracked: [], state: {}, removed: false };
      ch.on = (type, filter, cb) => { ch.handlers.push({ type, filter, cb }); return ch; };
      ch.subscribe = cb => { ch.statusCb = cb; return ch; };
      ch.track = async meta => { ch.tracked.push(meta); return 'ok'; };
      ch.send = async msg => { ch.sent.push(msg); return 'ok'; };
      ch.presenceState = () => ch.state;
      this.channels.push(ch);
      return ch;
    },
    removeChannel: async ch => { ch.removed = true; return 'ok'; },
    storage: { from: bucket => ({
      upload: async (path, body, opts) => { calls.push(['upload', bucket, path, opts]); return answer('upload'); },
      remove: async paths => { calls.push(['remove', bucket, paths]); return { data: null, error: null }; },
      list: async folder => { calls.push(['list', bucket, folder]); return answer('list'); },
      getPublicUrl: path => ({ data: { publicUrl: `https://cdn.test/${bucket}/${path}` } }),
    }) },
  };
}
const code = async p => { try { await p; } catch (e) { return e.code; } return 'no error'; };

test('verifyCode checks the 6-digit code as an e-mail OTP', async () => {
  const client = mockClient({ answers: { verifyOtp: { data: { user: { id: 'uid-1', email: 'a@x.de' } }, error: null } } });
  const s = createSupabaseServer({ client });
  assert.deepEqual(await s.verifyCode('a@x.de', '123456'), { userId: 'uid-1', email: 'a@x.de' });
  assert.deepEqual(client.calls.find(c => c[0] === 'verifyOtp')[1], { email: 'a@x.de', token: '123456', type: 'email' });
});

test('an expired or wrong code becomes bad_code; rate limits become rate_limited', async () => {
  const s = createSupabaseServer({ client: mockClient({ answers: { verifyOtp: { data: {}, error: { message: 'Token has expired or is invalid', status: 403 } }, signInWithOtp: { data: {}, error: { message: 'email rate limit exceeded', status: 429 } } } }) });
  assert.equal(await code(s.verifyCode('a@x.de', '111111')), 'bad_code');
  assert.equal(await code(s.sendCode('a@x.de')), 'rate_limited');
});

test('uploadZettel puts the JPEG into the own folder and creates the row', async () => {
  const client = mockClient({ answers: {
    'from:profiles': { data: { newsletter: false, is_admin: false, banned: false, approved_count: 0 }, error: null },
    'from:zettel': { data: { id: 'z1', status: 'pending' }, error: null },
  } });
  const s = createSupabaseServer({ client });
  const r = await s.uploadZettel({ title: 'Polynomdivision', subjectId: 'mathe', blob: new Blob(['x'], { type: 'image/jpeg' }) });
  assert.deepEqual(r, { id: 'z1', status: 'pending' });
  const up = client.calls.find(c => c[0] === 'upload');
  assert.equal(up[1], 'zettel');
  assert.match(up[2], /^uid-1\/[0-9a-f-]{36}\.jpg$/);
  assert.equal(up[3].contentType, 'image/jpeg');
  const ins = client.calls.find(c => c[0] === 'from:zettel.insert');
  assert.deepEqual(ins[1], { title: 'Polynomdivision', subject_id: 'mathe', image_path: up[2], cohort: null, more_paths: [] });
});

test('a banned account cannot upload, nothing is stored', async () => {
  const client = mockClient({ answers: { 'from:profiles': { data: { banned: true }, error: null } } });
  const s = createSupabaseServer({ client });
  assert.equal(await code(s.uploadZettel({ title: 'x', subjectId: 'mathe', blob: new Blob(['x']) })), 'banned');
  assert.equal(client.calls.some(c => c[0] === 'upload'), false);
});

test('admin functions refused by the database become forbidden', async () => {
  const s = createSupabaseServer({ client: mockClient({ answers: { 'rpc:admin_stats': { data: null, error: { code: '42501', message: 'forbidden' } } } }) });
  assert.equal(await code(s.adminStats()), 'forbidden');
});

test('admin stats: topic counts are summed per subject', async () => {
  const s = createSupabaseServer({ client: mockClient({ answers: { 'rpc:admin_stats': { data: { users: 3, active7: 2, xp_total: 500, quiz_total: 4, top_topics: [{ topic_id: 'ma-quad', n: 2 }, { topic_id: 'ma-extrem', n: 1 }, { topic_id: 'bv-bip', n: 1 }] }, error: null } } }) });
  assert.deepEqual(await s.adminStats(), { users: 3, active7: 2, xpTotal: 500, quizTotal: 4, topSubjects: [{ subjectId: 'mathe', n: 3 }, { subjectId: 'lg4', n: 1 }] });
});

test('network failure becomes offline; no session means not_signed_in', async () => {
  const client = mockClient();
  client.auth.signInWithOtp = async () => { throw new TypeError('Failed to fetch'); };
  assert.equal(await code(createSupabaseServer({ client }).sendCode('a@x.de')), 'offline');
  const anon = createSupabaseServer({ client: mockClient({ session: null }) });
  assert.equal(await anon.currentUser(), null);
  assert.equal(await code(anon.putState({})), 'not_signed_in');
});

test('getServer: real config on the website gives a Supabase server', async () => {
  const s = getServer({ url: 'https://example.supabase.co', key: 'sb_publishable_x' }, {});
  assert.equal(typeof s.sendCode, 'function');
});

test('putState uses the put_state RPC with base and force and reports conflicts', async () => {
  const client = mockClient({ answers: { 'rpc:put_state': { data: { conflict: true, updated_at: '2026-12-01T10:00:00.123456+00:00' }, error: null } } });
  const s = createSupabaseServer({ client });
  assert.deepEqual(await s.putState({ xp: 1 }, { base: '2026-12-01T09:00:00+00:00', force: false }), { conflict: true, updatedAt: '2026-12-01T10:00:00.123456+00:00' });
  assert.deepEqual(client.calls.find(c => c[0] === 'rpc')[2], { new_state: { xp: 1 }, base: '2026-12-01T09:00:00+00:00', force: false });
});

test('offline with an expired token: the saved login still counts, so the app can open', async () => {
  const client = mockClient({ session: null });
  client.auth.getSession = async () => ({ data: { session: null }, error: { name: 'AuthRetryableFetchError', message: 'Failed to fetch', status: 0 } });
  const s = createSupabaseServer({ client, readSaved: () => ({ user: { id: 'uid-1', email: 'a@x.de' } }) });
  assert.deepEqual(await s.currentUser(), { userId: 'uid-1', email: 'a@x.de' });
  const signedOut = createSupabaseServer({ client: mockClient({ session: null }), readSaved: () => ({ user: { id: 'uid-1', email: 'a@x.de' } }) });
  assert.equal(await signedOut.currentUser(), null); // no network problem → really signed out
});

test('classes over RPC: names, arguments and error mapping', async () => {
  const client = mockClient({ answers: {
    'rpc:create_class': { data: { id: 'c1', code: 'FOW12-7KQ', name: 'FOW12' }, error: null },
    'rpc:join_class': { data: null, error: { code: 'P0001', message: 'already_in_class' } },
    'rpc:class_overview': { data: { class: { id: 'c1', code: 'FOW12-7KQ', name: 'FOW12' }, members: [{ name: 'Noel', week_xp: 30, me: true }] }, error: null },
  } });
  const s = createSupabaseServer({ client });
  assert.deepEqual(await s.createClass('FOW12'), { id: 'c1', code: 'FOW12-7KQ', name: 'FOW12' });
  assert.deepEqual(client.calls.find(c => c[1] === 'create_class')[2], { class_name: 'FOW12' });
  assert.equal(await code(s.joinClass('x')), 'already_in_class');
  assert.deepEqual((await s.classOverview()).members, [{ name: 'Noel', weekXp: 30, weekWins: 0, me: true, look: { avatar: 'blitzi', frame: 'none', title: '' } }]);
  const bad = createSupabaseServer({ client: mockClient({ answers: { 'rpc:join_class': { data: null, error: { code: 'P0001', message: 'bad_code' } } } }) });
  assert.equal(await code(bad.joinClass('NOPE-123')), 'bad_code');
});

test('join_class: a null answer means wrong code; too many tries is its own error', async () => {
  const s = createSupabaseServer({ client: mockClient({ answers: { 'rpc:join_class': { data: null, error: null } } }) });
  assert.equal(await code(s.joinClass('NOPE-12345')), 'bad_code');
  const t = createSupabaseServer({ client: mockClient({ answers: { 'rpc:join_class': { data: null, error: { code: 'P0001', message: 'too_many_attempts' } } } }) });
  assert.equal(await code(t.joinClass('x')), 'too_many_attempts');
});

const SNAKE = { id: 'd1', status: 'lobby', settings: { label: 'Mathe' }, questions: [{ topicId: 'ma-lgs', qi: 1 }], cur_idx: -1, role: 'guest', host_name: 'Noel', guest_name: 'Hermine', answers: [{ idx: 0, who: 'me', correct: true, points: 150 }], totals: { me: 150, them: 0 }, result: null, ended_reason: null };
const CAMEL = { id: 'd1', status: 'lobby', settings: { label: 'Mathe' }, questions: [{ topicId: 'ma-lgs', qi: 1 }], curIdx: -1, role: 'guest', hostName: 'Noel', guestName: 'Hermine', answers: [{ idx: 0, who: 'me', correct: true, points: 150 }], totals: { me: 150, them: 0 }, result: null, endedReason: null };

test('duels: RPC names and arguments, states come back in camelCase', async () => {
  const ok = data => ({ data, error: null });
  const client = mockClient({ answers: {
    'rpc:create_duel': ok('d1'), 'rpc:join_duel': ok(SNAKE), 'rpc:duel_state': ok(SNAKE), 'rpc:finish_duel': ok({ ...SNAKE, status: 'done', result: 'win' }),
    'rpc:submit_answer': ok({ count: 2 }),
    'rpc:class_duels': ok({ open: [{ id: 'd2', host_name: 'Hermine', settings: { label: 'LG 4' } }], recent: [{ id: 'd1', opponent: 'Hermine', mine: 275, theirs: 200, result: 'win', ended_at: '2026-12-01T10:00:00Z' }] }),
  } });
  const s = createSupabaseServer({ client });
  const settings = { label: 'Mathe' }, questions = [{ topicId: 'ma-lgs', qi: 1 }];
  assert.equal(await s.createDuel({ settings, questions }), 'd1');
  assert.deepEqual(await s.joinDuel('d1'), CAMEL);
  assert.deepEqual(await s.duelState('d1'), CAMEL);
  await s.startDuel('d1');
  await s.setQuestion('d1', 1);
  assert.deepEqual(await s.submitAnswer('d1', 1, true, 1234), { count: 2 });
  assert.equal((await s.finishDuel('d1', 'gone')).result, 'win');
  await s.cancelDuel('d1');
  assert.deepEqual(await s.classDuels(), { open: [{ id: 'd2', hostName: 'Hermine', settings: { label: 'LG 4' } }], recent: [{ id: 'd1', opponent: 'Hermine', mine: 275, theirs: 200, result: 'win', endedAt: '2026-12-01T10:00:00Z' }] });
  const rpcs = client.calls.filter(c => c[0] === 'rpc').map(c => [c[1], c[2]]);
  assert.deepEqual(rpcs, [
    ['create_duel', { duel_settings: settings, duel_questions: questions }], ['join_duel', { duel: 'd1' }], ['duel_state', { duel: 'd1' }],
    ['start_duel', { duel: 'd1' }], ['set_question', { duel: 'd1', q_idx: 1 }], ['submit_answer', { duel: 'd1', q_idx: 1, is_correct: true, answer_ms: 1234 }],
    ['finish_duel', { duel: 'd1', end_reason: 'gone' }], ['cancel_duel', { duel: 'd1' }], ['class_duels', undefined],
  ]);
});

test('duel errors become short codes; the class overview has week wins', async () => {
  for (const c of ['duel_taken', 'duel_over', 'not_your_class', 'bad_idx', 'bad_duel', 'no_guest']) {
    const s = createSupabaseServer({ client: mockClient({ answers: { 'rpc:join_duel': { data: null, error: { message: c, code: 'P0001' } } } }) });
    assert.equal(await code(s.joinDuel('d1')), c);
  }
  const s = createSupabaseServer({ client: mockClient({ answers: { 'rpc:class_overview': { data: { class: { id: 'c1', code: 'FOW12-ABCDE', name: 'FOW12' }, members: [{ name: 'Noel', week_xp: 30, week_wins: 2, me: true, look: { avatar: 'cool', frame: null, title: null } }] }, error: null } } }) });
  assert.deepEqual((await s.classOverview()).members, [{ name: 'Noel', weekXp: 30, weekWins: 2, me: true, look: { avatar: 'cool', frame: 'none', title: '' } }]);
});

test('channel: private with a presence key, no echo, meta tracked once joined, presence as a list', async () => {
  const client = mockClient();
  const s = createSupabaseServer({ client });
  const got = [], seen = [], status = [];
  const h = s.channel('duel:d1', { key: 'host', meta: { name: 'Noel' }, onMessage: m => got.push(m), onPresence: l => seen.push(l), onStatus: st => status.push(st) });
  await new Promise(r => setTimeout(r, 0));
  const ch = client.channels[0];
  assert.equal(ch.name, 'duel:d1');
  assert.deepEqual(ch.opts, { config: { private: true, broadcast: { self: false }, presence: { key: 'host', enabled: true } } });
  assert.ok(client.calls.some(c => c[0] === 'setAuth'));
  await ch.statusCb('SUBSCRIBED');
  assert.deepEqual(ch.tracked, [{ name: 'Noel' }]);
  assert.deepEqual(status, ['SUBSCRIBED']);
  ch.handlers.find(x => x.type === 'broadcast').cb({ payload: { t: 'q', idx: 0 } });
  assert.deepEqual(got, [{ t: 'q', idx: 0 }]);
  ch.state = { host: [{ name: 'Noel', presence_ref: 'r1' }], guest: [{ name: 'Hermine', presence_ref: 'r2' }] };
  ch.handlers.find(x => x.type === 'presence').cb();
  assert.deepEqual(seen.at(-1), [{ key: 'host', name: 'Noel' }, { key: 'guest', name: 'Hermine' }]);
  h.send({ t: 'a', idx: 0 });
  assert.deepEqual(ch.sent, [{ type: 'broadcast', event: 'msg', payload: { t: 'a', idx: 0 } }]);
  h.leave();
  assert.equal(ch.removed, true);
});

test('channel: same topic again waits until the old one is removed; leave before join never joins', async () => {
  const client = mockClient();
  let release;
  client.removeChannel = ch => { ch.removed = true; return new Promise(r => { release = r; }); };
  const s = createSupabaseServer({ client });
  const a = s.channel('class:c1', { key: 'k', meta: { name: 'Noel' } });
  await new Promise(r => setTimeout(r, 0));
  a.leave();
  const b = s.channel('class:c1', { key: 'k', meta: { name: 'Noel' } });
  await new Promise(r => setTimeout(r, 0));
  assert.equal(client.channels.length, 1, 'no new channel while the old one is leaving');
  release('ok');
  await new Promise(r => setTimeout(r, 0));
  assert.equal(client.channels.length, 2);
  assert.ok(client.channels[1].statusCb, 'new channel subscribes');
  await client.channels[1].statusCb('SUBSCRIBED');
  b.track({ name: 'Noel B.' });
  await new Promise(r => setTimeout(r, 0));
  assert.deepEqual(client.channels[1].tracked, [{ name: 'Noel' }, { name: 'Noel B.' }]);
  const c = s.channel('duel:d9', { key: 'host' });
  c.leave();
  await new Promise(r => setTimeout(r, 0));
  assert.ok(!client.channels.some(ch => ch.name === 'duel:d9' && ch.statusCb), 'left before joining: never subscribes');
});
