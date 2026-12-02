// Edge Function "materials": upload start (signed links into quarantine), finish (check, move, store) and
// clean-up (admin). Supabase is passed in as deps, so this file runs in Deno and in the node tests.
import { CheckError, MAX_THUMB } from './check.js';

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'authorization, x-client-info, apikey, content-type',
  'access-control-allow-methods': 'POST, OPTIONS',
};
const KNOWN = ['not_signed_in', 'banned', 'rate_limited', 'bad_meta', 'not_found', 'forbidden', 'bad_paths'];
const STATUS = { not_signed_in: 401, forbidden: 403, banned: 403, server: 500 };
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...CORS, 'content-type': 'application/json' } });
const fail = c => json({ error: c }, STATUS[c] || 400);
const codeOf = e => (e instanceof CheckError ? e.code : KNOWN.find(k => String(e?.message || '').includes(k)) || 'server');
const range = n => Array.from({ length: n }, (_, i) => i + 1);

export function quarantinePaths(uid, id, kind, pages) {
  const b = `q/${uid}/${id}`;
  if (kind === 'pdf') return { file: `${b}/file.pdf`, thumb: `${b}/thumb.jpg` };
  return { ...Object.fromEntries(range(pages).map(i => [`p${i}`, `${b}/p${i}.jpg`])), thumb: `${b}/thumb.jpg` };
}
export function finalPaths(uid, id, kind, pages) {
  const b = `${uid}/${id}`;
  if (kind === 'pdf') return { file: `${b}.pdf`, thumb: `${b}.thumb.jpg` };
  return { ...Object.fromEntries(range(pages).map(i => [`p${i}`, `${b}-p${i}.jpg`])), thumb: `${b}.thumb.jpg` };
}

export function createHandler(deps) {
  async function start(uid, meta) {
    const r = await deps.rpc('svc_begin_upload', { p_user: uid, p_meta: meta });
    const paths = quarantinePaths(uid, r.id, r.kind, r.pages);
    const uploads = await Promise.all(Object.entries(paths).map(async ([key, path]) => ({ key, url: await deps.signUpload(path) })));
    return json({ id: r.id, uploads });
  }

  async function finish(uid, id) {
    const row = await deps.rpc('svc_upload_row', { p_user: uid, p_id: id });
    const q = quarantinePaths(uid, row.id, row.kind, row.page_count), f = finalPaths(uid, row.id, row.kind, row.page_count);
    const files = {};
    for (const [key, path] of Object.entries(q)) files[key] = await deps.download(path);
    let pages;
    try {
      if (row.kind === 'pdf') pages = (await deps.checkPdf(files.file)).pages;
      else for (const key of Object.keys(q)) if (key !== 'thumb') deps.checkJpeg(files[key]);
      deps.checkJpeg(files.thumb, MAX_THUMB);
    } catch (e) {
      if (!(e instanceof CheckError)) throw e;
      await deps.remove('materials', Object.values(q));
      await deps.rpc('svc_fail_upload', { p_id: row.id });
      return fail(e.code);
    }
    for (const key of Object.keys(q)) await deps.move(q[key], f[key]);
    const pageKeys = Object.keys(q).filter(k => k !== 'thumb');
    const stored = row.kind === 'pdf'
      ? { file_path: f.file, thumb_path: f.thumb, file_size: files.file.length, page_count: pages, file_name: row.file_name }
      : { image_path: f.p1, more_paths: pageKeys.slice(1).map(k => f[k]), thumb_path: f.thumb, file_size: pageKeys.reduce((s, k) => s + files[k].length, 0), page_count: pageKeys.length };
    const r = await deps.rpc('svc_finish_upload', { p_user: uid, p_id: row.id, p_files: stored });
    return json({ status: r.status });
  }

  async function purge(uid) {
    if (!(await deps.rpc('svc_is_admin', { p_user: uid }))) return fail('forbidden');
    const items = (await deps.rpc('svc_purge_collect', {})) || [];
    const done = [];
    for (const bucket of [...new Set(items.map(i => i.bucket))]) {
      const paths = items.filter(i => i.bucket === bucket).map(i => i.path);
      for (let i = 0; i < paths.length; i += 100) {
        const part = paths.slice(i, i + 100);
        let error = null;
        try { await deps.remove(bucket, part); } catch (e) { error = String(e?.message || e).slice(0, 300); }
        done.push(...part.map(path => (error ? { bucket, path, ok: false, error } : { bucket, path, ok: true })));
      }
    }
    if (done.length) await deps.rpc('svc_purge_done', { p_items: done });
    return json({ deleted: done.filter(d => d.ok).length });
  }

  return async function handle(req) {
    if (req.method === 'OPTIONS') {
      const asked = req.headers.get('access-control-request-headers');
      return new Response('ok', { headers: { ...CORS, ...(asked ? { 'access-control-allow-headers': asked } : {}) } });
    }
    if (req.method !== 'POST') return fail('bad_request');
    const jwt = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
    const uid = jwt ? await deps.userId(jwt) : null;
    if (!uid) return fail('not_signed_in');
    let body;
    try { body = await req.json(); } catch { return fail('bad_request'); }
    try {
      if (body?.action === 'start') return await start(uid, body.meta ?? {});
      if (body?.action === 'finish') return await finish(uid, body.id);
      if (body?.action === 'purge') return await purge(uid);
      return fail('bad_request');
    } catch (e) {
      return fail(codeOf(e));
    }
  };
}
