import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFakeServer } from '../../src/server/fake.js';
import { createSupabaseServer } from '../../src/server/supabase.js';

// The Börse interface (same in fake.js and supabase.js): one central exchange, classes only sort.
const jpg = () => new Blob([Uint8Array.from([0xff, 0xd8, 0xff, 1, 2])], { type: 'image/jpeg' });
const pdf = (size = 20) => new Blob([new TextEncoder().encode('%PDF-1.7\n' + 'x'.repeat(size))], { type: 'application/pdf' });
const code = async p => { try { await p; } catch (e) { return e.code; } return 'no error'; };
const WI = 'fachabi-wirtschaft-12', GUS = 'fachabi-gesundheit-12';
const meta = (o = {}) => ({ title: 'Zinsen', description: '', subjectId: 'lg4', category: 'lernzettel', cohorts: [WI], images: [jpg(), jpg()], thumb: jpg(), ...o });

function setup() {
  const s = createFakeServer({ signedIn: 'anna@x.de' });
  s._makeAdmin('boss@x.de');
  s.putState({ profile: { name: 'anna' } });
  return s;
}
const approve = async (s, id, back = 'anna@x.de') => { await s._as('boss@x.de'); await s.adminModerate(id, 'approve'); await s._as(back); };

test('fake: first 2 uploads wait; approved entries are seen by everybody signed in, whatever their class', async () => {
  const s = setup();
  const a = await s.uploadEntry(meta()), b = await s.uploadEntry(meta({ title: 'Zwei' }));
  assert.equal(a.status, 'pending'); assert.equal(b.status, 'pending');
  assert.deepEqual((await s.myEntries()).map(e => [e.title, e.status]), [['Zwei', 'pending'], ['Zinsen', 'pending']]);
  await s._as('ben@x.de');
  assert.equal((await s.listBoerse()).items.length, 0);
  await approve(s, a.id, 'ben@x.de'); await approve(s, b.id, 'ben@x.de');
  const { items, more } = await s.listBoerse();
  assert.equal(more, false);
  assert.deepEqual(items.map(e => e.title), ['Zwei', 'Zinsen']);
  const [e] = items.filter(x => x.id === a.id);
  assert.equal(e.mine, false); assert.deepEqual(e.cohorts, [WI]); assert.equal(e.kind, 'images'); assert.equal(e.pageCount, 2); assert.ok(e.thumbUrl); assert.equal(e.legacy, false);
  await s._as('anna@x.de');
  assert.equal((await s.uploadEntry(meta({ title: 'Drei' }))).status, 'visible');
  await s.signOut();
  assert.equal(await code(s.listBoerse()), 'no error');
  assert.equal((await s.listBoerse()).items.length, 0, 'new entries need a login');
});

test('fake: filters by subject, category and class; entries without a class fit every class', async () => {
  const s = setup();
  await s._as('boss@x.de'); await s.adminSetModeration('aus', 2); await s._as('anna@x.de');
  await s.uploadEntry(meta({ title: 'WI' }));
  await s.uploadEntry(meta({ title: 'GUS', cohorts: [GUS], category: 'mitschrift', subjectId: 'gesundheit' }));
  await s.uploadEntry(meta({ title: 'Ohne', cohorts: [] }));
  const titles = async f => (await s.listBoerse(f)).items.map(e => e.title).sort();
  assert.deepEqual(await titles({ cohort: WI }), ['Ohne', 'WI']);
  assert.deepEqual(await titles({ cohort: GUS }), ['GUS', 'Ohne']);
  assert.deepEqual(await titles({ category: 'mitschrift' }), ['GUS']);
  assert.deepEqual(await titles({ subjectId: 'lg4' }), ['Ohne', 'WI']);
});

test('fake: star and bookmark are separate, one per person; the owner cannot star; saved list shows gone entries', async () => {
  const s = setup();
  await s._as('boss@x.de'); await s.adminSetModeration('aus', 2); await s._as('anna@x.de');
  const { id } = await s.uploadEntry(meta());
  assert.equal(await code(s.toggleHelpful(id)), 'forbidden');
  await s._as('ben@x.de');
  assert.deepEqual(await s.toggleHelpful(id), { on: true, count: 1 });
  assert.deepEqual(await s.toggleSaved(id), { on: true });
  let [e] = (await s.listBoerse()).items;
  assert.deepEqual([e.helpful, e.iVoted, e.iSaved], [1, true, true]);
  assert.deepEqual(await s.toggleHelpful(id), { on: false, count: 0 });
  await s._as('anna@x.de'); await s.deleteEntry(id);
  await s._as('ben@x.de');
  [e] = await s.savedEntries();
  assert.deepEqual([e.id, e.available, e.thumbUrl], [id, false, null]);
});

