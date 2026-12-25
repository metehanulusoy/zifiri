import { afterEach, describe, expect, it } from 'vitest';
import { watchGame } from '../../src/input/index.ts';
import { CHEST, TILT } from '../../src/input/math.ts';
import type { ZombieKind } from '../../src/data/zombies.ts';
import type { Sim } from '../../src/sim/sim.ts';
import { spawnZombie } from '../../src/sim/spawn.ts';
import { ZState } from '../../src/sim/state.ts';
import { TILE } from '../../src/world/grid.ts';
import { HOUSE, testSim } from '../helpers.ts';
import { Desk } from './input-kit.ts';

function field(...dead: [ZombieKind, number, number, number?][]): Sim {
  const sim = testSim({ day: 1 });
  sim.s.zombies.alive.fill(0);
  for (const [kind, x, y, state = ZState.Chase] of dead)
    spawnZombie(sim, sim.s.player.x + x, sim.s.player.y + y, kind, state);
  return sim;
}

/** Points at a spot of the picture: x to the side of the player's feet, `up` above a place `south` of them. */
function point(sim: Sim, x: number, south: number, up: number): [number, number] {
  const p = new Desk();
  watchGame(sim, false);
  p.mouse(p.ctx.px + x * p.ctx.scale, p.ctx.py + (south * TILT + CHEST - up) * p.ctx.scale);
  p.steps(1);
  return [p.f.ax, p.f.ay];
}

afterEach(() => watchGame(null, false));

describe('the mouse on somebody', () => {
  it('aims at him, whether it points at his head or at his feet', () => {
    const sim = field(['walker', 4, 16]);
    for (const up of [0, 6, 12, 19]) {
      const [ax, ay] = point(sim, 5, 16, up);
      expect([ax, ay], `${up} pixels above the ground`).toEqual([expect.closeTo(4, 3), expect.closeTo(16, 3)]);
    }
    // Beside him the hand points at whatever is as high as itself, as ever.
    expect(point(sim, 30, 16, CHEST)).toEqual([expect.closeTo(30, 3), expect.closeTo(16, 3)]);
  });

  it('means the one in front when two stand behind each other', () => {
    const sim = field(['walker', 40, 30], ['walker', 41, 40]);
    expect(point(sim, 40, 40, 14)[1]).toBeCloseTo(40, 3);
    expect(point(sim, 40, 30, 18)[1]).toBeCloseTo(30, 3);
  });

  it('knows the size of everybody', () => {
    expect(point(field(['crawler', 0, 40]), 0, 40, 18)[1]).not.toBeCloseTo(40, 0);
    expect(point(field(['giant', 0, 40]), 0, 40, 30)[1]).toBeCloseTo(40, 3);
  });

  it('finds nobody behind a wall', () => {
    const sim = field(['walker', 0, -40]);
    const { player: p, zombies: z } = sim.s;
    p.y = (HOUSE.y + HOUSE.l + 1) * TILE;
    p.x = (HOUSE.x + 1.5) * TILE;
    z.x[0] = p.x;
    z.y[0] = p.y - 40;
    expect(point(sim, 0, -40, 10)[1]).not.toBeCloseTo(-40, 0);
  });
});
