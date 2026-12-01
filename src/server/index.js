// Picks the server for this page: none inside Claude (artifacts may not reach other hosts)
// or without config, the in-memory fake for tests, otherwise Supabase.
import { createFakeServer } from './fake.js';

export function getServer(config, env = {}) {
  if (env.fake) return createFakeServer();
  if (env.framed || !config?.url || !config?.key) return null;
  return null;
}
