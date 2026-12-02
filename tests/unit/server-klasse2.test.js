import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFakeServer } from '../../src/server/fake.js';
import { createSupabaseServer } from '../../src/server/supabase.js';
import { defaultState } from '../../src/state/schema.js';

const code = async p => { try { await p; } catch (e) { return e.code; } return 'no error'; };
const blob = () => new Blob(['x'], { type: 'image/jpeg' });

test('fake timetable: members share one plan and see who changed it; no class → nothing', async () => {
  const server = createFakeServer();
  const noel = server._view('noel@x.de'), hermine = server._view('hermine@x.de'), dana = server._view('dana@x.de');
  for (const [v, name] of [[noel, 'Noel'], [hermine, 'Hermine']]) { const s = defaultState(); s.profile.name = name; await v.putState(s, { force: true }); }
  await hermine.joinClass((await noel.createClass('FOW12')).code);
  assert.equal(await noel.getTimetable(), null);
  await noel.saveTimetable({ mode: 'ab', anchor: '2026-11-30', periods: [{ from: '07:45', to: '08:30' }], cells: { A: { '0-0': { s: 'Mathe', r: '', c: null } }, B: {} } });
  const t = await hermine.getTimetable();
  assert.deepEqual([t.mode, t.anchor, t.cells.A['0-0'].s, t.updatedBy], ['ab', '2026-11-30', 'Mathe', 'Noel']);
  assert.equal(await code(noel.saveTimetable({ mode: 'x', periods: [], cells: {} }, t.updatedAt)), 'bad_timetable');
  const r = await hermine.saveTimetable({ ...t, cells: { A: {}, B: {} } }, t.updatedAt); // Hermine's screen is current
  assert.ok(r.updatedAt && r.updatedAt !== t.updatedAt);
  assert.equal(await code(noel.saveTimetable({ ...t }, t.updatedAt)), 'timetable_changed'); // Noel's screen is old
  assert.equal(await code(noel.saveTimetable({ ...t }, null)), 'timetable_changed');
  assert.equal(await dana.getTimetable(), null);
  assert.equal(await code(dana.saveTimetable({ mode: 'normal', periods: [], cells: {} })), 'no_class');
});

function mockClient(answers = {}) {
  const calls = [];
  const query = table => {
    const q = {};
    for (const op of ['select', 'eq', 'or', 'order', 'limit', 'insert', 'single', 'maybeSingle']) q[op] = (...a) => { calls.push([`${table}.${op}`, ...a]); return q; };
    q.then = (res, rej) => { const a = answers[`from:${table}`]; return Promise.resolve(typeof a === 'function' ? a(q) : a ?? { data: [], error: null }).then(res, rej); };
    return q;
  };
  return {
    calls,
    auth: { getSession: async () => ({ data: { session: { user: { id: 'u1', email: 'a@x.de' } } }, error: null }) },
    from: query,
    rpc: async (name, args) => { calls.push(['rpc', name, args]); return answers[`rpc:${name}`] ?? { data: null, error: null }; },
    storage: { from: () => ({ upload: async () => ({ data: {}, error: null }), remove: async () => ({ data: null, error: null }), getPublicUrl: p => ({ data: { publicUrl: `https://cdn/${p}` } }) }) },
  };
}

test('supabase: timetable RPCs', async () => {
  const client = mockClient({ 'rpc:get_timetable': { data: { mode: 'normal', anchor: null, periods: [], cells: { A: {} }, updated_by_name: 'Noel', updated_at: 'T' }, error: null } });
  const s = createSupabaseServer({ client });
  assert.deepEqual(await s.getTimetable(), { mode: 'normal', anchor: null, periods: [], cells: { A: {} }, updatedBy: 'Noel', updatedAt: 'T' });
  const tt = { mode: 'ab', anchor: '2026-11-30', periods: [{ from: '07:45', to: '08:30' }], cells: { A: {}, B: {} } };
  await s.saveTimetable(tt, 'T0');
  assert.deepEqual(client.calls.find(c => c[1] === 'save_timetable')[2], { tt_mode: 'ab', tt_anchor: '2026-11-30', tt_periods: tt.periods, tt_cells: tt.cells, tt_base: 'T0' });
  const bad = createSupabaseServer({ client: mockClient({ 'rpc:save_timetable': { data: null, error: { message: 'bad_timetable' } } }) });
  assert.equal(await code(bad.saveTimetable(tt)), 'bad_timetable');
  const old = createSupabaseServer({ client: mockClient({ 'rpc:save_timetable': { data: null, error: { message: 'timetable_changed' } } }) });
  assert.equal(await code(old.saveTimetable(tt, 'T0')), 'timetable_changed');
});