test('fake: trash for new entries, restore; old public entries are deleted for good', async () => {
  const s = setup();
  await s._as('boss@x.de'); await s.adminSetModeration('aus', 2); await s._as('anna@x.de');
  const { id } = await s.uploadEntry(meta());
  assert.deepEqual(await s.deleteEntry(id), { final: false });
  assert.equal((await s.myEntries()).find(e => e.id === id).status, 'deleted');
  await s._as('ben@x.de'); assert.equal((await s.listBoerse()).items.length, 0);
  await s._as('anna@x.de'); await s.restoreEntry(id);
  assert.equal((await s.myEntries()).find(e => e.id === id).status, 'visible');
  const old = s._seedLegacy({ owner: 'anna@x.de', title: 'Alt', subjectId: 'lg4', cohort: WI });
  await s.signOut();
  assert.ok((await s.listBoerse()).items.some(e => e.id === old && e.legacy), 'old entries stay public');
  await s._as('anna@x.de');
  assert.deepEqual(await s.deleteEntry(old), { final: true });
  assert.equal((await s.myEntries()).some(e => e.id === old), false);
});

test('fake: reports with reason, 3 hide for re-check; admin moderation needs reasons and shows them to the owner', async () => {
  const s = setup();
  await s._as('boss@x.de'); await s.adminSetModeration('aus', 2); await s._as('anna@x.de');
  const { id } = await s.uploadEntry(meta());
  for (const r of ['r1@x.de', 'r1@x.de', 'r2@x.de', 'r3@x.de']) { await s._as(r); await s.reportEntry(id, 'Namen oder Gesichter'); }
  await s._as('boss@x.de');
  const [q] = await s.adminQueue('recheck');
  assert.deepEqual([q.id, q.reports, q.reportReasons, q.ownerName], [id, 3, ['Namen oder Gesichter', 'Namen oder Gesichter', 'Namen oder Gesichter'], 'anna']);
  assert.equal(await s.adminOpenCount(), 1);
  assert.equal(await code(s.adminModerate(id, 'reject', '')), 'reason_required');
  await s.adminModerate(id, 'reject', 'Enthält Namen');
  await s._as('anna@x.de');
  const mine = (await s.myEntries()).find(e => e.id === id);
  assert.deepEqual([mine.status, mine.rejectReason], ['rejected', 'Enthält Namen']);
  assert.equal(await code(s.adminQueue('pending')), 'forbidden');
  await s._as('boss@x.de');
  await s.adminSetCohorts(id, [GUS]);
  assert.deepEqual((await s.adminQueue('rejected'))[0].cohorts, [GUS]);
  assert.deepEqual(await s.adminModeration(), { mode: 'aus', firstN: 2 });
});

test('fake: checks files like the server (PDF start bytes, pages, size, pictures)', async () => {
  const s = setup();
  const p = { ...meta({ images: undefined }), pdf: pdf(), fileName: 'Skript.pdf', pageCount: 3 };
  assert.equal(await code(s.uploadEntry({ ...p, pdf: jpg() })), 'bad_pdf');
  assert.equal(await code(s.uploadEntry({ ...p, pageCount: 41 })), 'too_many_pages');
  assert.equal(await code(s.uploadEntry(meta({ images: [pdf()] }))), 'bad_image');
  assert.equal(await code(s.uploadEntry(meta({ cohorts: [WI, GUS, 'abi-wirtschaft-13', 'fachabi-wirtschaft-11'] }))), 'bad_meta');
  const progress = [];
  const r = await s.uploadEntry({ ...p, onProgress: x => progress.push(x) });
  assert.equal(progress.at(-1), 1);
  await approve(s, r.id);
  const [e] = (await s.listBoerse()).items;
  assert.deepEqual([e.kind, e.pageCount, e.fileName], ['pdf', 3, 'Skript.pdf']);
  const files = await s.entryFiles(e);
  assert.ok(files.pdf instanceof Blob);
});

