// Entry of the Edge Function "materials" (Supabase, Deno). Built into dist/functions/materials/index.ts.
// Supabase provides SUPABASE_URL and the service key itself; nothing secret is written here.
import { createClient } from '@supabase/supabase-js';
import { createHandler } from './handler.js';
import { checkPdf, checkJpeg } from './check.js';

const serviceKey = () => {
  const legacy = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (legacy) return legacy;
  try { const keys = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}'); return keys.default || Object.values(keys)[0]; } catch { return undefined; }
};
const admin = createClient(Deno.env.get('SUPABASE_URL'), serviceKey(), { auth: { persistSession: false, autoRefreshToken: false } });
const files = admin.storage.from('materials');
const data = r => { if (r.error) throw r.error; return r.data; };

Deno.serve(createHandler({
  rpc: async (name, args) => data(await admin.rpc(name, args)),
  userId: async jwt => { const { data: d, error } = await admin.auth.getUser(jwt); return error ? null : d?.user?.id ?? null; },
  signUpload: async path => data(await files.createSignedUploadUrl(path)).signedUrl,
  download: async path => { const { data: blob, error } = await files.download(path); return error || !blob ? null : new Uint8Array(await blob.arrayBuffer()); },
  move: async (from, to) => { data(await files.move(from, to)); },
  remove: async (bucket, paths) => { data(await admin.storage.from(bucket).remove(paths)); },
  checkPdf,
  checkJpeg,
}));
