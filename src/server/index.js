// Picks the server for this page: none inside Claude (artifacts may not reach other hosts)
// or without config, the in-memory fake for tests, otherwise Supabase.
import { createFakeServer } from './fake.js';
import { createSupabaseServer } from './supabase.js';

// env: { framed, test, fake: true | fake options }. Test pages never reach the real server.
export function getServer(config, env = {}) {
  if (env.fake) return createFakeServer(typeof env.fake === 'object' ? env.fake : {});
  if (env.test || env.framed || !config?.url || !config?.key) return null;
  return createSupabaseServer(config);
}
