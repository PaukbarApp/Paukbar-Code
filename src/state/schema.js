export const STATE_VERSION = 1;

export function defaultState() {
  return {
    v: STATE_VERSION,
    profile: { onboarded: false, name: '', school: '', schoolType: '', grade: null, degree: null, track: null, bundesland: '', examDate: '', subjects: [], look: { avatar: 'blitzi', frame: 'none', title: '' } },
    progress: {},
    xp: 0,
    activeDays: [],
    premium: false,
    purchased: [],
    saved: [],
    uploads: [],
    planner: { entries: [], customSubjects: [] },
    ki: { day: '', count: 0 },
    tourDone: false,
    cards: {},
    mistakes: {},
    log: {},
    grades: {},
    klasse: { name: '', scores: {} },
    phases: {},
  };
}

const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const pick = (val, fallback) => (Array.isArray(fallback) ? (Array.isArray(val) ? val : fallback)
  : isObj(fallback) ? (isObj(val) ? val : fallback)
  : typeof val === typeof fallback || (fallback === null && val !== undefined) ? val : fallback);

// Merge unknown/older data onto the default shape; never throws.
export function migrate(raw) {
  const d = defaultState();
  if (!isObj(raw)) return d;
  const out = { ...d };
  for (const k of Object.keys(d)) {
    if (k === 'v') continue;
    if (k === 'profile' || k === 'planner' || k === 'ki') {
      const src = isObj(raw[k]) ? raw[k] : {};
      out[k] = { ...d[k] };
      for (const kk of Object.keys(d[k])) if (kk in src) out[k][kk] = pick(src[kk], d[k][kk]);
    } else if (k in raw) {
      out[k] = pick(raw[k], d[k]);
    }
  }
  return out;
}
