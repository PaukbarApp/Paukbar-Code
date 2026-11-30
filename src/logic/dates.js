// Date keys are local calendar days 'YYYY-MM-DD'; never parsed as UTC.
const pad = n => String(n).padStart(2, '0');
const DAYS_SHORT = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
const DAYS_LONG = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
const MONTHS_SHORT = ['Jan.', 'Feb.', 'März', 'Apr.', 'Mai', 'Juni', 'Juli', 'Aug.', 'Sep.', 'Okt.', 'Nov.', 'Dez.'];
export const MONTHS_LONG = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];

export function toDate(key) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}
export function todayKey(d = new Date()) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
export function addDays(key, n) {
  const d = toDate(key);
  d.setDate(d.getDate() + n);
  return todayKey(d);
}
export function daysUntil(fromKey, toKey) {
  const a = toDate(fromKey), b = toDate(toKey);
  return Math.round((Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / 86400000);
}
export function weekOf(key) {
  const offset = (toDate(key).getDay() + 6) % 7; // Monday = 0
  const monday = addDays(key, -offset);
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}
export function monthGrid(key) {
  const d = toDate(key);
  const first = todayKey(new Date(d.getFullYear(), d.getMonth(), 1));
  const last = todayKey(new Date(d.getFullYear(), d.getMonth() + 1, 0));
  const weeks = [];
  let wk = weekOf(first);
  while (true) {
    weeks.push(wk);
    if (wk.includes(last)) break;
    wk = weekOf(addDays(wk[6], 1));
  }
  return weeks;
}
export function formatDE(key, style = 'short') {
  const d = toDate(key);
  if (style === 'long') return `${DAYS_LONG[d.getDay()]}, ${d.getDate()}. ${MONTHS_LONG[d.getMonth()]} ${d.getFullYear()}`;
  return `${DAYS_SHORT[d.getDay()]}, ${d.getDate()}. ${MONTHS_SHORT[d.getMonth()]}`;
}
export const weekdayShort = key => DAYS_SHORT[toDate(key).getDay()];
