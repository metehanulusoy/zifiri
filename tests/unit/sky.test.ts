import { describe, expect, it } from 'vitest';
import { DAY, TICKS } from '../../src/data/game.ts';
import { NOISE } from '../../src/data/player.ts';
import { SKY, WEATHER, type WeatherKind } from '../../src/data/weather.ts';
import { Ev } from '../../src/sim/bus.ts';
import { clock } from '../../src/sim/clock.ts';
import { openSim } from '../../src/sim/create.ts';
import { From, makeNoise } from '../../src/sim/noise.ts';
import type { Sim } from '../../src/sim/sim.ts';
import { setWeather, sky, skyShare, weatherSight, weatherZombies } from '../../src/sim/sky.ts';
import { NIGHT_START } from '../../src/sim/time.ts';
import { run, testSim, testWorld } from '../helpers.ts';

const SYSTEMS = [clock, sky];
const world = testWorld();
const game = (seed = 1, day = 1): Sim => testSim({ seed, day }, SYSTEMS, world);
const tick = (sim: Sim, n = 1): void => run(sim, n, {}, SYSTEMS);

/** Places of all events of a kind on the bus. */
function events(sim: Sim, type: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < sim.bus.n; i++) if (sim.bus.type[i] === type) out.push(i);
  return out;
}

/** Starts the given day at dawn without playing the one before. */
function dawnOf(sim: Sim, day: number): void {
  sim.s.day = day;
  sim.s.t = 0;
  tick(sim);
}

