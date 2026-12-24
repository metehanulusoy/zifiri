import { describe, expect, it } from 'vitest';
import { DAY } from '../../src/data/game.ts';
import { GLARE, LIGHTS } from '../../src/data/player.ts';
import { ZOMBIES, ZOMBIE_KINDS } from '../../src/data/zombies.ts';
import { Ev } from '../../src/sim/bus.ts';
import { glare, glareFactor } from '../../src/sim/glare.ts';
import { addHeat, heatCell } from '../../src/sim/noise.ts';
import { spawnZombie } from '../../src/sim/spawn.ts';
import { ZFlag, ZState } from '../../src/sim/state.ts';
import { dayLength } from '../../src/sim/time.ts';
import { nightBudget, planNight } from '../../src/sim/waves.ts';
import type { Sim } from '../../src/sim/sim.ts';
import { TILE } from '../../src/world/grid.ts';
import { place, run } from '../helpers.ts';
import { dusk, NIGHT, watch } from './night-kit.ts';

const cost = (kind: number): number => ZOMBIES[ZOMBIE_KINDS[kind]].cost;

describe('night plan', () => {
  it('has five waves from two sides, red and final nights seven from five', () => {
    for (const [day, n, ways] of [
      [1, 5, 2],
      [3, 7, 5],
      [8, 5, 2],
      [10, 7, 5],
    ] as const) {
      const sim = dusk(day);
      planNight(sim);
      expect(sim.s.night.waves).toHaveLength(n);
      for (const w of sim.s.night.waves) expect(new Set(w.ways).size).toBe(ways);
      expect(sim.s.night.waves.reduce((a, w) => a + w.budget, 0)).toBeCloseTo(1, 5);
    }
  });

  it('spends the budget of the night and not more', () => {
    for (const day of [1, 5, 8]) {
      const sim = dusk(day);
      run(sim, 250 * 60, {}, NIGHT);
      const { night, zombies: z } = sim.s;
      let spent = 0;
      for (let i = 0; i < z.n; i++)
        if (z.alive[i] === 1 && (z.flags[i] & ZFlag.Wave) !== 0) spent += cost(z.kind[i]);
      expect(night.queue).toHaveLength(0);
      expect(spent).toBeLessThanOrEqual(nightBudget(sim.s) + 1e-6);
      expect(spent).toBeGreaterThan(nightBudget(sim.s) - 8);
    }
  });

  it('comes first from where the day was loud', () => {
    const sim = dusk(4);
    addHeat(sim, sim.s.base.x - 700, sim.s.base.y, 60);
    planNight(sim);
    expect(Math.abs(Math.abs(sim.s.night.waves[0].ways[0]) - Math.PI)).toBeLessThan(0.5);
  });
});

describe('dawn', () => {
  const morning = (away: boolean): Sim => {
    const sim = dusk(2);
    if (away) sim.s.player.x = sim.s.player.px = sim.s.base.x + 1500;
    return sim;
  };

  it('counts the night for whoever stayed near home', () => {
    const left = DAY.night + 60;
    expect(watch(morning(false), left, Ev.NightWon)).toHaveLength(1);
    expect(watch(morning(true), left, Ev.NightWon)).toHaveLength(0);
  });

  it('sends the leftovers away from the walls', () => {
    const sim = morning(false);
    run(sim, dayLength(sim.s) - sim.s.t - 10, {}, NIGHT);
    const { zombies: z, base } = sim.s;
    const far = spawnZombie(sim, base.x + 420, base.y, 'walker', ZState.Wander, ZFlag.Wave);
    run(sim, 60, {}, NIGHT);
    expect(sim.s.day).toBe(3);
    expect(z.flags[far] & ZFlag.Wave).toBe(0);
    expect(z.region[far]).toBe(3);
    expect(sim.s.night.waves).toHaveLength(0);
  });
});

describe('glare', () => {
  it('is free for one lamp, grows with more and has a ceiling', () => {
    const factor = (n: number): number => {
      const sim = dusk(5);
      for (let k = 0; k < n; k++)
        place(sim, 'projector', 90 + (k % 9) * 3, 112 + 3 * Math.floor(k / 9), 0, { powered: true, on: true });
      run(sim, 20 * 60, {}, [glare]);
      return glareFactor(sim.s);
    };
    expect(factor(0)).toBe(1);
    expect(factor(1)).toBe(1);
    expect(factor(4)).toBeCloseTo(1 + 3 * GLARE.share, 1);
    expect(factor(20)).toBe(GLARE.cap);
  });

  it('makes nobody pay twice: a lamp at home is not noise as well, one further out is', () => {
    const sim = dusk(5);
    const { base, heat } = sim.s;
    const [x, y] = [Math.floor(base.x / TILE), Math.floor(base.y / TILE)];
    place(sim, 'projector', x + 5, y, 0, { powered: true, on: true });
    place(sim, 'projector', x - 45, y, 0, { powered: true, on: true });
    heat.fill(0);
    run(sim, 10 * 60, {}, [glare]);
    expect(heat[heatCell(base.x + 5 * TILE, base.y)]).toBe(0);
    expect(heat[heatCell(base.x - 45 * TILE, base.y)]).toBeCloseTo(10 * LIGHTS.projector.heat, 1);
  });
});
