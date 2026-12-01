// Live quiz duels: points (same rule as submit_answer in supabase/klasse.sql) and how a duel is put together.
import { getSubject, getTopic } from '../content/catalog.js';
import { pickRandomQuestions } from './insights.js';

export const DUEL_ANSWER_MS = 20000;
export const DUEL_COUNTS = [5, 10, 15];

export function duelPoints(correct, ms) {
  if (!correct) return 0;
  const t = Math.min(Math.max(ms, 0), DUEL_ANSWER_MS);
  return 100 + Math.round((50 * (DUEL_ANSWER_MS - t)) / DUEL_ANSWER_MS);
}

// "Für die nächste Arbeit": the first exam from today on whose topics exist in the app.
export function nextExamTopics(state, today) {
  const exams = state.planner.entries.filter(e => e.kind === 'exam' && e.date >= today).sort((a, b) => a.date.localeCompare(b.date));
  for (const entry of exams) {
    const topicIds = (entry.topicIds || []).filter(id => getTopic(id));
    if (topicIds.length) return { entry, topicIds };
  }
  return null;
}

const plain = s => String(s ?? '').replace(/\*\*/g, '');

// scope 'topic' (id = topic id), 'subject' (id = subject id) or 'exam' (host's next exam).
// A small topic may give fewer questions than asked for.
export function buildDuel(state, today, { scope, id = null, count = 10, level = 'mittel', build = null }, rnd = Math.random) {
  let topicIds = null, subjectIds = [], label = '';
  if (scope === 'topic') { topicIds = getTopic(id) ? [id] : []; label = plain(getTopic(id)?.topic.title); }
  else if (scope === 'subject') { subjectIds = [id]; label = getSubject(id)?.name || ''; }
  else { const n = nextExamTopics(state, today); topicIds = n?.topicIds || []; label = n?.entry.title || ''; id = n?.entry.id || null; }
  const questions = pickRandomQuestions(state, { count, level, subjectIds, topicIds }, rnd).map(({ topicId, qi }) => ({ topicId, qi }));
  return { settings: { scope, id, label: label.slice(0, 60), count: questions.length, level, build }, questions };
}

// The guest needs the same questions: other app version or unknown question → update first.
export function duelPlayable(duel, build) {
  if (duel.settings?.build && build && duel.settings.build !== build) return 'update';
  return duel.questions.every(q => getTopic(q.topicId)?.topic.quiz[q.qi]) ? 'ok' : 'update';
}

export const duelQuestion = (duel, idx) => { const q = duel.questions[idx]; return q && getTopic(q.topicId)?.topic.quiz[q.qi]; };
