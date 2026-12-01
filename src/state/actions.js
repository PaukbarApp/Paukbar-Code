import { quizXp, isPassed } from '../logic/progress.js';
import { INTERVALS } from '../logic/cards.js';
import { addDays } from '../logic/dates.js';

const uid = p => `${p}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
const withPlanner = (s, patch) => ({ ...s, planner: { ...s.planner, ...patch } });
const mapEntry = (s, id, fn) => withPlanner(s, { entries: s.planner.entries.map(e => (e.id === id ? fn(e) : e)) });

export const completeOnboarding = (s, profile) => ({ ...s, profile: { ...s.profile, ...profile, onboarded: true } });
export const updateProfile = (s, patch) => ({ ...s, profile: { ...s.profile, ...patch } });

export function recordQuiz(s, topicId, correct, total, today) {
  const prev = s.progress[topicId] || { best: 0, passed: false, attempts: 0 };
  const passed = isPassed(correct, total);
  const xp = quizXp(correct, total);
  const state = {
    ...s,
    xp: s.xp + xp,
    activeDays: s.activeDays.includes(today) ? s.activeDays : [...s.activeDays, today],
    progress: { ...s.progress, [topicId]: { best: Math.max(prev.best, correct), passed: prev.passed || passed, attempts: prev.attempts + 1 } },
  };
  return { state, xp, passed, newlyPassed: passed && !prev.passed };
}

export const addEntry = (s, entry) => withPlanner(s, {
  entries: [...s.planner.entries, { time: '', note: '', done: false, topicIds: [], ...entry, id: uid('e') }],
});
export const updateEntry = (s, id, patch) => mapEntry(s, id, e => ({ ...e, ...patch, id }));
export const deleteEntry = (s, id) => withPlanner(s, { entries: s.planner.entries.filter(e => e.id !== id) });
export const toggleDone = (s, id) => mapEntry(s, id, e => ({ ...e, done: !e.done }));
export const addCustomSubject = (s, name, color) => withPlanner(s, {
  customSubjects: [...s.planner.customSubjects, { id: uid('c'), name, color }],
});

export const buySheet = (s, id) => (s.purchased.includes(id) ? s : { ...s, purchased: [...s.purchased, id] });
export const toggleSaved = (s, id) => ({ ...s, saved: s.saved.includes(id) ? s.saved.filter(x => x !== id) : [...s.saved, id] });
export const setPremium = (s, on) => ({ ...s, premium: !!on });
export const addUpload = (s, meta) => ({ ...s, uploads: [...s.uploads, { createdAt: new Date().toISOString(), ...meta, status: 'review' }] });
export const deleteUpload = (s, id) => ({ ...s, uploads: s.uploads.filter(u => u.id !== id) });
export const markUploadLive = (s, id) => ({ ...s, uploads: s.uploads.map(u => (u.id === id ? { ...u, status: 'live' } : u)) });
export const consumeKi = (s, today) => ({ ...s, ki: { day: today, count: s.ki.day === today ? s.ki.count + 1 : 1 } });
export const recordTraining = (s, today, correct) => ({
  ...s,
  xp: s.xp + (correct ? 20 : 0),
  activeDays: s.activeDays.includes(today) ? s.activeDays : [...s.activeDays, today],
});
export function reviewCard(s, cardId, known, today) {
  const box = known ? Math.min(5, (s.cards[cardId]?.box || 1) + 1) : 1;
  return {
    ...s,
    xp: s.xp + (known ? 2 : 0),
    activeDays: s.activeDays.includes(today) ? s.activeDays : [...s.activeDays, today],
    cards: { ...s.cards, [cardId]: { box, due: addDays(today, INTERVALS[known ? box - 1 : 0]) } },
  };
}
export const finishTour = s => ({ ...s, tourDone: true });
export const restartTour = s => ({ ...s, tourDone: false });
export const resetProgress = s => ({ ...s, progress: {}, xp: 0, activeDays: [] });
export const replaceState = (_s, next) => next;
