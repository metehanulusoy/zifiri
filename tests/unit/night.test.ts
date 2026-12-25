import { describe, expect, it } from 'vitest';
import { DAY } from '../../src/data/game.ts';
import { GLARE, LIGHTS } from '../../src/data/player.ts';
import { ZOMBIES, ZOMBIE_KINDS } from '../../src/data/zombies.ts';
import { makeStack } from '../../src/sim/bag.ts';
import { Ev } from '../../src/sim/bus.ts';
import { death } from '../../src/sim/death.ts';
import { glare, glareFactor } from '../../src/sim/glare.ts';
import { hurtPlayer } from '../../src/sim/hurt.ts';
import { items } from '../../src/sim/items.ts';
import { addHeat, heatCell } from '../../src/sim/noise.ts';
import { shots } from '../../src/sim/shots.ts';
import { spawnZombie } from '../../src/sim/spawn.ts';
import { ZFlag, ZState } from '../../src/sim/state.ts';
import { dayLength, NIGHT_START } from '../../src/sim/time.ts';
import { nightBudget, nightsHeld, planNight } from '../../src/sim/waves.ts';
import type { Sim } from '../../src/sim/sim.ts';
import { TILE } from '../../src/world/grid.ts';
import { order, place, run, testSim } from '../helpers.ts';
import { dusk, NIGHT, watch } from './night-kit.ts';

const cost = (kind: number): number => ZOMBIES[ZOMBIE_KINDS[kind]].cost;

describe('night plan', () => {
  it('has five waves from two sides, red and final nights seven from five', () => {
    for (const [day, n, ways] of [
      [1, 5, 2],
      [3, 7, 5],
      [7, 5, 2],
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

  it('tells the player what he has come through, and counts only nights that were held', () => {
    const [held, away] = [false, true].map(gone => {
      const sim = morning(gone);
      run(sim, DAY.night + 60, {}, NIGHT);
      return sim.s;
    });
    expect(held.story.flags).toMatchObject({ won: 2, fell: 0 });
    expect(nightsHeld(held)).toBe(2);
    expect(away.story.flags.won).toBeUndefined();
    expect(nightsHeld(away)).toBe(1);
  });

  it('counts no night that ended in his own bed after a death', () => {
    const systems = [...NIGHT, death];
    const sim = testSim({ day: 3 }, systems);
    sim.s.t = NIGHT_START - 30;
    run(sim, 60, {}, systems);
    hurtPlayer(sim, 999, 1, 0, 0);
    run(sim, 200, {}, systems);
    order(sim, { type: 'wake' }, systems);
    run(sim, 120, {}, systems);
    expect([sim.s.day, sim.s.player.mode]).toEqual([4, 'free']);
    expect(sim.s.story.flags.won).toBeUndefined();
    expect(nightsHeld(sim.s)).toBe(2);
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
  /** So much bigger is the next wave after so many lamps have burned for so many seconds of the night. */
  const factor = (lamps: number, seconds: number, prepare?: (sim: Sim) => void): number => {
    const sim = dusk(5);
    sim.s.t = NIGHT_START;
    for (let k = 0; k < lamps; k++)
      place(sim, 'projector', 90 + (k % 9) * 3, 112 + 3 * Math.floor(k / 9), 0, { powered: true, on: true });
    prepare?.(sim);
    run(sim, seconds * 60, {}, [glare]);
    return glareFactor(sim.s);
  };

  it('grows with every lamp and second over an empty yard, up to a ceiling', () => {
    const { grace, free, share, cap } = GLARE;
    expect(factor(0, 30)).toBe(1);
    expect(factor(3, grace)).toBe(1);
    expect(factor(1, grace + 10)).toBeCloseTo(1 + 10 * (1 - free) * share, 5);
    expect(factor(3, grace + 10)).toBeCloseTo(1 + 10 * (3 - free) * share, 5);
    expect(factor(9, 60)).toBe(cap);
  });

  it('asks nothing while a wave is announced or at the walls, and nothing by day', () => {
    const horde = (away: number) => (sim: Sim) => {
      spawnZombie(sim, sim.s.base.x + away, sim.s.base.y, 'walker', ZState.Wander, ZFlag.Wave);
    };
    expect(factor(4, 30, horde(GLARE.near - 20))).toBe(1);
    expect(factor(4, 30, horde(GLARE.near + 60))).toBeGreaterThan(1.1);
    expect(factor(4, 30, sim => sim.s.night.waves.push({ budget: 1, ways: [0], state: 1, at: 0 }))).toBe(1);
    expect(factor(4, 30, sim => (sim.s.t = DAY.dawn + 60))).toBe(1);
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

  it('is all that a flare costs at home, while one further out leaves its heat', () => {
    const systems = [shots, items];
    const left = (away: number, by: 'throw' | 'hand'): number => {
      const sim = testSim({ day: 5 }, systems);
      const { base, heat, player: p } = sim.s;
      const at = { x: base.x - away, y: base.y };
      Object.assign(p, at);
      if (by === 'throw') {
        const fall = { z: 0.1, vx: 0, vy: 0, vz: -1, t: 5, damage: 0, from: 0 };
        sim.s.shots.push({ kind: 'flare', ...at, px: at.x, py: at.y, ...fall });
      } else p.slots[0] = makeStack('flare');
      run(sim, 3, by === 'hand' ? { cmds: [{ type: 'use', i: 0 }] } : {}, systems);
      expect(sim.s.patches.map(q => q.kind)).toEqual(['flare']);
      return Math.max(...heat);
    };
    for (const by of ['throw', 'hand'] as const) {
      expect(left(100, by), by).toBeLessThan(1);
      expect(left(GLARE.radius + 60, by), by).toBeGreaterThanOrEqual(LIGHTS.flare.heat);
    }
  });
});
