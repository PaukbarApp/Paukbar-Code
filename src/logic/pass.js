// "Pauk-Pass": permanent levels 1–30 from total XP. Rewards are looks only (avatar, frame, title),
// unlocked by level or by a badge. Everything is free.
import { badges } from './badges.js';

export const LEVELS_MAX = 30;
const cost = k => Math.min(100 + 50 * (k - 1), 500); // XP from level k to k + 1

export function levelInfo(xp = 0) {
  let level = 1, at = 0;
  while (level < LEVELS_MAX && xp >= at + cost(level)) { at += cost(level); level++; }
  if (level === LEVELS_MAX) return { level, into: 0, need: 0, total: xp };
  return { level, into: xp - at, need: cost(level), total: xp };
}

// Blitzi variants: bolt colour + accessory (drawn in ui/Avatar.js).
export const AVATARS = [
  { id: 'blitzi', name: 'Blitzi', level: 1, color: 'gelb' },
  { id: 'cool', name: 'Cooler Blitzi', level: 1, color: 'gelb', acc: 'sonnenbrille' },
  { id: 'nerd', name: 'Streber-Blitzi', level: 1, color: 'gelb', acc: 'brille' },
  { id: 'kopfhoerer', name: 'Musik-Blitzi', level: 2, color: 'gelb', acc: 'kopfhoerer' },
  { id: 'pinky', name: 'Pinker Blitzi', level: 3, color: 'pink' },
  { id: 'party', name: 'Party-Blitzi', level: 5, color: 'gelb', acc: 'partyhut' },
  { id: 'sport', name: 'Sport-Blitzi', level: 7, color: 'mint', acc: 'stirnband' },
  { id: 'sterne', name: 'Sternen-Blitzi', level: 9, color: 'blau', eyes: 'sterne' },
  { id: 'muetze', name: 'Winter-Blitzi', level: 11, color: 'orange', acc: 'muetze' },
  { id: 'zauberer', name: 'Zauber-Blitzi', level: 14, color: 'lila', acc: 'zauberhut' },
  { id: 'abschluss', name: 'Abschluss-Blitzi', level: 18, color: 'gelb', acc: 'doktorhut' },
  { id: 'koenig', name: 'König Blitzi', level: 24, color: 'gold', acc: 'krone' },
  { id: 'legende', name: 'Legenden-Blitzi', level: 30, color: 'neon', acc: 'krone', eyes: 'sterne' },
];

export const FRAMES = [
  { id: 'none', name: 'Ohne Rand', level: 1 },
  { id: 'lila', name: 'Lila', level: 1 },
  { id: 'neon', name: 'Neon', level: 4 },
  { id: 'punkte', name: 'Punkte', level: 8 },
  { id: 'flamme', name: 'Flamme', badge: 'streak-7' },
  { id: 'stern', name: 'Sternchen', badge: 'perfect' },
  { id: 'blitz', name: 'Blitze', level: 12 },
  { id: 'verlauf', name: 'Verlauf', level: 16 },
  { id: 'gold', name: 'Gold', level: 22 },
  { id: 'meister', name: 'Fach-Meister', badge: 'subject' },
];

export const TITLES = [
  { id: 'starter', name: 'Lernstarter', level: 2 },
  { id: 'quizfan', name: 'Quiz-Fan', level: 4 },
  { id: 'kartenkenner', name: 'Karten-Kenner', level: 6 },
  { id: 'fleissig', name: 'Fleißbiene', level: 10 },
  { id: 'serienheld', name: 'Serien-Held', badge: 'streak-14' },
  { id: 'fehlerfrei', name: 'Fehlerfrei', badge: 'perfect' },
  { id: 'killer', name: 'Klausur-Killer', level: 13 },
  { id: 'ninja', name: 'Wissens-Ninja', level: 17 },
  { id: 'profi', name: 'Pauk-Profi', level: 20 },
  { id: 'blitzmerker', name: 'Blitzmerker', level: 26 },
  { id: 'legende', name: 'Pauk-Legende', level: 30 },
];

export const DEFAULT_LOOK = { avatar: 'blitzi', frame: 'none', title: '' };
const KIND = { avatar: AVATARS, frame: FRAMES, title: TITLES };
const SAFE = /^[a-z0-9-]{1,20}$/;

export function isUnlocked(item, state) {
  if (!item) return false;
  if (item.badge) return badges(state).some(b => b.id === item.badge && b.earned);
  return levelInfo(state.xp).level >= (item.level || 1);
}

function pickLook(look, ok) {
  const out = { ...DEFAULT_LOOK };
  for (const k of ['avatar', 'frame', 'title']) {
    const id = look && typeof look === 'object' ? look[k] : null;
    if (typeof id !== 'string' || !SAFE.test(id)) continue;
    const item = KIND[k].find(x => x.id === id);
    if (item && ok(item)) out[k] = id;
  }
  return out;
}
// My own look from my full app state: locked items fall back to the default.
export const ownLook = state => pickLook(state?.profile?.look, item => isUnlocked(item, state));
// A classmate's look (presence or server data): only known ids count, nothing else is trusted.
export const peerLook = look => pickLook(look, () => true);
// Store only what is unlocked (after a reset, an old backup or the other device's state), so the class
// sees the same as I do. Returns the same state when nothing changes.
export function cleanLook(state) {
  const c = ownLook(state);
  const cur = state?.profile?.look || {};
  if (c.avatar === cur.avatar && c.frame === cur.frame && c.title === cur.title) return state;
  return { ...state, profile: { ...state.profile, look: c } };
}

export const avatarOf = id => AVATARS.find(a => a.id === id) || AVATARS[0];
export const frameOf = id => FRAMES.find(f => f.id === id) || FRAMES[0];
export const titleOf = id => TITLES.find(t => t.id === id)?.name || '';

// Rewards along the levels (level > 1) and the ones that come with badges.
export function passTrack() {
  const all = Object.entries(KIND).flatMap(([kind, list]) => list.map(x => ({ ...x, kind })));
  return {
    levels: all.filter(x => x.level > 1).sort((a, b) => a.level - b.level),
    badges: all.filter(x => x.badge),
  };
}
