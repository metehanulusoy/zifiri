import { describe, expect, it } from 'vitest';
import { FlowField, FAR } from '../../src/sim/flow.ts';
import { MAP } from '../../src/world/grid.ts';
import { place, testSim } from '../helpers.ts';
import type { Sim } from '../../src/sim/sim.ts';

const src = (sim: Sim) => ({ world: sim.world, grid: sim.grid, structures: sim.s.structures });
const at = (x: number, y: number): number => y * MAP + x;

function field(sim: Sim, x: number, y: number): FlowField {
  const f = new FlowField(96, 96);
  f.start(src(sim), 56, 56, [at(x, y)]);
  while (!f.run(500));
  return f;
}

/** Follows the field and returns the visited tiles. */
function walk(sim: Sim, f: FlowField, x: number, y: number): number[] {
  const path = [];
  let t = at(x, y);
  for (let i = 0; i < 300 && t >= 0; i++) {
    path.push(t);
    t = f.next(src(sim), t % MAP, Math.floor(t / MAP));
  }
  return path;
}

describe('flow field', () => {
  it('leads around walls to the open door', () => {
    const sim = testSim({}, []);
    const f = field(sim, 103, 103);
    const path = walk(sim, f, 103, 90);
    expect(path.at(-1)).toBe(at(103, 103));
    // The open door is the third tile of the north wall.
    expect(path).toContain(at(102, 99));
    expect(path).toContain(at(102, 100));
  });

  it('counts distance in tens per tile', () => {
    const sim = testSim({}, []);
    const f = field(sim, 80, 80);
    expect(f.at(80, 80)).toBe(0);
    expect(f.at(84, 80)).toBe(40);
    expect(f.at(83, 83)).toBe(42);
    expect(f.at(200, 200)).toBe(FAR);
  });

  it('chooses the weaker of two walls', () => {
    const sim = testSim({}, []);
    // Close the open door with a strong wall and leave a weak one in front of the southern door.
    place(sim, 'steelWall', 102, 100, 0);
    place(sim, 'steelWall', 105, 106, 0);
    place(sim, 'barricade', 103, 106, 0);
    const strong = walk(sim, field(sim, 103, 103), 103, 95);
    expect(strong).toContain(at(103, 106));
    expect(strong).not.toContain(at(102, 99));
  });

  it('gives the same field in one go and in slices', () => {
    const sim = testSim({}, []);
    const a = field(sim, 103, 103);
    const b = new FlowField(96, 96);
    b.start(src(sim), 56, 56, [at(103, 103)]);
    while (!b.run(7));
    for (let i = 0; i < 2000; i++) {
      const x = 56 + (i % 96);
      const y = 56 + ((i * 7) % 96);
      expect(b.at(x, y)).toBe(a.at(x, y));
    }
  });
});