describe('sky', () => {
  it('turns the weather in exactly twenty seconds', () => {
    const sim = game();
    setWeather(sim, 'fog');
    tick(sim);
    expect(sim.s.sky).toMatchObject({ now: 'clear', next: 'fog', blend: 0 });
    tick(sim, 10 * TICKS);
    expect(sim.s.sky.blend).toBeCloseTo(0.5, 5);
    expect(weatherSight(sim.s)).toBeCloseTo((1 + WEATHER.fog.sight) / 2, 5);
    expect(skyShare(sim.s, 'fog')).toBeCloseTo(0.5, 5);
    let ticks = 10 * TICKS;
    while (sim.s.sky.now !== 'fog' && ticks < 60 * TICKS) {
      tick(sim);
      ticks++;
    }
    expect(Math.abs(ticks - SKY.change * TICKS)).toBeLessThanOrEqual(1);
    expect(weatherSight(sim.s)).toBeCloseTo(WEATHER.fog.sight, 5);
  });

  it('finishes a change before it starts the next one, so nothing jumps', () => {
    const sim = game();
    setWeather(sim, 'rain');
    tick(sim, 5 * TICKS);
    setWeather(sim, 'snow');
    let last = weatherZombies(sim.s);
    let sight = weatherSight(sim.s);
    for (let i = 0; i < 45 * TICKS; i++) {
      tick(sim);
      expect(Math.abs(weatherZombies(sim.s) - last)).toBeLessThan(0.001);
      expect(Math.abs(weatherSight(sim.s) - sight)).toBeLessThan(0.001);
      last = weatherZombies(sim.s);
      sight = weatherSight(sim.s);
    }
    expect(sim.s.sky.now).toBe('snow');
    expect(last).toBeCloseTo(WEATHER.snow.zombies, 5);
  });

  it('keeps the first day clear and brings rain with the first evening', () => {
    const sim = game(7);
    const dusk = DAY.dawn + DAY.day;
    for (let t = 0; t < dusk; t += 300) {
      expect(sim.s.sky).toMatchObject({ now: 'clear', next: 'clear' });
      tick(sim, 300);
    }
    tick(sim, 40 * TICKS);
    expect(sim.s.sky.now).toBe('rain');
  });

  it('never lets snow fall before day 8, whatever the seed', () => {
    const later = new Set<WeatherKind>();
    for (let seed = 1; seed <= 80; seed++) {
      const sim = game(seed);
      for (let day = 1; day <= 13; day++) {
        dawnOf(sim, day);
        const { now, next, plan, tomorrow } = sim.s.sky;
        const today = [now, next, ...plan.map(p => p.kind)];
        if (day < 8) expect(today).not.toContain('snow');
        else today.forEach(k => later.add(k));
        if (day < 7) expect(tomorrow).not.toBe('snow');
      }
    }
    expect([...later].sort()).toEqual(['clear', 'fog', 'rain', 'snow', 'storm']);
  });

  it('gives the night the weather the radio promised', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const sim = game(seed);
      for (let day = 2; day <= 9; day++) {
        const promised = sim.s.sky.tomorrow;
        dawnOf(sim, day);
        sim.s.t = NIGHT_START;
        tick(sim, 45 * TICKS);
        expect(sim.s.sky.now).toBe(promised);
      }
    }
  });

  it('sends one flash ahead of every thunderclap and lets the clap drown noise for two seconds', () => {
    const sim = game();
    setWeather(sim, 'storm');
    tick(sim, 25 * TICKS);
    sim.bus.clear();
    let flashes = 0;
    let up = 0;
    let last = 0;
    let begun = 0;
    const gaps: number[] = [];
    for (let i = 0; i < 180 * TICKS; i++) {
      const claps = events(sim, Ev.Thunder).length;
      tick(sim);
      const { flash } = sim.s.sky;
      if (last === 0 && flash > 0) {
        if (flashes > 0) gaps.push(i - begun);
        flashes++;
        begun = i;
        up = 1;
      }
      // The light goes up once and down once; it never flickers.
      if (up === 1 && flash < last) up = 0;
      if (up === 0) expect(flash).toBeLessThanOrEqual(last);
      last = flash;
      if (events(sim, Ev.Thunder).length > claps) {
        expect(i - begun).toBeGreaterThan(0.9 * TICKS);
        expect(i - begun).toBeLessThan(1.1 * TICKS);
        expect(sim.s.sky.cover).toBeCloseTo(NOISE.thunderTime, 5);
      }
    }
    expect(flashes).toBeGreaterThan(4);
    expect(Math.min(...gaps)).toBeGreaterThan(SKY.thunder[0] * TICKS * 0.95);
    // A shot under the clap carries far less. The next clap is still far away.
    sim.s.sky.thunder = SKY.thunder[0];
    sim.s.sky.cover = 1;
    sim.bus.clear();
    makeNoise(sim, 0, 0, 400, From.Weapon);
    expect(sim.bus.a(0)).toBeCloseTo(400 * WEATHER.storm.noise * NOISE.thunder, 5);
    tick(sim, 2 * TICKS);
    expect(sim.s.sky.cover).toBe(0);
  });

  it('announces red nights in three steps, each exactly once', () => {
    const sim = game(3, 3);
    const signs = (): number[] => events(sim, Ev.RedSign).map(e => sim.bus.a(e));
    tick(sim, 2);
    expect(signs()).toEqual([1]);
    sim.s.t = DAY.dawn + Math.round(DAY.day * 0.7);
    sim.s.sky.cover = 0;
    tick(sim, 2);
    expect(signs()).toEqual([1, 2]);
    const far = events(sim, Ev.Thunder);
    expect(far).toHaveLength(1);
    expect(sim.bus.a(far[0])).toBeLessThan(0.4);
    expect(sim.s.sky.cover).toBe(0);
    // A loaded game remembers what was already announced.
    const again = openSim(sim.s, world, SYSTEMS, false);
    tick(again, 2);
    expect(events(again, Ev.RedSign)).toHaveLength(0);
    again.s.t = DAY.dawn + DAY.day + 1;
    tick(again, 2);
    expect(events(again, Ev.RedSign).map(e => again.bus.a(e))).toEqual([3]);
  });

  it('knows no red signs on ordinary days and before the last night', () => {
    for (const day of [1, 2, 4, 5, 7, 8, 10]) {
      const sim = game(5, day);
      sim.s.t = NIGHT_START;
      tick(sim, 3);
      expect(events(sim, Ev.RedSign)).toHaveLength(0);
    }
  });
});
