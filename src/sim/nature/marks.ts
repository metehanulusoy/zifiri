import type { GameState } from '../state.ts';

/**
 * What nature has already given. A mark is a number among the story flags: day * 100 + how often on that
 * day. Old marks are swept away every morning, so the save stays small.
 */
const PREFIX = 'n:';
const KEEP = 4;

export function timesToday(s: GameState, key: string): number {
  const v = s.story.flags[PREFIX + key] ?? 0;
  return Math.floor(v / 100) === s.day ? v % 100 : 0;
}

/** Days since the mark was made, Infinity when there is none. */
export function daysSince(s: GameState, key: string): number {
  const v = s.story.flags[PREFIX + key];
  return v === undefined ? Infinity : s.day - Math.floor(v / 100);
}

/** Counts one more for today and returns how many that makes. */
export function mark(s: GameState, key: string): number {
  const n = timesToday(s, key) + 1;
  s.story.flags[PREFIX + key] = s.day * 100 + n;
  return n;
}

export function sweep(s: GameState): void {
  const { flags } = s.story;
  for (const key of Object.keys(flags))
    if (key.startsWith(PREFIX) && s.day - Math.floor(flags[key] / 100) >= KEEP) delete flags[key];
}
