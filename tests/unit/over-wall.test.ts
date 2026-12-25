import { describe, expect, it } from 'vitest';
import type { WeaponId } from '../../src/data/weapons.ts';
import { Btn, idleInput } from '../../src/sim/input.ts';
import { strikes } from '../../src/sim/reach.ts';
import type { Sim } from '../../src/sim/sim.ts';
import { spawnZombie } from '../../src/sim/spawn.ts';
import { Edge, MAP, TILE } from '../../src/world/grid.ts';
import { HOUSE, place, run, testSim, testWorld } from '../helpers.ts';

/** Middle of a hole in the south wall of the test house. */
const X = 105.5 * TILE;
const LINE = 106 * TILE;

function house(kind: number = Edge.DoorBroken): Sim {
  const w = testWorld();
  w.edgeN[106 * MAP + 105] = kind;
  return testSim({}, undefined, w);
}

/** Does one blow from here reach a walker who stands there? */
function hits(sim: Sim, from: [number, number], to: [number, number], id: WeaponId = 'crowbar'): boolean {
  const { player: p, zombies: z } = sim.s;
  p.slots.fill(null);
  p.slots[0] = { id, n: 1, hp: 1 } as never;
  p.hot = 0;
  Object.assign(p, { cool: 0, swing: 1, stamina: 100, hp: 100 });
  [p.x, p.y] = [p.px, p.py] = from;
  const i = spawnZombie(sim, ...to, 'walker');
  z.hp[i] = 500;
  const f = { ...idleInput(), ax: to[0] - from[0], ay: to[1] - from[1] };
  p.angle = Math.atan2(f.ay, f.ax);
  for (let k = 0; k < 20; k++) {
    [p.x, p.y] = from;
    [z.x[i], z.y[i]] = to;
    run(sim, 1, { ...f, buttons: k < 2 ? Btn.Fire : 0 });
  }
  const hurt = z.hp[i] < 500;
  z.alive[i] = 0;
  return hurt;
}

describe('a blow over a wall of one’s own', () => {
  it('reaches whoever beats at it from a whole tile behind', () => {
    const sim = house();
    place(sim, 'barricade', 105, 106);
    for (const near of [8, 12, 16, 20, 22])
      for (const far of [7.5, 10.4])
        for (const side of [-5, 0, 5])
          expect(hits(sim, [X, LINE - near], [X + side, LINE + far]), `${near} ${far} ${side}`).toBe(true);
  });

  it('goes no further where nothing of his own stands between, and through no wall of the house', () => {
    const sim = house();
    expect(hits(sim, [X, LINE - 20], [X, LINE + 10.4])).toBe(false);
    place(sim, 'barricade', 105, 106);
    expect(hits(sim, [104.5 * TILE, LINE - 8], [104.5 * TILE, LINE + 8])).toBe(false);
    const shut = house(Edge.Door);
    place(shut, 'barricade', 105, 106);
    expect(hits(shut, [X, LINE - 8], [X, LINE + 8])).toBe(false);
  });

  it('gets round a corner from both ends or from neither', () => {
    const sim = house();
    place(sim, 'barricade', 105, 106);
    const near = (k: number, by: number): number => ((k * by) % 1000) / 1000;
    for (let k = 1; k < 4000; k++) {
      const x = (HOUSE.x + 1 + near(k, 617) * 7) * TILE;
      const y = LINE + (near(k, 389) - 0.5) * 48;
      const a = near(k, 733) * Math.PI * 2;
      const [u, v] = [x + Math.cos(a) * 26, y + Math.sin(a) * 26];
      expect(strikes(sim, x, y, u, v), `${x} ${y} ${a}`).toBe(strikes(sim, u, v, x, y));
    }
  });
});
