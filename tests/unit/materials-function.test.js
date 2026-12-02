import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PDFDocument } from 'pdf-lib';
import { checkPdf, checkJpeg } from '../../supabase/functions/materials/check.js';
import { createHandler, quarantinePaths, finalPaths } from '../../supabase/functions/materials/handler.js';
import { buildFunction } from '../../tools/build-function.mjs';

// Edge Function "materials": checks uploads in quarantine before anything becomes visible, and cleans up.
const pdf = async (pages, opts = {}) => { const d = await PDFDocument.create(); for (let i = 0; i < pages; i++) d.addPage([200, 200]); return d.save(opts); };
const jpeg = (n = 100) => Uint8Array.from({ length: n }, (_, i) => [0xff, 0xd8, 0xff][i] ?? 7);
const code = async p => { try { await p; } catch (e) { return e.code; } return 'no error'; };
const U = 'user-1', ID = 'note-1';

test('checkPdf: a real PDF gives its page count', async () => {
  assert.deepEqual(await checkPdf(await pdf(2)), { pages: 2 });
});

test('checkPdf refuses too many pages, other files, too big and password-protected PDFs', async () => {
  assert.equal(await code(checkPdf(await pdf(41))), 'too_many_pages');
  assert.equal(await code(checkPdf(jpeg())), 'bad_pdf');
  assert.equal(await code(checkPdf(new TextEncoder().encode('%PDF-1.7 kaputt'))), 'bad_pdf');
  const big = new Uint8Array(10485761); big.set(new TextEncoder().encode('%PDF-1.7'));
  assert.equal(await code(checkPdf(big)), 'too_big');
  assert.equal(await code(checkPdf(null)), 'missing_file');
  // A classic trailer with /Encrypt (offsets stay right: the trailer comes after the xref table).
  const plain = new TextDecoder('latin1').decode(await pdf(1, { useObjectStreams: false }));
  const locked = plain.replace(/trailer\s*<</, m => `${m}\n/Encrypt 1 0 R`);
  assert.notEqual(locked, plain);
  assert.equal(await code(checkPdf(Uint8Array.from(locked, c => c.charCodeAt(0)))), 'pdf_encrypted');
});

test('checkJpeg checks the start bytes and the size', () => {
  assert.equal(checkJpeg(jpeg()), true);
  assert.throws(() => checkJpeg(new TextEncoder().encode('%PDF-1.7')), { code: 'bad_image' });
  assert.throws(() => checkJpeg(jpeg(2000), 1000), { code: 'too_big' });
  assert.throws(() => checkJpeg(null), { code: 'missing_file' });
});

test('paths: quarantine first, then the final names the database expects', () => {
  assert.deepEqual(quarantinePaths(U, ID, 'pdf', 3), { file: `q/${U}/${ID}/file.pdf`, thumb: `q/${U}/${ID}/thumb.jpg` });
  assert.deepEqual(quarantinePaths(U, ID, 'images', 2), { p1: `q/${U}/${ID}/p1.jpg`, p2: `q/${U}/${ID}/p2.jpg`, thumb: `q/${U}/${ID}/thumb.jpg` });
  assert.deepEqual(finalPaths(U, ID, 'images', 2), { p1: `${U}/${ID}-p1.jpg`, p2: `${U}/${ID}-p2.jpg`, thumb: `${U}/${ID}.thumb.jpg` });
  assert.deepEqual(finalPaths(U, ID, 'pdf', 1), { file: `${U}/${ID}.pdf`, thumb: `${U}/${ID}.thumb.jpg` });
});

// A stand-in for Supabase: records what the function does.
function fakeDeps({ files = {}, admin = false, row = { id: ID, kind: 'pdf', page_count: 3, file_name: 'Skript.pdf' }, rpcError = null } = {}) {
  const calls = [];
  const deps = {
    calls,
    async rpc(name, args) {
      calls.push(['rpc', name, args]);
      if (rpcError && name === rpcError.name) throw new Error(rpcError.message);
      if (name === 'svc_begin_upload') return { id: ID, kind: args.p_meta.kind, pages: args.p_meta.pages };
      if (name === 'svc_upload_row') return row;
      if (name === 'svc_finish_upload') return { status: 'pending' };
      if (name === 'svc_is_admin') return admin;
      if (name === 'svc_purge_collect') return [{ bucket: 'materials', path: 'q/a/b/file.pdf' }, { bucket: 'zettel', path: 'u/old.jpg' }];
      return null;
    },
    userId: async jwt => (jwt === 'good' ? U : null),
    signUpload: async path => { calls.push(['sign', path]); return `https://up.test/${path}?token=t`; },
    download: async path => { calls.push(['download', path]); return files[path] ?? null; },
    move: async (from, to) => { calls.push(['move', from, to]); },
    remove: async (bucket, paths) => { calls.push(['remove', bucket, paths]); },
    checkPdf, checkJpeg,
  };
  return deps;
}
const call = async (deps, body, jwt = 'good') => {
  const res = await createHandler(deps)(new Request('https://fn.test/materials', { method: 'POST', headers: { authorization: `Bearer ${jwt}`, 'content-type': 'application/json' }, body: JSON.stringify(body) }));
  return { status: res.status, body: await res.json(), cors: res.headers.get('access-control-allow-origin') };
};

test('start: begins the upload for the signed-in user and signs one upload link per file', async () => {
  const deps = fakeDeps();
  const r = await call(deps, { action: 'start', meta: { title: 'Zinsen', kind: 'images', pages: 2 } });
  assert.equal(r.status, 200); assert.equal(r.cors, '*');
  assert.deepEqual(deps.calls[0], ['rpc', 'svc_begin_upload', { p_user: U, p_meta: { title: 'Zinsen', kind: 'images', pages: 2 } }]);
  assert.deepEqual(r.body, { id: ID, uploads: [['p1', 'p1.jpg'], ['p2', 'p2.jpg'], ['thumb', 'thumb.jpg']].map(([key, f]) => ({ key, url: `https://up.test/q/${U}/${ID}/${f}?token=t` })) });
});

