export const XP_PER_CORRECT = 10;
export const PERFECT_BONUS = 20;
export const PASS_MIN = 4;

export const quizXp = (correct, total) => correct * XP_PER_CORRECT + (correct === total && total > 0 ? PERFECT_BONUS : 0);
export const isPassed = (correct, total) => correct >= Math.ceil(total * 2 / 3);
