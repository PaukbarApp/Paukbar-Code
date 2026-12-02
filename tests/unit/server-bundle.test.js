import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFakeServer } from '../../src/server/fake.js';
import { createSupabaseServer } from '../../src/server/supabase.js';

const blob = () => new Blob(['x'], { type: 'image/jpeg' });

test('fake: several pages become one note with all pages', async () => {
  const s = createFakeServer({ signedIn: 'noel@x.de' });
  s._makeAdmin('noel@x.de');
  const r = await s.uploadZettel({ title: 'Zinsen', subjectId: 'lg4', blobs: [blob(), blob(), blob()] });
  await s.adminSetStatus(r.id, 'visible');
  const list = await s.listZettel({});
  assert.equal(list.length, 1);
  assert.equal(list[0].pages.length, 3);
  assert.equal(list[0].imageUrl, list[0].pages[0]);
  const single = await s.uploadZettel({ title: 'Eins', subjectId: 'lg4', blob: blob() });
  assert.equal((await s.listZettel({})).find(z => z.id === single.id).pages.length, 1);
});

function mock(answers = {}) {
  const calls = [];
  const query = table => {
    const q = {};
    for (const op of ['select', 'eq', 'or', 'order', 'limit', 'insert', 'delete', 'single', 'maybeSingle']) q[op] = (...a) => { calls.push([`${table}.${op}`, ...a]); return q; };
    q.then = (res, rej) => { const a = answers[`from:${table}`]; return Promise.resolve(typeof a === 'function' ? a(calls) : a ?? { data: [], error: null }).then(res, rej); };
    return q;
  };
  return {
    calls,
    auth: { getSession: async () => ({ data: { session: { user: { id: 'u1', email: 'a@x.de' } } }, error: null }) },
    from: query,
    rpc: async (name, args) => { calls.push(['rpc', name, args]); return answers[`rpc:${name}`] ?? { data: null, error: null }; },
    storage: { from: () => ({
      upload: async path => { calls.push(['upload', path]); return { data: {}, error: null }; },
      remove: async paths => { calls.push(['remove', paths]); return { data: null, error: null }; },
      getPublicUrl: p => ({ data: { publicUrl: `https://cdn/${p}` } }),
    }) },
  };
}
const lastInsert = calls => calls.filter(c => c[0] === 'zettel.insert').at(-1)[1];

test('supabase: pages are uploaded as files and saved as one note; the list gives all page URLs', async () => {
  const c = mock({ 'from:profiles': { data: { banned: false }, error: null }, 'from:zettel': calls => (calls.at(-1)[0] === 'zettel.single' ? { data: { id: 'z1', status: 'pending' }, error: null } : { data: [{ id: 'z1', title: 'Zinsen', subject_id: 'lg4', image_path: 'u1/a.jpg', more_paths: ['u1/b.jpg'], status: 'visible', owner: 'u2', created_at: 'T' }], error: null }) });
  const s = createSupabaseServer({ client: c });
  assert.deepEqual(await s.uploadZettel({ title: 'Zinsen', subjectId: 'lg4', blobs: [blob(), blob(), blob()] }), { id: 'z1', status: 'pending' });
  const ups = c.calls.filter(x => x[0] === 'upload').map(x => x[1]);
  assert.equal(ups.length, 3);
  const ins = lastInsert(c.calls);
  assert.deepEqual([ins.image_path, ins.more_paths], [ups[0], ups.slice(1)]);
  const [z] = await s.listZettel({});
  assert.deepEqual(z.pages, ['https://cdn/u1/a.jpg', 'https://cdn/u1/b.jpg']);
});

test('supabase: an older database without pages saves one note per page instead', async () => {
  const missing = { data: null, error: { code: 'PGRST204', message: "Could not find the 'more_paths' column of 'zettel' in the schema cache" } };
  const c = mock({ 'from:profiles': { data: { banned: false }, error: null }, 'from:zettel': calls => ('more_paths' in lastInsert(calls) ? missing : { data: { id: 'z', status: 'pending' }, error: null }) });
  const s = createSupabaseServer({ client: c });
  await s.uploadZettel({ title: 'Zinsen', subjectId: 'lg4', blobs: [blob(), blob()] });
  const plain = c.calls.filter(x => x[0] === 'zettel.insert' && !('more_paths' in x[1])).map(x => x[1].title);
  assert.deepEqual(plain, ['Zinsen (Seite 1/2)', 'Zinsen (Seite 2/2)']);
});

test('supabase: deleting removes every page file (admin and own notes)', async () => {
  const c = mock({ 'rpc:admin_delete': { data: ['u1/a.jpg', 'u1/b.jpg'], error: null }, 'from:zettel': calls => (calls.at(-1)[0] === 'zettel.maybeSingle' ? { data: { image_path: 'u1/c.jpg', more_paths: ['u1/d.jpg'] }, error: null } : { data: null, error: null }) });
  const s = createSupabaseServer({ client: c });
  await s.adminDelete('z1');
  await s.deleteZettel('z2');
  assert.deepEqual(c.calls.filter(x => x[0] === 'remove').map(x => x[1]), [['u1/a.jpg', 'u1/b.jpg'], ['u1/c.jpg', 'u1/d.jpg']]);
  const old = mock({ 'rpc:admin_delete': { data: 'u1/x.jpg', error: null } }); // older database returns one path
  await createSupabaseServer({ client: old }).adminDelete('z3');
  assert.deepEqual(old.calls.find(x => x[0] === 'remove')[1], ['u1/x.jpg']);
});
