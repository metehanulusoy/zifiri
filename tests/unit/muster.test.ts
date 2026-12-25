import { describe, expect, it } from 'vitest';
import { WAVES } from '../../src/data/nights.ts';
import { LIGHT_RULE, ZOMBIES, ZOMBIE_KINDS } from '../../src/data/zombies.ts';
import { Ev } from '../../src/sim/bus.ts';
import { yardIsEmpty } from '../../src/sim/glare.ts';
import { lampLight } from '../../src/sim/light.ts';
import { From, makeNoise } from '../../src/sim/noise.ts';
import type { Sim } from '../../src/sim/sim.ts';
import { ZFlag, ZState } from '../../src/sim/state.ts';
import { nightBudget, nightTime, restOfNight } from '../../src/sim/waves.ts';
import { zombies } from '../../src/sim/zombies.ts';
import { place, run } from '../helpers.ts';
import { dusk, NIGHT } from './night-kit.ts';

const SECOND = 60;
const WALKING = [...NIGHT, zombies];

/** The living of the pool that carry a flag. */
function flagged(sim: Sim, flag: number): number[] {
  const { zombies: z } = sim.s;
  return Array.from({ length: z.n }, (_, i) => i).filter(i => z.alive[i] === 1 && (z.flags[i] & flag) !== 0);
}

const fromBase = (sim: Sim, i: number): number =>
  Math.hypot(sim.s.zombies.x[i] - sim.s.base.x, sim.s.zombies.y[i] - sim.s.base.y);

/** The kinds that came with every wave of the night. Whoever has started is taken off the stage again. */
function comers(sim: Sim): string[][] {
  const { s } = sim;
  const out: string[][] = [];
  for (let k = 0; k < 260 * SECOND; k++) {
    run(sim, 1, {}, NIGHT);
    const begun = s.night.waves.filter(w => w.state === 2).length;
    if (begun === out.length || s.night.queue.length > 0) continue;
    const wave = flagged(sim, ZFlag.Wave);
    out.push(wave.map(i => ZOMBIE_KINDS[s.zombies.kind[i]]));
    for (const i of wave) s.zombies.alive[i] = 0;
  }
  return out;
}

const price = (kinds: readonly string[]): number =>
  kinds.reduce((a, k) => a + ZOMBIES[k as (typeof ZOMBIE_KINDS)[number]].cost, 0);

describe('who comes with a wave', () => {
  it.each(['easy', 'normal', 'hard'] as const)(
    'shows every new kind with the last wave of night 6, %s',
    difficulty => {
      const sim = dusk(6, { difficulty });
      const waves = comers(sim);
      expect(waves).toHaveLength(WAVES.red.shares.length);
      expect(waves.at(-1)!.filter(k => k === 'giant')).toHaveLength(1);
      expect(waves.at(-1)).toContain('armored');
      for (const w of waves.slice(0, -1)) expect(w).not.toContain('giant');
      // They are saved up for, not added on top.
      const all = nightBudget(sim.s);
      expect(price(waves.flat())).toBeLessThanOrEqual(all);
      expect(price(waves.flat())).toBeGreaterThan(all - 1);
    },
  );

  it('lets the shepherd in first when the stage is full', () => {
    const sim = dusk(10);
    const { s } = sim;
    const alive = (): number => s.zombies.alive.subarray(0, s.zombies.n).reduce((a, v) => a + v, 0);
    while (s.night.warned < WAVES.bossWave - 1 || s.night.queue.length > 0) run(sim, 1, {}, NIGHT);
    s.cap = alive();
    while (s.night.warned < WAVES.bossWave) run(sim, 1, {}, NIGHT);
    s.cap++;
    run(sim, SECOND, {}, NIGHT);
    expect(s.night.queue.length).toBeGreaterThan(0);
    expect(flagged(sim, ZFlag.Wave).map(i => ZOMBIE_KINDS[s.zombies.kind[i]])).toContain('shepherd');
  });
});

describe('before its time a wave', () => {
  it('stands around the base when it starts, and has not set foot in the light', () => {
    const sim = dusk(6);
    const { s } = sim;
    for (const [x, y, angle] of [
      [96, 112, 0],
      [110, 96, 1.5],
      [104, 114, 1.6],
    ])
      place(sim, 'projector', x, y, 0, { powered: true, on: true, fuel: 1, angle });
    s.t -= 20 * SECOND;
    let waves = 0;
    let waiting: number[] = [];
    while (waves < 3) {
      run(sim, 1, {}, WALKING);
      for (let e = 0; e < sim.bus.n; e++) if (sim.bus.type[e] === Ev.WaveStart) waves++;
      const started = sim.bus.n > 0 && flagged(sim, ZFlag.Gathering).length === 0 && waiting.length > 0;
      sim.bus.clear();
      if (started) {
        const near = waiting.filter(i => fromBase(sim, i) < WAVES.near - 15);
        expect(near.length / waiting.length).toBeGreaterThan(0.8);
        for (const i of waiting) s.zombies.alive[i] = 0;
      }
      waiting = flagged(sim, ZFlag.Gathering);
      for (const i of waiting)
        expect(lampLight(sim, s.zombies.x[i], s.zombies.y[i]), `at ${nightTime(s)}`).toBeLessThan(LIGHT_RULE.dark);
    }
  });

  /** The second wave of night 5 is out in the dark and has not been announced. */
  function outside(): { sim: Sim; before: number } {
    const sim = dusk(5);
    const { s } = sim;
    while (s.night.waves[0]?.state !== 2) run(sim, 1, {}, WALKING);
    for (const i of flagged(sim, ZFlag.Wave)) s.zombies.alive[i] = 0;
    const before = restOfNight(s);
    while (flagged(sim, ZFlag.Gathering).length === 0) run(sim, 1, {}, WALKING);
    run(sim, 10 * SECOND, {}, WALKING);
    expect(flagged(sim, ZFlag.Gathering).length).toBeGreaterThan(5);
    expect(s.night.warned).toBe(1);
    return { sim, before };
  }

  it('gives nothing away', () => {
    const { sim, before } = outside();
    const { s } = sim;
    expect(yardIsEmpty(s)).toBe(true);
    expect(s.night.left).toBe(0);
    // It is not counted twice, as bodies and as a wave to come.
    expect(restOfNight(s)).toBeCloseTo(before, 1);
  });

  it('does not run after a shot, but whoever a light finds comes at once', () => {
    const { sim } = outside();
    const { s } = sim;
    const waiting = flagged(sim, ZFlag.Gathering);
    makeNoise(sim, s.base.x, s.base.y, 900, From.Weapon);
    run(sim, SECOND, {}, WALKING);
    expect(flagged(sim, ZFlag.Gathering)).toEqual(waiting);
    for (const i of waiting) expect(s.zombies.state[i]).toBe(ZState.Wander);
    const [first] = waiting;
    const from = fromBase(sim, first);
    s.patches.push({ kind: 'flare', x: s.zombies.x[first], y: s.zombies.y[first], t: 30, radius: 1 } as never);
    run(sim, 2 * SECOND, {}, WALKING);
    expect(s.zombies.flags[first] & ZFlag.Gathering).toBe(0);
    expect(fromBase(sim, first)).toBeLessThan(from - 20);
  });
});
