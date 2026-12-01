// "Klasse per Code": share planner entries and weekly XP as a text code (no server needed).
import { weekOf } from './dates.js';
import { plannerSubject } from '../content/catalog.js';

export function weekXp(state, today) {
  return weekOf(today).filter(d => d <= today).reduce((a, d) => a + (state.log?.[d]?.xp || 0), 0);
}

export function buildPayload(state, today) {
  const e = state.planner.entries.filter(x => x.shared && !x.fromClass).map(x => {
    const subj = plannerSubject(state, x.subjectId);
    return { id: x.id, kind: x.kind, s: x.subjectId, sn: subj.name, sc: subj.color, t: x.title, d: x.date, h: x.time || '', n: x.note || '', tp: x.topicIds || [] };
  });
  return { v: 1, k: state.klasse?.name || '', e, x: { n: state.profile.name || 'Jemand', p: weekXp(state, today), w: weekOf(today)[0] } };
}

const b64url = bytes => { let s = ''; bytes.forEach(b => { s += String.fromCharCode(b); }); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const fromB64url = str => { const s = atob(str.replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(s, c => c.charCodeAt(0)); };
async function pipe(bytes, Stream, fmt) {
  const out = new Response(new Blob([bytes]).stream().pipeThrough(new Stream(fmt)));
  return new Uint8Array(await out.arrayBuffer());
}

export async function encodeClassCode(payload) {
  const raw = new TextEncoder().encode(JSON.stringify(payload));
  if (typeof CompressionStream === 'function') return `PAUKBAR-1z-${b64url(await pipe(raw, CompressionStream, 'deflate-raw'))}`;
  return `PAUKBAR-1p-${b64url(raw)}`;
}

export async function decodeClassCode(text) {
  const m = String(text || '').match(/PAUKBAR-1([zp])-([A-Za-z0-9_-]+)/);
  if (!m) throw new Error('Kein Klassen-Code');
  try {
    let bytes = fromB64url(m[2]);
    if (m[1] === 'z') bytes = await pipe(bytes, DecompressionStream, 'deflate-raw');
    const p = JSON.parse(new TextDecoder().decode(bytes));
    if (p?.v !== 1 || !Array.isArray(p.e)) throw new Error('bad');
    return p;
  } catch {
    throw new Error('Kein Klassen-Code');
  }
}

const uid = () => `k-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
export function mergeClassCode(state, p) {
  let added = 0, updated = 0;
  const entries = [...state.planner.entries];
  for (const e of p.e) {
    if (entries.some(x => x.id === e.id && !x.fromClass)) continue; // my own entry
    const fields = { kind: e.kind, subjectId: e.s, subjectName: e.sn, subjectColor: e.sc, title: e.t, date: e.d, time: e.h, note: e.n, topicIds: e.tp || [] };
    const i = entries.findIndex(x => x.fromClass && x.classId === e.id);
    if (i >= 0) {
      const before = entries[i];
      const changed = Object.keys(fields).some(k => JSON.stringify(before[k]) !== JSON.stringify(fields[k]));
      if (changed) { entries[i] = { ...before, ...fields }; updated++; }
    } else {
      entries.push({ id: uid(), classId: e.id, fromClass: true, done: false, ...fields });
      added++;
    }
  }
  const klasse = { name: state.klasse?.name || p.k || '', scores: { ...(state.klasse?.scores || {}) } };
  if (p.x?.n && p.x.n !== state.profile.name) klasse.scores[p.x.n] = { xp: p.x.p, week: p.x.w };
  return { state: { ...state, planner: { ...state.planner, entries }, klasse }, added, updated };
}

export function ranking(state, today) {
  const week = weekOf(today)[0];
  const others = Object.entries(state.klasse?.scores || {}).filter(([, v]) => v.week === week).map(([name, v]) => ({ name, xp: v.xp, me: false }));
  return [{ name: state.profile.name || 'Ich', xp: weekXp(state, today), me: true }, ...others].sort((a, b) => b.xp - a.xp);
}
