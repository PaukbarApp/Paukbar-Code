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
  assert.deepEqual(ins[1], { title: 'Polynomdivision', subject_id: 'mathe', image_path: up[2] });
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
  assert.deepEqual((await s.classOverview()).members, [{ name: 'Noel', weekXp: 30, me: true }]);
  const bad = createSupabaseServer({ client: mockClient({ answers: { 'rpc:join_class': { data: null, error: { code: 'P0001', message: 'bad_code' } } } }) });
  assert.equal(await code(bad.joinClass('NOPE-123')), 'bad_code');
});

test('join_class: a null answer means wrong code; too many tries is its own error', async () => {
  const s = createSupabaseServer({ client: mockClient({ answers: { 'rpc:join_class': { data: null, error: null } } }) });
  assert.equal(await code(s.joinClass('NOPE-12345')), 'bad_code');
  const t = createSupabaseServer({ client: mockClient({ answers: { 'rpc:join_class': { data: null, error: { code: 'P0001', message: 'too_many_attempts' } } } }) });
  assert.equal(await code(t.joinClass('x')), 'too_many_attempts');
});
