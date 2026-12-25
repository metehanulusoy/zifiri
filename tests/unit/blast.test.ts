import { describe, expect, it } from 'vitest';
import { STRUCTURES } from '../../src/data/structures.ts';
import { SPECIAL } from '../../src/data/zombies.ts';
import { HitKind } from '../../src/sim/bus.ts';
import { edgeKind } from '../../src/sim/gridmap.ts';
import { blast } from '../../src/sim/hurt.ts';
import type { Sim } from '../../src/sim/sim.ts';
import { Edge, MAP, TILE } from '../../src/world/grid.ts';
import { HOUSE, place, testSim } from '../helpers.ts';

const SOUTH = HOUSE.y + HOUSE.l;
const DOOR = SOUTH * MAP + HOUSE.x + 3;
const PANE = SOUTH * MAP + HOUSE.x + 5;

/** What a boomer does when it bursts in front of the south wall, `off` pixels away from it. */
function burst(sim: Sim, off: number): void {
  const x = (HOUSE.x + 4.5) * TILE;
  blast(sim, x, SOUTH * TILE + off, SPECIAL.boomRadius, 60, SPECIAL.boomZombie, 150, HitKind.Blast);
}

describe('a blast', () => {
  it('blows doors and panes in, but only as far as it reaches', () => {
    const sim = testSim({}, []);
    burst(sim, SPECIAL.boomRadius + 4);
    expect(edgeKind(sim.world, DOOR)).toBe(Edge.Door);
    expect(edgeKind(sim.world, PANE)).toBe(Edge.Window);
    burst(sim, 8);
    expect(edgeKind(sim.world, DOOR)).toBe(Edge.DoorBroken);
    expect(edgeKind(sim.world, PANE)).toBe(Edge.WindowBroken);
  });

  it('is caught by a barricade in front of the door', () => {
    const sim = testSim({}, []);
    const wall = place(sim, 'reinforced', HOUSE.x + 3, SOUTH);
    burst(sim, 8);
    expect(edgeKind(sim.world, DOOR)).toBe(Edge.Door);
    expect(edgeKind(sim.world, PANE)).toBe(Edge.WindowBroken);
    expect(wall.hp).toBeLessThan(STRUCTURES.reinforced.hp);
  });
});