// ---------- supabase.js against a recorded client ----------
function mockClient({ rpc = {}, fn = {}, signed = p => `https://signed/${p}` } = {}) {
  const calls = [];
  return {
    calls,
    auth: { getSession: async () => ({ data: { session: { user: { id: 'u1', email: 'a@x.de' } } }, error: null }) },
    rpc: async (name, args) => { calls.push(['rpc', name, args]); const a = rpc[name]; return typeof a === 'function' ? a(args) : a ?? { data: null, error: null }; },
    functions: { invoke: async (name, { body }) => { calls.push(['fn', name, body]); const a = fn[body.action]; return typeof a === 'function' ? a(body) : a ?? { data: {}, error: null }; } },
    storage: { from: bucket => ({
      getPublicUrl: p => ({ data: { publicUrl: `https://cdn/${bucket}/${p}` } }),
      createSignedUrls: async (paths, sec) => { calls.push(['sign', bucket, paths, sec]); return { data: paths.map(p => ({ path: p, signedUrl: signed(p) })), error: null }; },
      remove: async paths => { calls.push(['remove', bucket, paths]); return { data: [], error: null }; },
    }) },
  };
}
const row = (o = {}) => ({ id: 'z1', title: 'Zinsen', description: null, subject_id: 'lg4', category: 'lernzettel', kind: 'images', cohorts: [WI], status: 'visible', mine: false, created_at: 'T', helpful: 2, i_voted: true, i_saved: false, page_count: 2, file_name: null, file_size: 100, bucket: 'materials', image_path: 'u/z1-p1.jpg', more_paths: ['u/z1-p2.jpg'], thumb_path: 'u/z1.thumb.jpg', file_path: null, reject_reason: null, deleted_by_admin: false, ...o });

test('supabase: listBoerse calls list_boerse with the filters and signs previews of new entries; old ones use the public link', async () => {
  const rows = [row(), row({ id: 'z2', bucket: 'zettel', image_path: 'u/old.jpg', more_paths: [], thumb_path: null }), ...Array.from({ length: 29 }, (_, i) => row({ id: `n${i}`, thumb_path: `u/n${i}.thumb.jpg` }))];
  const client = mockClient({ rpc: { list_boerse: { data: rows, error: null } } });
  const s = createSupabaseServer({ client });
  const { items, more } = await s.listBoerse({ subjectId: 'lg4', category: 'lernzettel', cohort: WI, sort: 'helpful', offset: 30 });
  assert.deepEqual(client.calls[0], ['rpc', 'list_boerse', { p_subject: 'lg4', p_category: 'lernzettel', p_cohort: WI, p_sort: 'helpful', p_offset: 30 }]);
  assert.equal(items.length, 30); assert.equal(more, true);
  assert.deepEqual([items[0].thumbUrl, items[0].helpful, items[0].iVoted, items[0].legacy, items[0].subjectId], ['https://signed/u/z1.thumb.jpg', 2, true, false, 'lg4']);
  assert.deepEqual([items[1].thumbUrl, items[1].legacy], ['https://cdn/zettel/u/old.jpg', true]);
  const sign = client.calls.find(c => c[0] === 'sign');
  assert.equal(sign[1], 'materials'); assert.equal(sign[3], 600);
});

test('supabase: uploadEntry = function start, one PUT per file with progress, function finish', async () => {
  const puts = [];
  const client = mockClient({ fn: {
    start: { data: { id: 'z9', uploads: [{ key: 'file', url: 'https://up/file' }, { key: 'thumb', url: 'https://up/thumb' }] }, error: null },
    finish: { data: { status: 'pending' }, error: null },
  } });
  const s = createSupabaseServer({ client, put: async (url, blob, type, onBytes) => { puts.push([url, type, blob.size]); onBytes(blob.size); } });
  const file = pdf(), thumb = jpg(), seen = [];
  const r = await s.uploadEntry({ title: 'Skript', description: 'Kurz', subjectId: 'lg4', category: 'mitschrift', cohorts: [WI], pdf: file, fileName: 'Skript.pdf', pageCount: 3, thumb, onProgress: x => seen.push(x) });
  assert.deepEqual(r, { id: 'z9', status: 'pending' });
  assert.deepEqual(client.calls[0], ['fn', 'materials', { action: 'start', meta: { title: 'Skript', description: 'Kurz', subject_id: 'lg4', category: 'mitschrift', kind: 'pdf', cohorts: [WI], pages: 3, file_name: 'Skript.pdf', file_size: file.size } }]);
  assert.deepEqual(puts, [['https://up/file', 'application/pdf', file.size], ['https://up/thumb', 'image/jpeg', thumb.size]]);
  assert.deepEqual(client.calls.at(-1), ['fn', 'materials', { action: 'finish', id: 'z9' }]);
  assert.equal(seen.at(-1), 1);
});

test('supabase: errors from the function and the database keep their codes', async () => {
  const fnError = c => ({ data: null, error: { name: 'FunctionsHttpError', message: 'Edge Function returned a non-2xx status code', context: { json: async () => ({ error: c }) } } });
  const s = createSupabaseServer({ client: mockClient({ fn: { start: { data: { id: 'z', uploads: [] }, error: null }, finish: fnError('bad_pdf') } }), put: async () => {} });
  assert.equal(await code(s.uploadEntry({ title: 'x', subjectId: 'lg4', category: 'lernzettel', cohorts: [], pdf: pdf(), pageCount: 1, thumb: jpg() })), 'bad_pdf');
  const off = createSupabaseServer({ client: mockClient({ fn: { start: { data: null, error: { name: 'FunctionsFetchError', message: 'Failed to send a request to the Edge Function' } } } }) });
  assert.equal(await code(off.uploadEntry({ title: 'x', subjectId: 'lg4', category: 'lernzettel', cohorts: [], images: [jpg()], thumb: jpg() })), 'offline');
  const db = createSupabaseServer({ client: mockClient({ rpc: { admin_moderate: { data: null, error: { message: 'reason_required' } }, toggle_helpful: { data: null, error: { message: 'forbidden', code: '42501' } } } }) });
  assert.equal(await code(db.adminModerate('z', 'reject', '')), 'reason_required');
  assert.equal(await code(db.toggleHelpful('z')), 'forbidden');
});

