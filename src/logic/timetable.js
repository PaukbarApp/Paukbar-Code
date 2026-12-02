// Class timetable (Stundenplan): Mo–Fr × lessons, one plan ("normal") or an A and a B week.
import { weekOf, daysUntil, addDays, toDate } from './dates.js';

export const MAX_PERIODS = 12;
const TIMES = ['07:45', '08:30', '09:35', '10:20', '11:25', '12:10', '13:15', '14:00'];
const plus45 = t => { const [h, m] = t.split(':').map(Number); const x = h * 60 + m + 45; return `${String(Math.floor(x / 60)).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}`; };
export const DEFAULT_PERIODS = TIMES.map(from => ({ from, to: plus45(from) }));
export const DAYS = ['Mo', 'Di', 'Mi', 'Do', 'Fr'];
export const cellKey = (day, period) => `${day}-${period}`;

const monday = key => weekOf(key)[0];
export const emptyTimetable = (mode = 'normal', anchorDate = null) => mode === 'ab'
  ? { mode: 'ab', anchor: anchorDate ? monday(anchorDate) : null, periods: DEFAULT_PERIODS, cells: { A: {}, B: {} } }
  : { mode: 'normal', anchor: null, periods: DEFAULT_PERIODS, cells: { A: {} } };

// On Saturday and Sunday the timetable is about the coming school week.
export function schoolDay(today) {
  const wd = toDate(today).getDay();
  return wd === 6 ? addDays(today, 2) : wd === 0 ? addDays(today, 1) : today;
}

// The week of `date` relative to the A week that starts on `anchor` (a Monday).
export function weekType(anchor, date) {
  if (!anchor) return 'A';
  const weeks = Math.round(daysUntil(anchor, monday(date)) / 7);
  return Math.abs(weeks) % 2 === 0 ? 'A' : 'B';
}

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const HEX = /^#[0-9a-f]{6}$/i;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const text = (v, n) => (typeof v === 'string' ? v.trim().slice(0, n) : '');

// Keeps only sane data: what the server stores and what the screen can show.
export function normalizeTimetable(tt) {
  if (!tt || typeof tt !== 'object') return emptyTimetable('normal');
  const mode = tt.mode === 'ab' ? 'ab' : 'normal';
  const anchor = mode === 'ab' && typeof tt.anchor === 'string' && DATE.test(tt.anchor) ? monday(tt.anchor) : null;
  const raw = Array.isArray(tt.periods) ? tt.periods.slice(0, MAX_PERIODS) : [];
  const periods = raw.length ? raw.map((p, i) => (p && TIME.test(p.from) && TIME.test(p.to) ? { from: p.from, to: p.to } : DEFAULT_PERIODS[i] || DEFAULT_PERIODS.at(-1))) : DEFAULT_PERIODS;
  const cells = {};
  for (const w of mode === 'ab' ? ['A', 'B'] : ['A']) {
    cells[w] = {};
    const src = tt.cells?.[w];
    if (!src || typeof src !== 'object') continue;
    for (const [k, c] of Object.entries(src)) {
      const m = /^([0-4])-(\d{1,2})$/.exec(k);
      if (!m || Number(m[2]) >= periods.length || !c || typeof c !== 'object') continue;
      const s = text(c.s, 30);
      if (!s) continue;
      cells[w][k] = { s, r: text(c.r, 12), c: typeof c.c === 'string' && HEX.test(c.c) ? c.c : null };
    }
  }
  return { mode, anchor, periods, cells };
}
