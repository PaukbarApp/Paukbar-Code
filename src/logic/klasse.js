// "Klasse per Code": share planner entries and weekly XP as a text code (no server needed).
import { weekOf } from './dates.js';
import { plannerSubject } from '../content/catalog.js';

export function weekXp(state, today) {
  return weekOf(today).filter(d => d <= today).reduce((a, d) => a + (state.log?.[d]?.xp || 0), 0);
}

const STANDARD = id => !String(id || '').startsWith('c-');
const shortId = id => String(id).slice(-5);

export function buildPayload(state, today) {
  const e = state.planner.entries.filter(x => x.shared && !x.fromClass).map(x => {
    const out = { id: shortId(x.id), kind: x.kind, s: x.subjectId, t: x.title, d: x.date, h: x.time || '', n: x.note || '', tp: x.topicIds || [] };
    if (!STANDARD(x.subjectId)) { const subj = plannerSubject(state, x.subjectId); out.sn = subj.name; out.sc = subj.color; }
    return out;
  });
  return { v: 2, k: state.klasse?.name || '', e, x: { n: state.profile.name || 'Jemand', p: weekXp(state, today), w: weekOf(today)[0] } };
}

// Compact v2 layout (text, not JSON): head~entry~entry; fields split by "|"; head = k|name|xp|week; entry = id|kind|s|t|d|h|n|tp|sn|sc.
const BASE = Date.UTC(2026, 0, 1);
const dPack = d => Math.round((Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)) - BASE) / 86400000).toString(36);
const dUnpack = c => new Date(BASE + parseInt(c, 36) * 86400000).toISOString().slice(0, 10);
const KIND = { homework: 'h', exam: 'e', event: 't' };
const KIND_BACK = { h: 'homework', e: 'exam', t: 'event' };
const trim = a => { while (a.length && (a.at(-1) === '' || a.at(-1) === undefined)) a.pop(); return a; };
const esc = v => String(v ?? '').replace(/%/g, '%25').replace(/\|/g, '%7C').replace(/~/g, '%7E');
const unesc = v => v.replace(/%7C/g, '|').replace(/%7E/g, '~').replace(/%25/g, '%');
function pack(p) {
  const head = [p.k, p.x.n, p.x.p, dPack(p.x.w)].map(esc).join('|');
  return [head, ...p.e.map(e => trim([e.id, KIND[e.kind], e.s, e.t, dPack(e.d), e.h, e.n, e.tp.join(','), e.sn || '', (e.sc || '').replace('#', '')]).map(esc).join('|'))].join('~');
}
function unpack(text) {
  const [head, ...rows] = text.split('~');
  const [k, n, pts, w] = head.split('|').map(unesc);
  const e = rows.map(r => {
    const [id, kd, s, t, d, h = '', n2 = '', tp = '', sn, sc] = r.split('|').map(unesc);
    return { id, kind: KIND_BACK[kd], s, t, d: dUnpack(d), h, n: n2, tp: tp ? tp.split(',') : [], ...(sn ? { sn, sc: `#${sc}` } : {}) };
  });
  return { v: 2, k, e, x: { n, p: Number(pts), w: dUnpack(w) } };
}

const b64url = bytes => { let s = ''; bytes.forEach(b => { s += String.fromCharCode(b); }); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const fromB64url = str => { const s = atob(str.replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(s, c => c.charCodeAt(0)); };
async function pipe(bytes, Stream, fmt) {
  const out = new Response(new Blob([bytes]).stream().pipeThrough(new Stream(fmt)));
  return new Uint8Array(await out.arrayBuffer());
}

export async function encodeClassCode(payload) {
  const raw = new TextEncoder().encode(pack(payload));
  const plain = `PAUKBAR-2p-${b64url(raw)}`;
  if (typeof CompressionStream !== 'function') return plain;
  const zipped = `PAUKBAR-2z-${b64url(await pipe(raw, CompressionStream, 'deflate-raw'))}`;
  return zipped.length < plain.length ? zipped : plain;
}

export async function decodeClassCode(text) {
  const m = String(text || '').match(/PAUKBAR-([12])([zp])-([A-Za-z0-9_-]+)/);
  if (!m) throw new Error('Kein Klassen-Code');
  try {
    let bytes = fromB64url(m[3]);
    if (m[2] === 'z') bytes = await pipe(bytes, DecompressionStream, 'deflate-raw');
    const txt = new TextDecoder().decode(bytes);
    const p = m[1] === '2' ? unpack(txt) : JSON.parse(txt);
    if (!Array.isArray(p?.e) || !p.x) throw new Error('bad');
    return p;
  } catch {
    throw new Error('Kein Klassen-Code');
  }
}

export function shareText(p, code) {
  const n = p.e.length;
  return `📚 Paukbar-Klassencode${p.k ? ` für ${p.k}` : ''} von ${p.x.n} (${n} ${n === 1 ? 'Termin' : 'Termine'})\n${code}\nEinfügen: Paukbar → Planer → Klasse`;
}

const uid = () => `k-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
export function mergeClassCode(state, p) {
  let added = 0, updated = 0;
  const entries = [...state.planner.entries];
  for (const e of p.e) {
    if (entries.some(x => x.id === e.id && !x.fromClass)) continue; // my own entry
    const fields = { kind: e.kind, subjectId: e.s, subjectName: e.sn, subjectColor: e.sc, title: e.t, date: e.d, time: e.h, note: e.n, topicIds: e.tp || [] };
    const cid = p.v === 2 ? `${p.x?.n || ''}:${e.id}` : e.id;
    const i = entries.findIndex(x => x.fromClass && x.classId === cid);
    if (i >= 0) {
      const before = entries[i];
      const changed = Object.keys(fields).some(k => JSON.stringify(before[k]) !== JSON.stringify(fields[k]));
      if (changed) { entries[i] = { ...before, ...fields }; updated++; }
    } else {
      entries.push({ id: uid(), classId: cid, fromClass: true, done: false, ...fields });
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
