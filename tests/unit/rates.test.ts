import { describe, expect, it } from 'vitest';
import { FIRE, WEAPONS, type WeaponId } from '../../src/data/weapons.ts';
import { makeStack } from '../../src/sim/bag.ts';
import { Ev } from '../../src/sim/bus.ts';
import { combat } from '../../src/sim/combat.ts';
import { step } from '../../src/sim/index.ts';
import { Btn, idleInput } from '../../src/sim/input.ts';
import type { Sim } from '../../src/sim/sim.ts';
import { spawnZombie } from '../../src/sim/spawn.ts';
import { ZState } from '../../src/sim/state.ts';
import { TILE } from '../../src/world/grid.ts';
import { testSim } from '../helpers.ts';

const SYSTEMS = [combat];
const SECONDS = 10;

/** Somebody on the open meadow with one weapon that never runs empty. */
function armed(id: WeaponId): Sim {
  const sim = testSim({}, SYSTEMS);
  const { player: p } = sim.s;
  p.x = p.px = p.y = p.py = 160.5 * TILE;
  p.slots.fill(null);
  p.slots[0] = { ...makeStack(id), mag: 9999 };
  p.hot = 0;
  return sim;
}

/** Shots of ten seconds, with the finger down all the time or as fast as anybody could click. */
function shots(sim: Sim, held: boolean): number {
  const { bus } = sim;
  let n = 0;
  for (let k = 0; k < SECONDS * 60; k++) {
    sim.input = { ...idleInput(), buttons: held || k % 2 === 0 ? Btn.Fire : 0 };
    step(sim, SYSTEMS);
    for (let e = 0; e < bus.n; e++) if (bus.type[e] === Ev.Shot) n++;
    bus.clear();
  }
  return n;
}

describe('the pace of a gun', () => {
  it.each(['smg', 'nailgun', 'flamer'] as const)(
    'is the one of the table for the %s while the trigger is held',
    id => {
      const { rate } = WEAPONS[id];
      expect(Math.abs(shots(armed(id), true) - rate * SECONDS)).toBeLessThanOrEqual(1);
    },
  );

  it('is the one of the table for a pistol that is clicked', () => {
    expect(Math.abs(shots(armed('pistol'), false) - WEAPONS.pistol.rate * SECONDS)).toBeLessThanOrEqual(1);
  });

  it('gives nothing back for a pause', () => {
    const sim = armed('smg');
    shots(sim, true);
    for (let k = 0; k < 300; k++) {
      sim.input = idleInput();
      step(sim, SYSTEMS);
    }
    expect(sim.s.player.cool).toBeGreaterThan(-1 / 60 - 1e-6);
  });

  it('burns with a flamethrower for as much as the table says, the fire on the body included', () => {
    const sim = armed('flamer');
    const { player: p, zombies: z } = sim.s;
    const i = spawnZombie(sim, p.x + 40, p.y, 'giant', ZState.Stun);
    const full = z.hp[i];
    p.angle = 0;
    shots(sim, true);
    expect((full - z.hp[i]) / SECONDS + FIRE.body).toBeCloseTo((WEAPONS.flamer as { damage: number }).damage, 0);
  });
});
