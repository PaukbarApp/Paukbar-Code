import { addDays, daysUntil } from './dates.js';

// Spread an exam's topics over the days before it (open topics first); the last day repeats everything.
export function studyPlan(exam, today, progress) {
  const n = daysUntil(today, exam.date);
  if (n <= 0 || !exam.topicIds?.length) return {};
  const ordered = [...exam.topicIds.filter(id => !progress[id]?.passed), ...exam.topicIds.filter(id => progress[id]?.passed)];
  const plan = {};
  for (let i = 0; i < n; i++) plan[addDays(today, i)] = i === n - 1 ? [...ordered] : [ordered[i % ordered.length]];
  return plan;
}
