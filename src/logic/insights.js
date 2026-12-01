import { addDays, weekOf, daysUntil } from './dates.js';
import { getSubject, getTopic } from '../content/catalog.js';

// Lernkalender: `weeks` columns (Mon–Sun) ending with the current week; level 0–4 from the day's XP.
export function heatmapWeeks(state, today, weeks = 17) {
  const start = addDays(weekOf(today)[0], -(weeks - 1) * 7);
  const level = (xp, active) => (xp >= 200 ? 4 : xp >= 100 ? 3 : xp >= 40 ? 2 : xp > 0 || active ? 1 : 0);
  return Array.from({ length: weeks }, (_, c) => weekOf(addDays(start, c * 7)).map(date => {
    const xp = state.log?.[date]?.xp || 0;
    return { date, xp, level: level(xp, state.activeDays.includes(date)), future: date > today };
  }));
}

export const gradeSeries = (list = []) => [...list].sort((a, b) => (a.date && b.date ? a.date.localeCompare(b.date) : a.date ? -1 : b.date ? 1 : 0));

const LEVEL_TYPES = { leicht: ['tf', 'mc'], mittel: ['tf', 'mc', 'order'], schwer: ['mc', 'order'] };
// From whole subjects (round robin) or, with topicIds, from those topics only.
export function pickRandomQuestions(state, { count = 10, level = 'mittel', subjectIds = [], topicIds = null }, rnd = Math.random) {
  const types = LEVEL_TYPES[level] || LEVEL_TYPES.mittel;
  const groups = topicIds ? [topicIds.map(id => getTopic(id)?.topic).filter(Boolean)] : subjectIds.map(id => getSubject(id)?.topics).filter(t => t?.length);
  const bySubject = groups.map(topics => {
    const qs = topics.flatMap(t => t.quiz.map((q, qi) => ({ topicId: t.id, qi, type: q.type, weak: !state.progress[t.id]?.passed || !!state.mistakes?.[`${t.id}#${qi}`] })))
      .filter(q => types.includes(q.type));
    for (let i = qs.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [qs[i], qs[j]] = [qs[j], qs[i]]; }
    if (level === 'schwer') qs.sort((a, b) => Number(b.weak) - Number(a.weak));
    return qs;
  });
  const out = [];
  while (out.length < count && bySubject.some(q => q.length)) for (const q of bySubject) if (q.length && out.length < count) out.push(q.shift());
  return out.map(({ topicId, qi, type }) => ({ topicId, qi, type }));
}

export function examSoon(state, today) {
  const soon = state.planner.entries
    .filter(e => e.kind === 'exam' && e.date >= today && daysUntil(today, e.date) <= 2)
    .sort((a, b) => a.date.localeCompare(b.date));
  return soon.length ? { entry: soon[0], daysLeft: daysUntil(today, soon[0].date) } : null;
}

// One or two quick questions per topic (multiple choice first).
export function quickQuizItems(topicIds, perTopic = 2) {
  return topicIds.flatMap(topicId => {
    const quiz = getTopic(topicId)?.topic.quiz || [];
    const idx = quiz.map((q, qi) => ({ qi, rank: q.type === 'mc' ? 0 : q.type === 'tf' ? 1 : 2 })).sort((a, b) => a.rank - b.rank).slice(0, perTopic);
    return idx.map(({ qi }) => ({ topicId, qi }));
  });
}

export function weakTopics(answers) {
  const per = {};
  for (const a of answers) { per[a.topicId] = per[a.topicId] || { topicId: a.topicId, wrong: 0, n: 0 }; per[a.topicId].n++; if (!a.ok) per[a.topicId].wrong++; }
  return Object.values(per).filter(x => x.wrong > 0).sort((a, b) => b.wrong / b.n - a.wrong / a.n || b.wrong - a.wrong);
}
