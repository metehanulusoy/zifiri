import { describe, expect, it } from 'vitest';
import { DAY, TICKS, type Mode } from '../../src/data/game.ts';
import { SKY, WEATHERS, type WeatherKind } from '../../src/data/weather.ts';
import { Ev } from '../../src/sim/bus.ts';
import { clock } from '../../src/sim/clock.ts';
import { openSim } from '../../src/sim/create.ts';
import { listen } from '../../src/sim/quest/radio.ts';
import type { Sim } from '../../src/sim/sim.ts';
import { setWeather, sky, weatherOf } from '../../src/sim/sky.ts';
import { isRed } from '../../src/sim/time.ts';
import { place, run, testSim, testWorld } from '../helpers.ts';

const SYSTEMS = [clock, sky];
const world = testWorld();
const game = (seed: number, mode: Mode = 'story', day = 1): Sim => testSim({ seed, mode, day }, SYSTEMS, world);

/** Starts the given day at dawn without playing the one before. */
function dawnOf(sim: Sim, day: number): void {
  sim.s.day = day;
  sim.s.t = 0;
  run(sim, 1, {}, SYSTEMS);
}

/** Everything that is planned for today, with the times. */
const today = (sim: Sim): string =>
  [sim.s.sky.next, ...sim.s.sky.plan.map(p => `${p.kind} ${p.at}`), sim.s.sky.tomorrow].join(' ');

describe('first snow', () => {
  it('falls all through day 8, and the radio names it the day before', () => {
    for (const mode of ['story', 'daily', 'custom'] as const)
      for (let seed = 1; seed <= 40; seed++) {
        const sim = game(seed, mode);
        dawnOf(sim, 7);
        expect(sim.s.sky.tomorrow).toBe('snow');
        dawnOf(sim, 8);
        expect(sim.s.sky.plan.map(p => p.kind).join()).toBe('snow');
        run(sim, 61 * TICKS, {}, SYSTEMS);
        expect(sim.s.sky.now).toBe('snow');
      }
  });

  it('is left to chance in the endless mode, where the radio only tells of it when it falls', () => {
    const told = { snow: 0, dry: 0 };
    for (let seed = 1; seed <= 60; seed++) {
      const sim = game(seed, 'endless', 8);
      place(sim, 'radio', 103, 102, 0, { powered: true });
      listen(sim);
      const line = sim.s.dialog?.data.day;
      if (weatherOf(sim.s, 8) === 'snow') {
        told.snow++;
        expect(line).toBe('event.radio.day.8');
      } else {
        told.dry++;
        expect(line).toMatch(/^event\.radio\.more\.\d$/);
      }
    }
    expect(told.snow).toBeGreaterThan(8);
    expect(told.dry).toBeGreaterThan(told.snow);
  });

  it('also comes to a game that was saved when something else was promised', () => {
    const { s } = game(5, 'story', 7);
    s.sky.tomorrow = 'clear';
    const sim = openSim(s, world, SYSTEMS, false);
    expect(s.sky.tomorrow).toBe('snow');
    dawnOf(sim, 8);
    expect(s.sky.plan.map(p => p.kind)).toEqual(['snow']);
  });
});

describe('weather of the daily game', () => {
  it('does not depend on what the player did', () => {
    for (let seed = 20261224; seed < 20261234; seed++) {
      const [a, b] = [game(seed, 'daily'), game(seed, 'daily')];
      for (let day = 1; day <= DAY.storyDays; day++) {
        // Cards, wounds of the people and sounds out of the dark all draw from this stream.
        for (let k = 0; k < day; k++) b.rng.story.next();
        dawnOf(a, day);
        dawnOf(b, day);
        expect(today(b)).toBe(today(a));
      }
    }
  });

  it('thunders at the same moments and equally loud', () => {
    const claps = (noise: number): string[] => {
      const sim = game(9, 'daily', 5);
      setWeather(sim, 'storm');
      const out: string[] = [];
      for (let t = 0; t < 200 * TICKS; t++) {
        for (let k = 0; k < noise; k++) sim.rng.story.next();
        sim.bus.clear();
        run(sim, 1, {}, SYSTEMS);
        for (let e = 0; e < sim.bus.n; e++)
          if (sim.bus.type[e] === Ev.Thunder) out.push(`${sim.s.t} ${sim.bus.a(e)}`);
      }
      return out;
    };
    const first = claps(0);
    expect(first.length).toBeGreaterThan(4);
    expect(new Set(first).size).toBe(first.length);
    expect(claps(1)).toEqual(first);
  });

  it('keeps the odds of the table', () => {
    const count = (days: readonly number[], mode: Mode): Record<WeatherKind, number> => {
      const n = { clear: 0, rain: 0, fog: 0, storm: 0, snow: 0 };
      const { s } = game(1, mode);
      for (s.seed = 1; s.seed <= 1500; s.seed++) for (const day of days) n[weatherOf(s, day)]++;
      return n;
    };
    const calm = [2, 4, 5, 7].filter(day => !isRed(day));
    const early = count(calm, 'story');
    const late = count([8, 10], 'endless');
    for (const [n, odds, all] of [
      [early, SKY.odds, 1500 * calm.length],
      [late, SKY.lateOdds, 3000],
    ] as const) {
      const sum = WEATHERS.reduce((a, k) => a + odds[k], 0);
      for (const k of WEATHERS) expect(Math.abs(n[k] / all - odds[k] / sum), k).toBeLessThan(0.03);
    }
    // Nobody would see the red sky through fog.
    expect(count([3, 6, 9], 'story').fog).toBe(0);
  });
});
