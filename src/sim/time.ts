import { DAY, TICKS } from '../data/game.ts';
import { ENDLESS } from '../data/nights.ts';
import type { GameState } from './state.ts';

export const DT = 1 / TICKS;

/** From this share of the night on the sky grows pale: the last half minute. */
const PALING = 0.89;

export const Part = { Dawn: 0, Day: 1, Dusk: 2, Night: 3 } as const;
export type PartId = 0 | 1 | 2 | 3;

const DAWN_END = DAY.dawn;
const DAY_END = DAY.dawn + DAY.day;
const DUSK_END = DAY.dawn + DAY.day + DAY.dusk;

/** Ticks a whole day takes in this game; only the custom mode changes the night. */
export function dayLength(s: GameState): number {
  return DUSK_END + nightLength(s);
}

export function nightLength(s: GameState): number {
  return Math.round(DAY.night * s.custom.night);
}

export const NIGHT_START = DUSK_END;

export function partOf(t: number): PartId {
  return t < DAWN_END ? 0 : t < DAY_END ? 1 : t < DUSK_END ? 2 : 3;
}

/** How far the current part has come, 0..1. */
export function partProgress(s: GameState): number {
  const { t } = s;
  if (t < DAWN_END) return t / DAWN_END;
  if (t < DAY_END) return (t - DAWN_END) / DAY.day;
  if (t < DUSK_END) return (t - DAY_END) / DAY.dusk;
  return Math.min(1, (t - DUSK_END) / nightLength(s));
}

export function isNight(s: GameState): boolean {
  return s.t >= NIGHT_START;
}

/** Outdoor daylight, 0..1. */
export function daylight(s: GameState): number {
  const p = partProgress(s);
  switch (partOf(s.t)) {
    case 0:
      return 0.35 + 0.65 * p;
    case 1:
      return 1;
    case 2:
      return 1 - 0.95 * p;
    default:
      return p > PALING ? ((p - PALING) / (1 - PALING)) * 0.35 : 0;
  }
}

/** Minutes on the clock, 0..1439. */
export function clockMinutes(s: GameState): number {
  const [h0, h1, h2, h3, h4] = DAY.hours;
  const p = partProgress(s);
  const part = partOf(s.t);
  const a = [h0, h1, h2, h3][part];
  const b = [h1, h2, h3, h4][part];
  return Math.floor((a + (b - a) * p) * 60 + 1e-6) % 1440;
}

export function clockText(s: GameState): string {
  const m = clockMinutes(s);
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

/** What the clock will say so many seconds from now, empty when the day is over by then. */
export function clockIn(s: GameState, seconds: number): string {
  const t = s.t + seconds * TICKS;
  return t < dayLength(s) ? clockText({ ...s, t }) : '';
}

/** Red nights come on days 3, 6 and 9, later on every third day. */
export function isRed(day: number): boolean {
  return day !== DAY.storyDays && day % ENDLESS.redEvery === 0;
}

/** The last night of the story. */
export function isFinal(s: GameState): boolean {
  return s.day === DAY.storyDays && s.mode !== 'endless';
}