test('finish with a good PDF: moves the files out of quarantine and stores the real page count', async () => {
  const q = quarantinePaths(U, ID, 'pdf', 3), f = finalPaths(U, ID, 'pdf', 3);
  const file = await pdf(3);
  const deps = fakeDeps({ files: { [q.file]: file, [q.thumb]: jpeg() } });
  const r = await call(deps, { action: 'finish', id: ID });
  assert.deepEqual(r, { status: 200, body: { status: 'pending' }, cors: '*' });
  assert.deepEqual(deps.calls.filter(c => c[0] === 'move'), [['move', q.file, f.file], ['move', q.thumb, f.thumb]]);
  assert.deepEqual(deps.calls.at(-1), ['rpc', 'svc_finish_upload', { p_user: U, p_id: ID, p_files: { file_path: f.file, thumb_path: f.thumb, file_size: file.length, page_count: 3, file_name: 'Skript.pdf' } }]);
});

test('finish with pictures: every page and the preview must be JPEGs', async () => {
  const row = { id: ID, kind: 'images', page_count: 2, file_name: null };
  const q = quarantinePaths(U, ID, 'images', 2), f = finalPaths(U, ID, 'images', 2);
  const deps = fakeDeps({ row, files: { [q.p1]: jpeg(10), [q.p2]: jpeg(20), [q.thumb]: jpeg(5) } });
  const r = await call(deps, { action: 'finish', id: ID });
  assert.equal(r.status, 200);
  assert.deepEqual(deps.calls.at(-1)[2].p_files, { image_path: f.p1, more_paths: [f.p2], thumb_path: f.thumb, file_size: 30, page_count: 2 });
});

test('finish with a broken file: quarantine deleted, entry removed, clear error, nothing moved', async () => {
  const q = quarantinePaths(U, ID, 'pdf', 3);
  const deps = fakeDeps({ files: { [q.file]: jpeg(), [q.thumb]: jpeg() } });
  const r = await call(deps, { action: 'finish', id: ID });
  assert.deepEqual([r.status, r.body], [400, { error: 'bad_pdf' }]);
  assert.deepEqual(deps.calls.find(c => c[0] === 'remove'), ['remove', 'materials', [q.file, q.thumb]]);
  assert.ok(deps.calls.some(c => c[1] === 'svc_fail_upload' && c[2].p_id === ID));
  assert.ok(!deps.calls.some(c => c[0] === 'move'));
  const missing = fakeDeps({ files: { [q.thumb]: jpeg() } });
  assert.deepEqual((await call(missing, { action: 'finish', id: ID })).body, { error: 'missing_file' });
});

test('errors: no login → 401, database refusals keep their code', async () => {
  assert.deepEqual((await call(fakeDeps(), { action: 'start', meta: {} }, 'bad')).status, 401);
  const banned = await call(fakeDeps({ rpcError: { name: 'svc_begin_upload', message: 'banned' } }), { action: 'start', meta: {} });
  assert.deepEqual([banned.status, banned.body], [403, { error: 'banned' }]);
  const limited = await call(fakeDeps({ rpcError: { name: 'svc_begin_upload', message: 'rate_limited' } }), { action: 'start', meta: {} });
  assert.deepEqual([limited.status, limited.body], [400, { error: 'rate_limited' }]);
  assert.equal((await call(fakeDeps(), { action: 'nope' })).status, 400);
  const pre = await createHandler(fakeDeps())(new Request('https://fn.test/materials', { method: 'OPTIONS' }));
  assert.equal(pre.status, 200); assert.match(pre.headers.get('access-control-allow-headers'), /authorization/);
});

test('purge: only for admins; deletes per bucket and reports back', async () => {
  assert.equal((await call(fakeDeps(), { action: 'purge' })).status, 403);
  const deps = fakeDeps({ admin: true });
  const r = await call(deps, { action: 'purge' });
  assert.deepEqual(r.body, { deleted: 2 });
  assert.deepEqual(deps.calls.filter(c => c[0] === 'remove'), [['remove', 'materials', ['q/a/b/file.pdf']], ['remove', 'zettel', ['u/old.jpg']]]);
  assert.deepEqual(deps.calls.at(-1), ['rpc', 'svc_purge_done', { p_items: [{ bucket: 'materials', path: 'q/a/b/file.pdf', ok: true }, { bucket: 'zettel', path: 'u/old.jpg', ok: true }] }]);
});

test('bundle for the Supabase editor: one file, only npm: imports, starts with Deno.serve', async () => {
  const code = await buildFunction();
  assert.match(code, /Deno\.serve\(/);
  const imports = [...code.matchAll(/from\s+["']([^"']+)["']/g)].map(m => m[1]);
  assert.deepEqual([...new Set(imports)].sort(), ['npm:@supabase/supabase-js@2.119.0', 'npm:pdf-lib@1.17.1']);
});

test('preflight allows the headers the browser asks for (supabase-js may add new ones)', async () => {
  const res = await createHandler(fakeDeps())(new Request('https://fn.test/materials', { method: 'OPTIONS', headers: { 'access-control-request-headers': 'authorization, x-client-info, apikey, content-type, x-supabase-api-version' } }));
  assert.equal(res.status, 200);
  assert.match(res.headers.get('access-control-allow-headers'), /x-supabase-api-version/);
});
