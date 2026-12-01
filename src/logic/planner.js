import { addDays } from './dates.js';

const byTimeTitle = (a, b) => (a.time || '99:99').localeCompare(b.time || '99:99') || a.title.localeCompare(b.title, 'de');

export function entriesOn(entries, key) {
  const day = entries.filter(e => e.date === key).sort(byTimeTitle);
  return { homework: day.filter(e => e.kind === 'homework'), exam: day.filter(e => e.kind === 'exam'), event: day.filter(e => e.kind === 'event') };
}

export function upNext(entries, today) {
  const tomorrow = addDays(today, 1);
  const exams = entries.filter(e => e.kind === 'exam' && e.date >= today).sort((a, b) => a.date.localeCompare(b.date) || byTimeTitle(a, b));
  return {
    overdue: entries.filter(e => e.kind === 'homework' && !e.done && e.date < today).sort((a, b) => a.date.localeCompare(b.date)),
    tomorrow: entries.filter(e => e.date === tomorrow && !(e.kind === 'homework' && e.done)).sort(byTimeTitle),
    nextExam: exams[0] || null,
  };
}

export const markedDays = entries => new Set(entries.map(e => e.date));

export function withProfileExam(entries, profile) {
  if (!profile?.examDate) return entries;
  return [...entries, { id: 'exam-profile', kind: 'exam', subjectId: null, title: `${profile.degree === 'abi' ? 'Abi' : 'Fachabi'}-Prüfung`, date: profile.examDate, time: '', note: '', done: false, topicIds: [], synthetic: true }];
}
