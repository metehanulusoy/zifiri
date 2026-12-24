import { hash2f } from '../../core/rng.ts';
import { TICKS } from '../../data/game.ts';
import { CALENDAR, HAPPENING, HAPPENINGS, type Happening } from '../../data/happenings.ts';
import type { Sim } from '../sim.ts';
import type { GameState } from '../state.ts';
import { isRed } from '../time.ts';

/** One happening of the day as it is saved. `at` is a tick of the day; what x, y and n mean depends on the kind. */
export type Entry = GameState['story']['events'][number];

/** The notebook tells about what is Told or Acting. Stays is no news any more but still about: the dog after its meal. */
export const Stage = { Planned: 0, Told: 1, Acting: 2, Over: 3, Stays: 4 } as const;

export const ticks = (seconds: number): number => Math.round(seconds * TICKS);

export function entry(s: GameState, kind: string): Entry | null {
  for (const e of s.story.events) if (e.kind === kind) return e;
  return null;
}

/** The entry of a kind while it is going on, or null. */
export function acting(s: GameState, kind: string): Entry | null {
  const e = entry(s, kind);
  return e?.state === Stage.Acting ? e : null;
}

/**
 * A number in [0, 1) for one detail of one day. It depends on the seed alone and never on what the player did,
 * so everybody meets the same things in the daily game.
 */
export function dice(s: GameState, kind: Happening | 'job', detail: number): number {
  const k = kind === 'job' ? HAPPENINGS.length : HAPPENINGS.indexOf(kind);
  return hash2f(s.day * 32 + k, detail, s.seed);
}

const key = (day: number): string => 'cal.' + day;

/** What the calendar holds for a day. */
export function calendarOf(s: GameState, day: number): Happening[] {
  const v = s.story.flags[key(day)] ?? 0;
  return [v % 16, Math.floor(v / 16)].filter(k => k > 0).map(k => HAPPENINGS[k - 1]);
}

/** Draws ten days at once, so that rare things surely come and big ones never meet. `from` is the first day. */
export function drawCalendar(sim: Sim, from: number): void {
  const { s, rng } = sim;
  const { story: r } = rng;
  const start = from === 1;
  const days: Happening[][] = Array.from({ length: CALENDAR.block + 1 }, () => []);
  const count = new Map<Happening, number>();
  const put = (d: number, k: Happening): void => {
    days[d].push(k);
    count.set(k, (count.get(k) ?? 0) + 1);
  };

  if (start) {
    // The first day gets one friendly thing and nothing else.
    const [a, b] = r.shuffle([...CALENDAR.once]);
    put(1, a);
    put(r.between(2, HAPPENING[b].days[1]), b);
  }
  put(CALENDAR.block, r.pick(CALENDAR.lastDay));
  put(r.between(...HAPPENING.helicopter.days), 'helicopter');
  for (const [lo, hi] of CALENDAR.trader)
    if ((count.get('trader') ?? 0) < HAPPENING.trader.most) put(r.between(lo, hi), 'trader');

  const fits = (k: Happening, d: number, apart: boolean): boolean => {
    const def = HAPPENING[k];
    const day = from + d - 1;
    if (def.weight === 0 || (count.get(k) ?? 0) >= def.most) return false;
    if (start && (d < def.days[0] || d > def.days[1])) return false;
    if (def.calmOnly && isRed(day)) return false;
    if (def.big && days[d].some(o => HAPPENING[o].big)) return false;
    return !(apart ? [d - 1, d, d + 1] : [d]).some(o => days[o]?.includes(k));
  };
  const draw = (d: number, apart: boolean): number =>
    r.weighted(HAPPENINGS.map(o => (fits(o, d, apart) ? HAPPENING[o].weight : 0)));
  // Every day gets its first one before any day gets a second, so that none runs out of things to draw from.
  for (const want of [1, 2])
    for (let d = start ? 2 : 1; d < CALENDAR.block; d++) {
      if (days[d].length >= want || (want === 2 && !r.chance(CALENDAR.second))) continue;
      let k = draw(d, true);
      // Better the same thing on two days in a row than a day without anything.
      if (k < 0 && want === 1) k = draw(d, false);
      if (k >= 0) put(d, HAPPENINGS[k]);
    }
  for (let d = 1; d <= CALENDAR.block; d++) {
    const [a, b] = days[d].map(k => HAPPENINGS.indexOf(k) + 1);
    s.story.flags[key(from + d - 1)] = (a ?? 0) + 16 * (b ?? 0);
  }
}

/** Makes sure that this day has been drawn. */
export function ensureCalendar(sim: Sim, day: number): void {
  if (sim.s.story.flags[key(day)] === undefined)
    drawCalendar(sim, Math.floor((day - 1) / CALENDAR.block) * CALENDAR.block + 1);
}

/** Tick at which a happening of today acts. */
export function hourOf(s: GameState, kind: Happening): number {
  const [lo, hi] = HAPPENING[kind].at;
  return ticks(lo + (hi - lo) * dice(s, kind, 0));
}
