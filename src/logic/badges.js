import { addDays, toDate } from './dates.js';
import { SUBJECTS } from '../content/catalog.js';

export function longestStreak(days) {
  const sorted = [...new Set(days)].sort();
  let best = 0, run = 0, prev = null;
  for (const d of sorted) { run = prev && addDays(prev, 1) === d ? run + 1 : 1; best = Math.max(best, run); prev = d; }
  return best;
}
const total = (s, k) => Object.values(s.log || {}).reduce((a, d) => a + (d[k] || 0), 0);

export function badges(s) {
  const passed = Object.values(s.progress).filter(p => p.passed).length;
  const streak = longestStreak(s.activeDays);
  const mastered = SUBJECTS.some(sub => sub.topics.length && sub.topics.every(t => s.progress[t.id]?.passed));
  return [
    { id: 'first-station', title: 'Erste Station', desc: 'Eine Station geschafft', earned: passed >= 1 },
    { id: 'perfect', title: 'Fehlerfrei', desc: 'Ein Quiz mit 6 von 6', earned: Object.values(s.progress).some(p => p.best === 6) },
    { id: 'streak-3', title: '3 Tage am Stück', desc: 'Lernserie von 3 Tagen', earned: streak >= 3 },
    { id: 'streak-7', title: 'Eine Woche dran', desc: 'Lernserie von 7 Tagen', earned: streak >= 7 },
    { id: 'streak-14', title: 'Zwei Wochen', desc: 'Lernserie von 14 Tagen', earned: streak >= 14 },
    { id: 'stations-10', title: 'Zehn Stationen', desc: '10 Stationen geschafft', earned: passed >= 10 },
    { id: 'subject', title: 'Fach komplett', desc: 'Alle Stationen eines Fachs', earned: mastered },
    { id: 'cards-50', title: 'Kartenprofi', desc: '50 Karteikarten gewusst', earned: total(s, 'known') >= 50 },
    { id: 'training-10', title: 'Klausurbereit', desc: '10 Klausuraufgaben richtig', earned: total(s, 'training') >= 10 },
    { id: 'timer-5', title: 'Fokus', desc: '5 Lerntimer-Runden', earned: total(s, 'minutes') >= 125 },
    { id: 'planner', title: 'Organisiert', desc: 'Ersten Eintrag im Planer', earned: s.planner.entries.length >= 1 },
  ];
}

export function weekSummary(s, today) {
  const keys = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
  const days = keys.map(k => ({ date: k, active: s.activeDays.includes(k), xp: s.log?.[k]?.xp || 0, wd: ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'][toDate(k).getDay()] }));
  const sum = k => keys.reduce((a, d) => a + (s.log?.[d]?.[k] || 0), 0);
  return { days, activeDays: days.filter(d => d.active).length, quizzes: sum('quizzes'), cards: sum('cards'), minutes: sum('minutes'), xp: sum('xp') };
}
