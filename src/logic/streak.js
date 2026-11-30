import { addDays } from './dates.js';

// Consecutive active days ending today, or ending yesterday while today is still open.
export function currentStreak(activeDays, today) {
  const set = new Set(activeDays);
  let day = set.has(today) ? today : addDays(today, -1);
  let n = 0;
  while (set.has(day)) { n++; day = addDays(day, -1); }
  return n;
}
