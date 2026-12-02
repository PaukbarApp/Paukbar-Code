import { TOPICS as MATHE } from './mathe.js';
import { TOPICS as DEUTSCH } from './deutsch.js';
import { TOPICS as POLITIK } from './politik.js';
import { TOPICS as LG5 } from './lg5.js';
import { TOPICS as LG1 } from './lg1.js';
import { TOPICS as RELIGION } from './religion.js';
import { TOPICS as ENGLISCH } from './englisch.js';
import { EXTRA_TOPICS } from './extra.js';

const S = (id, name, short, abbr, color, topics, comingSoon = []) => ({ id, name, short, abbr, color, topics, comingSoon });
const t = id => EXTRA_TOPICS[id] || [];

export const SUBJECTS = [
  S('mathe', 'Mathe', 'Mathe', 'Ma', '#2f6fed', MATHE, MATHE.length ? ['Integralrechnung', 'Exponentialfunktionen & Wachstum', 'Stochastik'] : ['Quadratische Funktionen', 'Ganzrationale Funktionen', 'Polynomdivision & Nullstellen', 'Ableitungen, Steigung & Tangente', 'Extrempunkte', 'Wendepunkte', 'Kosten, Erlös, Gewinn']),
  S('deutsch', 'Deutsch', 'Deutsch', 'De', '#d6336c', DEUTSCH, DEUTSCH.length ? [] : ['Gedichtanalyse', 'Lyrik-Epochen', 'Sachtextanalyse', '„Die Physiker“', 'Erörterung', 'das/dass & Zitieren']),
  S('englisch', 'Englisch', 'Englisch', 'En', '#c92a2a', ENGLISCH, ENGLISCH.length ? [] : ['Tenses & if-clauses', 'Text analysis', 'Comment & mediation']),
  S('lg4', 'Wirtschaftspolitik (LG 4)', 'Wirtschaftspolitik (LG 4)', 'L4', '#e67700', t('lg4'), t('lg4').length ? [] : ['Schaubilder auswerten', 'Wirtschaftskreislauf', 'Bruttoinlandsprodukt', 'Angebot, Nachfrage & Preisbildung']),
  S('lg2', 'Marketing (LG 2)', 'Marketing (LG 2)', 'L2', '#2b8a3e', t('lg2'), t('lg2').length ? [] : ['Marktforschung', 'Marktgrößen', 'Marktsegmentierung', 'Produktpolitik', 'Portfolioanalyse', 'SWOT-Analyse']),
  S('lg5', 'Informationsverarbeitung (LG 5)', 'Informationsverarbeitung (LG 5)', 'L5', '#0c8599', LG5, LG5.length ? [] : ['Access-Formulare & Steuerelemente', 'VBA-Grundlagen', 'VBA-Verzweigungen']),
  S('lg1', 'Projekte (LG 1)', 'Projekte (LG 1)', 'L1', '#5c677d', LG1, LG1.length ? [] : ['Projektmanagement']),
  S('politik', 'Politik', 'Politik', 'Po', '#364fc7', POLITIK, POLITIK.length ? [] : ['Meinungsfreiheit und ihre Grenzen', 'Karikaturinterpretation', 'Demokratie & Wahlen']),
  S('religion', 'Religion', 'Religion', 'Re', '#a07a00', RELIGION, RELIGION.length ? [] : ['Werte & Normen', 'Gerechtigkeit', 'Zukunftsvorstellungen & Hoffnung']),
  S('biologie', 'Biologie', 'Bio', 'Bi', '#2f9e44', t('biologie'), t('biologie').length ? [] : ['Organisationsebenen', 'Pflanzliche und tierische Zelle', 'Zellorganellen', 'Zellkern & DNA']),
  S('physik', 'Physik', 'Physik', 'Ph', '#1971c2', [], ['Bewegungen', 'Kräfte & Newtonsche Gesetze', 'Energie & Arbeit']),
  S('technik', 'Technik', 'Technik', 'Te', '#5f3dc4', [], ['Statik', 'Elektrotechnik', 'Werkstoffe']),
  S('paedagogik', 'Pädagogik & Psychologie', 'Pädagogik', 'Pä', '#c2255c', [], ['Entwicklung', 'Lerntheorien', 'Kommunikation']),
  S('gesundheit', 'Gesundheit & Soziales', 'Gesundheit', 'Ge', '#099268', [], ['Gesundheitsmodelle', 'Sozialisation & Rollen', 'Sozialstaat']),
];

