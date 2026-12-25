import { describe, expect, it } from 'vitest';
import { DAY } from '../../src/data/game.ts';
import { WAKE } from '../../src/data/player.ts';
import { clock } from '../../src/sim/clock.ts';
import { death } from '../../src/sim/death.ts';
import { fields } from '../../src/sim/fields.ts';
import { hurtPlayer } from '../../src/sim/hurt.ts';
import type { Sim } from '../../src/sim/sim.ts';
import { spawnZombie } from '../../src/sim/spawn.ts';
import { ZFlag, ZState } from '../../src/sim/state.ts';
import { NIGHT_START } from '../../src/sim/time.ts';
import { zombies } from '../../src/sim/zombies.ts';
import { TILE } from '../../src/world/grid.ts';
import { HOUSE, order, run, testSim } from '../helpers.ts';

const ONLY = [clock, fields, death];

/** The horde stands in the house, and the player dies among them. */
function overrun(t: number, n: number, flags = 0): Sim {
  const sim = testSim({}, ONLY);
  const { s } = sim;
  s.t = t;
  s.player.x = s.base.x;
  s.player.y = s.base.y;
  for (let k = 0; k < n; k++) {
    const x = (HOUSE.x + 1.5 + (k % 6)) * TILE;
    const y = (HOUSE.y + 1.5 + (Math.floor(k / 6) % 4)) * TILE;
    spawnZombie(sim, x, y, 'walker', ZState.Chase, flags);
  }
  hurtPlayer(sim, 999, 1, 0, 0);
  run(sim, 150, {}, ONLY);
  order(sim, { type: 'wake' }, ONLY);
  return sim;
}

/** Everybody on his feet or asleep, without the player's old body. */
function others({ s: { zombies: z } }: Sim): number[] {
  const all: number[] = [];
  for (let i = 0; i < z.n; i++) if (z.alive[i] === 1 && (z.flags[i] & ZFlag.Old) === 0) all.push(i);
  return all;
}

describe('the horde that killed the player', () => {
  it('has wandered out of the house by day, and is still there', () => {
    const sim = overrun(DAY.dawn + 1000, 24);
    const { zombies: z, player: p } = sim.s;
    const all = others(sim);
    expect(all).toHaveLength(24);
    for (const i of all) {
      expect(sim.world.building[Math.floor(z.y[i] / TILE) * 256 + Math.floor(z.x[i] / TILE)]).toBe(0);
      const d = Math.hypot(z.x[i] - p.x, z.y[i] - p.y);
      expect(d).toBeGreaterThan(WAKE.clear - 30);
      expect(d).toBeLessThan(WAKE.yard + 60);
    }
    const asleep = all.filter(i => z.state[i] === ZState.Sleep).length;
    expect(asleep).toBeGreaterThan(8);
    expect(asleep).toBeLessThan(24);
  });

  it('takes his own old body along, with the bag, and lets him come round', () => {
    for (const t of [DAY.dawn + 1000, NIGHT_START + 600]) {
      const sim = overrun(t, 0);
      const { zombies: z, player: p, relics } = sim.s;
      const { zombie } = relics[0];
      expect(z.alive[zombie]).toBe(1);
      expect(z.flags[zombie]).toBe(ZFlag.Old);
      expect(z.state[zombie]).toBe(ZState.Wander);
      const d = Math.hypot(z.x[zombie] - p.x, z.y[zombie] - p.y);
      expect(d).toBeGreaterThan(WAKE.clear - 30);
      expect(d).toBeLessThan(WAKE.yard + 60);
      // Somebody who only looks around for a while is not struck down a second time.
      run(sim, 15 * 60, {}, [...ONLY, zombies]);
      expect(p.mode).toBe('free');
      expect(p.hp).toBe(WAKE.hp);
    }
  });

  it('goes home at dawn like after any other night', () => {
    const sim = overrun(NIGHT_START + 600, 12, ZFlag.Wave);
    expect(others(sim)).toHaveLength(0);
    expect(sim.s.regions.reduce((sum, r) => sum + r.asleep + r.awake, 0)).toBe(12);
  });
});
