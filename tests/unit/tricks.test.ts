import { describe, expect, it } from 'vitest';
import { SPECIAL, ZOMBIES, type ZombieKind } from '../../src/data/zombies.ts';
import { fields } from '../../src/sim/fields.ts';
import { noise } from '../../src/sim/noise.ts';
import { shots } from '../../src/sim/shots.ts';
import type { Sim } from '../../src/sim/sim.ts';
import { spawnZombie } from '../../src/sim/spawn.ts';
import { ZFlag, ZState } from '../../src/sim/state.ts';
import { DT, NIGHT_START } from '../../src/sim/time.ts';
import { zombies } from '../../src/sim/zombies.ts';
import { TILE } from '../../src/world/grid.ts';
import { run, testSim } from '../helpers.ts';

const SYSTEMS = [fields, zombies, noise];

/** Night on the open meadow, with a player nothing can hurt. */
function meadow(): Sim {
  const sim = testSim({ day: 8 }, SYSTEMS);
  const { s } = sim;
  s.t = NIGHT_START + 600;
  sim.debug.god = true;
  s.player.x = s.player.y = 140 * TILE;
  run(sim, 10, {}, SYSTEMS);
  return sim;
}

/** Puts one down `dx` pixels east of the player, looking at him. */
function facing(sim: Sim, kind: ZombieKind, dx: number, state: number = ZState.Wander): number {
  const { player: p, zombies: z } = sim.s;
  const i = spawnZombie(sim, p.x + dx, p.y, kind, state);
  z.angle[i] = Math.PI;
  return i;
}

describe('a dazed zombie', () => {
  it.each([
    [40, 'sees the player'],
    [22, 'could touch the player'],
  ])('stays dazed for the whole time, %i px away, where it %s', dx => {
    const sim = meadow();
    const { zombies: z } = sim.s;
    const i = facing(sim, 'giant', dx, ZState.Stun);
    z.cool[i] = SPECIAL.chargeStun;
    let ticks = 0;
    while (z.state[i] === ZState.Stun && ticks < 600) {
      run(sim, 1, {}, SYSTEMS);
      ticks++;
    }
    expect(ticks * DT).toBeGreaterThan(SPECIAL.chargeStun - 0.05);
    // It has not forgotten whom it saw meanwhile.
    expect(z.state[i]).toBe(ZState.Chase);
    expect(z.flags[i] & ZFlag.Charging).toBe(0);
  });
});

describe('the roar of the shepherd', () => {
  const ALL = [shots, ...SYSTEMS];

  /** He lifts his staff, and something comes down so many pixels beside him. Is he dazed by it? */
  function breaks(kind: 'flare' | 'molotov' | 'pipebomb', away: number): boolean {
    const sim = meadow();
    const { zombies: z } = sim.s;
    const i = facing(sim, 'shepherd', 120, ZState.Chase);
    z.lost[i] = 0;
    z.hp[i] = ZOMBIES.shepherd.hp * 0.74;
    run(sim, 20, {}, ALL);
    expect(z.flags[i] & ZFlag.Preparing).not.toBe(0);
    const at = { x: z.x[i], y: z.y[i] + away, z: 0.1 };
    sim.s.shots.push({ kind, ...at, px: at.x, py: at.y, vx: 0, vy: 0, vz: -1, t: 5, damage: 0, from: 0 });
    // The fuse of a pipe bomb is a little shorter than the roar.
    run(sim, kind === 'pipebomb' ? 98 : 2, {}, ALL);
    return z.state[i] === ZState.Stun;
  }

  it.each(['flare', 'molotov', 'pipebomb'] as const)('is broken by a %s right beside him and by no other', kind => {
    expect([40, 60].map(d => breaks(kind, d))).toEqual([true, false]);
  });
});