export const TRACK_SUBJECTS = {
  wirtschaft: ['mathe', 'deutsch', 'englisch', 'lg4', 'lg2', 'lg5', 'lg1', 'politik', 'religion', 'biologie'],
  technik: ['mathe', 'deutsch', 'englisch', 'physik', 'technik', 'politik', 'religion'],
  soziales: ['mathe', 'deutsch', 'englisch', 'paedagogik', 'gesundheit', 'politik', 'religion'],
  allgemein: ['mathe', 'deutsch', 'englisch', 'biologie', 'physik', 'politik', 'religion'],
};
export const TRACKS_FOR_DEGREE = { fachabi: ['wirtschaft', 'technik', 'soziales'], abi: ['wirtschaft', 'technik', 'soziales', 'allgemein'] };
export const TRACK_LABEL = { wirtschaft: 'Wirtschaft', technik: 'Technik', soziales: 'Gesundheit & Soziales', allgemein: 'Allgemein (Gymnasium)' };

const OTHER = [['sport', 'Sport', '#e8590c'], ['werte', 'Werte und Normen', '#a07a00'], ['geschichte', 'Geschichte', '#862e9c'], ['chemie', 'Chemie', '#0ca678'], ['erdkunde', 'Erdkunde', '#74b816'], ['rewe', 'Rechnungswesen', '#f76707'], ['kunst', 'Kunst', '#e64980'], ['musik', 'Musik', '#7048e8'], ['spanisch', 'Spanisch', '#f59f00'], ['franzoesisch', 'Französisch', '#1c7ed6']];
export const SCHOOL_SUBJECTS = [
  ...SUBJECTS.map(({ id, name, short, color }) => ({ id, name: short, color })),
  ...OTHER.map(([id, name, color]) => ({ id, name, color })),
];

const byId = new Map(SUBJECTS.map(s => [s.id, s]));
const topicIndex = new Map();
for (const s of SUBJECTS) s.topics.forEach((topic, index) => topicIndex.set(topic.id, { subject: s, topic, index }));

export const getSubject = id => byId.get(id) || null;
export const getTopic = id => topicIndex.get(id) || null;
export const subjectsForProfile = profile => (profile.subjects || []).map(getSubject).filter(Boolean);

export function plannerSubjects(state) {
  const seen = new Set();
  const out = [];
  const push = x => { if (x && !seen.has(x.id)) { seen.add(x.id); out.push(x); } };
  for (const id of state.profile.subjects || []) push(SCHOOL_SUBJECTS.find(x => x.id === id));
  SCHOOL_SUBJECTS.forEach(push);
  (state.planner.customSubjects || []).forEach(push);
  return out;
}
export const plannerSubject = (state, id) => plannerSubjects(state).find(x => x.id === id) || { id, name: 'Fach', color: '#868e96' };

const FORBIDDEN = ['$', '\\frac', '^']; // < and > are allowed: all content is escaped before rendering (VBA needs them)
export function validateSubject(subject) {
  const p = [];
  const ids = new Set();
  for (const t of subject.topics || []) {
    if (ids.has(t.id)) p.push(`${t.id}: duplicate id`);
    ids.add(t.id);
    const s = t.sheet;
    if (!t.title || !t.short || !s?.overview?.text || !s.overview.merksatz || !s.mustKnow?.length || !s.example?.task || !s.example.steps?.length || !s.example.result || !s.traps?.length || !s.checklist?.length) p.push(`${t.id}: sheet incomplete`);
    if (t.quiz?.length !== 6) p.push(`${t.id}: needs exactly 6 questions`);
    for (const q of t.quiz || []) {
      if (!q.q || !q.explain) p.push(`${t.id}: question or explain missing`);
      if (q.type === 'mc' && (q.options?.length !== 4 || new Set(q.options).size !== 4 || !(q.answer >= 0 && q.answer < 4))) p.push(`${t.id}: bad mc`);
      if (q.type === 'tf' && typeof q.answer !== 'boolean') p.push(`${t.id}: bad tf`);
      if (q.type === 'order' && !(q.items?.length >= 3 && q.items.length <= 6)) p.push(`${t.id}: bad order`);
      if (!['mc', 'tf', 'order'].includes(q.type)) p.push(`${t.id}: unknown type`);
    }
    const txt = JSON.stringify(t);
    for (const f of FORBIDDEN) if (txt.includes(f)) p.push(`${t.id}: forbidden text ${f}`);
  }
  return p;
}