test('supabase: entryFiles loads new files with 60-second links into memory; old ones stay public links', async () => {
  const fetched = [];
  const client = mockClient();
  const s = createSupabaseServer({ client, fetchBlob: async url => { fetched.push(url); return new Blob(['%PDF']); } });
  const [pdfEntry] = (await createSupabaseServer({ client: mockClient({ rpc: { list_boerse: { data: [row({ kind: 'pdf', file_path: 'u/z1.pdf', image_path: null, more_paths: [] })], error: null } } }) }).listBoerse()).items;
  const r = await s.entryFiles(pdfEntry);
  assert.ok(r.pdf instanceof Blob);
  assert.deepEqual(client.calls.find(c => c[0] === 'sign').slice(1), ['materials', ['u/z1.pdf'], 60]);
  assert.deepEqual(fetched, ['https://signed/u/z1.pdf']);
  const [imgs, old] = (await createSupabaseServer({ client: mockClient({ rpc: { list_boerse: { data: [row(), row({ id: 'o', bucket: 'zettel', image_path: 'u/a.jpg', more_paths: ['u/b.jpg'] })], error: null } } }) }).listBoerse()).items;
  assert.equal((await s.entryFiles(imgs)).images.length, 2);
  assert.deepEqual(await s.entryFiles(old), { pages: ['https://cdn/zettel/u/a.jpg', 'https://cdn/zettel/u/b.jpg'] });
});

test('supabase: delete, restore, saves and admin calls map to the right functions', async () => {
  const client = mockClient({ rpc: {
    delete_zettel: { data: { final: true, paths: ['u/old.jpg'] }, error: null },
    toggle_saved: { data: { on: true }, error: null },
    admin_get_moderation: { data: { mode: 'erste', first_n: 2 }, error: null },
    admin_storage_usage: { data: { total_bytes: 5, trash_bytes: 1 }, error: null },
    admin_open_count: { data: 4, error: null },
  }, fn: { purge: { data: { deleted: 3 }, error: null } } });
  const s = createSupabaseServer({ client });
  assert.deepEqual(await s.deleteEntry('z'), { final: true });
  assert.deepEqual(client.calls.find(c => c[0] === 'remove'), ['remove', 'zettel', ['u/old.jpg']]);
  await s.restoreEntry('z');
  assert.deepEqual(await s.toggleSaved('z'), { on: true });
  await s.reportEntry('z', 'Namen');
  await s.updateEntry('z', { title: 'Neu', description: '', subjectId: 'lg4', category: 'mitschrift', cohorts: [GUS] });
  assert.deepEqual(await s.adminModeration(), { mode: 'erste', firstN: 2 });
  await s.adminSetModeration('alle', 3);
  assert.deepEqual(await s.adminStorage(), { totalBytes: 5, trashBytes: 1 });
  assert.equal(await s.adminOpenCount(), 4);
  await s.adminSetCohorts('z', [WI]);
  assert.deepEqual(await s.adminCleanup(), { deleted: 3 });
  const rpcs = client.calls.filter(c => c[0] === 'rpc').map(c => [c[1], c[2]]);
  assert.deepEqual(rpcs, [
    ['delete_zettel', { p_id: 'z' }], ['restore_zettel', { p_id: 'z' }], ['toggle_saved', { p_id: 'z' }], ['report_zettel', { p_id: 'z', p_reason: 'Namen' }],
    ['update_zettel_meta', { p_id: 'z', p_title: 'Neu', p_description: '', p_subject: 'lg4', p_category: 'mitschrift', p_cohorts: [GUS] }],
    ['admin_get_moderation', undefined], ['admin_set_moderation', { p_mode: 'alle', p_first_n: 3 }], ['admin_storage_usage', undefined], ['admin_open_count', undefined],
    ['admin_set_cohorts', { p_id: 'z', p_cohorts: [WI] }],
  ]);
  await s.adminModerate('z', 'remove', 'Doppelt');
  assert.deepEqual(client.calls.at(-1), ['fn', 'materials', { action: 'purge' }], 'removed files go right away');
});
