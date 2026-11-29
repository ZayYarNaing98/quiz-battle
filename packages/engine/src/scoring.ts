export const MAX_POINTS = 1000;
export const STREAK_STEP = 100;
export const MAX_STREAK_BONUS = 500;

/**
 * Points for a correct answer: 1,000 for an instant answer, falling linearly to 500 at the
 * time limit. `elapsedMs` is clamped to the limit so a late-but-accepted answer still earns 500.
 */
export function pointsForAnswer(elapsedMs: number, limitMs: number): number {
  const fraction = Math.min(Math.max(elapsedMs / limitMs, 0), 1);
  return Math.round(MAX_POINTS * (1 - fraction / 2));
}

/** Bonus for a correct answer given the streak length including it: 0, 100, 200, … up to 500. */
export function streakBonus(streak: number): number {
  return Math.min(Math.max(streak - 1, 0) * STREAK_STEP, MAX_STREAK_BONUS);
}
