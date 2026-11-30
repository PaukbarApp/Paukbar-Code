import { migrate } from './schema.js';

export const exportBackup = state => JSON.stringify({ app: 'paukbar', v: 1, exportedAt: new Date().toISOString(), state });

export function importBackup(text) {
  let data;
  try { data = JSON.parse(text); } catch { data = null; }
  if (!data || data.app !== 'paukbar' || typeof data.state !== 'object') throw new Error('Keine Paukbar-Sicherung');
  return migrate(data.state);
}
