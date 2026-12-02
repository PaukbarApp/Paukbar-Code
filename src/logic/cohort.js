// "Klasse" of a Börse note: Bildungsgang + Jahrgang, e.g. fachabi-wirtschaft-12.
import { TRACKS_FOR_DEGREE, TRACK_LABEL, TRACK_SUBJECTS, getSubject } from '../content/catalog.js';

const GRADES = { fachabi: [11, 12], abi: [11, 12, 13] };
const DEGREE = { fachabi: 'Fachabi', abi: 'Abi' };
export const COHORTS = Object.entries(TRACKS_FOR_DEGREE).flatMap(([d, tracks]) => tracks.flatMap(t => GRADES[d].map(g => `${d}-${t}-${g}`)));
const parse = id => { const m = /^(fachabi|abi)-([a-z]{2,20})-(1[0-3])$/.exec(id || ''); return m && TRACK_LABEL[m[2]] ? { degree: m[1], track: m[2], grade: m[3] } : null; };

export function cohortOf(p) {
  const id = `${p?.degree}-${p?.track}-${p?.grade}`;
  return COHORTS.includes(id) ? id : null;
}
export function cohortLabel(id) {
  const c = parse(id);
  return c ? `${DEGREE[c.degree]} ${TRACK_LABEL[c.track].replace(/ \(.*\)$/, '')} ${c.grade}` : '';
}
export const cohortSubjects = id => (TRACK_SUBJECTS[parse(id)?.track] || []).map(getSubject).filter(Boolean);
