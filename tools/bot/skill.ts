export type Level = 'novice' | 'average' | 'expert';
export type LightHabit = 'timed' | 'on' | 'off' | 'torch';

/**
 * How good somebody is, as the brief puts it: the average player, 20 percent better, 20 percent worse. It counts
 * for the aim, for the time to react and for what has been gathered by the evening.
 */
export const GRADE: Record<Level, number> = { novice: 0.8, average: 1, expert: 1.2 };

/** How often somebody who is surrounded thinks of rolling through the gap instead of running into a corner. */
export const NERVE: Record<Level, number> = { novice: 0.2, average: 0.5, expert: 0.9 };

/** Seconds between the warning of a wave and the hand on the switch. */
export const LAG: Record<Level, readonly [number, number]> = {
  novice: [0, 0],
  average: [0.5, 2.5],
  expert: [0.5, 1.2],
};
