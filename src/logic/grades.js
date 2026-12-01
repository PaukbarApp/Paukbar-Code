// Estimated grade from a percentage (IHK-Notenschlüssel, as commonly used at BBS).
export function estimateGrade(pct) {
  return pct >= 92 ? 1 : pct >= 81 ? 2 : pct >= 67 ? 3 : pct >= 50 ? 4 : pct >= 30 ? 5 : 6;
}
const avg = xs => xs.reduce((a, b) => a + b, 0) / xs.length;
const r1 = x => Math.round(x * 10) / 10;
// schriftlich 60 %, mündlich 40 % (weighting from the user's LG 4 handout); one part alone counts fully.
export function subjectAverage(list = []) {
  const w = list.filter(g => g.kind === 'schriftlich').map(g => g.v), m = list.filter(g => g.kind !== 'schriftlich').map(g => g.v);
  if (!w.length && !m.length) return null;
  if (!w.length) return r1(avg(m));
  if (!m.length) return r1(avg(w));
  return r1(avg(w) * 0.6 + avg(m) * 0.4);
}
export function overallAverage(grades) {
  const xs = Object.values(grades).map(subjectAverage).filter(x => x !== null);
  return xs.length ? r1(avg(xs)) : null;
}
