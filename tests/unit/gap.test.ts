import { describe, expect, it } from 'vitest';
import { contact, settle } from '../../src/sim/collide.ts';
import { Who } from '../../src/sim/gridmap.ts';
import { player } from '../../src/sim/player.ts';
import { Edge, MAP, SUB, SUBS, TILE, type World } from '../../src/world/grid.ts';
import { run, testSim } from '../helpers.ts';
import { plain, WALL_Y } from './vehicle-kit.ts';

const X = 2000;

/** A row of furniture, eight cells long, whose south side lies `cells` cells north of the wall. */
function row(w: World, cells: number): void {
  for (let i = 0; i < 8; i++) w.solid[(WALL_Y / SUB - cells - 1) * SUBS + X / SUB + i] = 1;
}

/** Walks for some seconds and tells how far from the west end of the row that led. */
function walk(w: World, x: number, y: number, mx: number, seconds = 3): number {
  const sim = testSim({}, [player], w);
  const { player: p } = sim.s;
  Object.assign(p, { x, y, px: x, py: y });
  run(sim, seconds * 60, { mx }, [player]);
  return p.x - X;
}

describe('a gap that is too narrow for a body', () => {
  it('lets somebody who was thrown into it walk out again, between furniture and a wall', () => {
    const w = plain(undefined, Edge.Wall);
    row(w, 1);
    for (const x of [6, 20, 35, 50, 60]) {
      expect(walk(w, X + x, WALL_Y - 5, -1)).toBeLessThan(-8);
      expect(walk(w, X + x, WALL_Y - 5, 1)).toBeGreaterThan(64 + 8);
    }
  });

  it('lets him out between two rows of furniture and along a wall that runs from north to south', () => {
    const w = plain();
    row(w, 1);
    row(w, 3);
    expect(walk(w, X + 30, WALL_Y - 20, -1)).toBeLessThan(-8);
    const v = plain();
    for (let y = 90; y < 110; y++) v.edgeW[y * MAP + X / TILE] = Edge.Wall;
    for (let j = 0; j < 8; j++) v.solid[(WALL_Y / SUB + j) * SUBS + X / SUB + 1] = 1;
    const sim = testSim({}, [player], v);
    const { player: p } = sim.s;
    Object.assign(p, { x: X + 5, y: WALL_Y + 30, px: X + 5, py: WALL_Y + 30 });
    run(sim, 180, { my: -1 }, [player]);
    expect(p.y).toBeLessThan(WALL_Y - 8);
  });

  it('lets nobody walk in, for the corners at its ends are real ones', () => {
    const w = plain(undefined, Edge.Wall);
    row(w, 1);
    expect(walk(w, X - 20, WALL_Y - 8, 1)).toBeLessThan(-4);
  });
});

describe('the corner of a wall', () => {
  it('pushes a body away where the wall ends, and not where the next piece begins', () => {
    const w = plain();
    for (const x of [100, 101]) w.edgeN[100 * MAP + x] = Edge.Wall;
    const sim = testSim({}, [player], w);
    const end = 102 * TILE;
    settle(sim, end + 2, WALL_Y - 5, 4, Who.Friend);
    expect(contact.x).toBeGreaterThan(end + 2.5);
    // Two pixels from the seam and deeper in the wall than a face would leave it.
    settle(sim, 101 * TILE + 2, WALL_Y - 5, 4, Who.Friend);
    expect([contact.x, contact.y]).toEqual([101 * TILE + 2, WALL_Y - 7]);
  });
});
