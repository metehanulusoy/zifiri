import { DAY } from '../data/game.ts';

/** What the developer address asks for: `?seed=1234&day=5&hour=20&debug=1`. */
export interface Address {
  /** A game starts at once, without the menu. */
  jump: boolean;
  seed: number | null;
  day: number;
  hour: number | null;
  debug: boolean;
}

const whole = (v: string | null, lo: number, hi: number): number | null => {
  if (v === null || !/^\d{1,10}$/.test(v)) return null;
  const n = Number(v);
  return n >= lo && n <= hi ? n : null;
};

export function readAddress(search: string): Address {
  const q = new URLSearchParams(search);
  const seed = whole(q.get('seed'), 0, 0xffffffff);
  const day = whole(q.get('day'), 1, 99);
  const hour = whole(q.get('hour'), 0, 23);
  return { jump: day !== null || hour !== null, seed, day: day ?? 1, hour, debug: q.get('debug') === '1' };
}

/** Ticks after 06:00 at which the clock shows this hour. */
export function ticksAt(hour: number, night: number): number {
  const [h0, h1, h2, h3, h4] = DAY.hours;
  const h = hour < h0 ? hour + 24 : hour;
  const parts: [number, number, number][] = [
    [h0, h1, DAY.dawn],
    [h1, h2, DAY.day],
    [h2, h3, DAY.dusk],
    [h3, h4, night],
  ];
  let t = 0;
  for (const [a, b, len] of parts) {
    if (h < b) return Math.round(t + ((h - a) / (b - a)) * len);
    t += len;
  }
  return t - 1;
}
