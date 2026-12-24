import { expect, it } from 'vitest';
import { PACE } from '../../src/data/who.ts';
import { isFree } from '../../src/sim/collide.ts';
import { Who } from '../../src/sim/gridmap.ts';
import { hearthOf, mindOf } from '../../src/sim/people/mind.ts';
import { isLost, putAt, walkTo } from '../../src/sim/people/walk.ts';
import { plan } from '../../src/sim/people/way.ts';
import type { Sim } from '../../src/sim/sim.ts';
import { Edge, MAP, SUBS, TILE, type World } from '../../src/world/grid.ts';
import { meadow, resident, start } from './people-kit.ts';

/** Corner of a piece of meadow full of rubbish, and its size, in tiles. */
const AT = 40;
const SIZE = 14;
const SPEED = 50;

let seed = 12345;
const random = (n = 1): number => ((seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff) / 0x7fffffff) * n;
const dice = (n: number): number => Math.floor(random(n));

/** Boxes, hedges and walls, thrown about without any order. Between them are gaps just too narrow for a person. */
function clutter(w: World): void {
  for (let k = 0; k < 34; k++) {
    const i = 2 * AT + dice(SIZE * 2);
    const j = 2 * AT + dice(SIZE * 2);
    const a = 1 + dice(3);
    const b = 1 + dice(3);
    for (let v = 0; v < b; v++) w.solid.fill(1, (j + v) * SUBS + i, (j + v) * SUBS + i + a);
  }
  for (let k = 0; k < 45; k++) {
    const i = AT + dice(SIZE);
    const j = AT + dice(SIZE);
    const kind = random() < 0.5 ? Edge.Hedge : Edge.Wall;
    const north = random() < 0.5;
    for (let u = dice(3); u >= 0; u--)
      if (north) w.edgeN[j * MAP + i + u] = kind;
      else w.edgeW[(j + u) * MAP + i] = kind;
  }
}

function anywhere(sim: Sim): { x: number; y: number } {
  for (;;) {
    const x = (AT + random(SIZE)) * TILE;
    const y = (AT + random(SIZE)) * TILE;
    if (isFree(sim, x, y, PACE.radius, Who.Friend)) return { x, y };
  }
}

/** Length of a way: x, y and the kind of step, three numbers each. */
function lengthOf(way: readonly number[], x: number, y: number): number {
  let sum = 0;
  for (let k = 0; k < way.length; k += 3) {
    sum += Math.hypot(way[k] - x, way[k + 1] - y);
    x = way[k];
    y = way[k + 1];
  }
  return sum;
}

it('people arrive wherever a way leads, without swinging to and fro in front of a corner', () => {
  let walks = 0;
  let detours = 0;
  let pushed = 0;
  for (let c = 0; c < 80; c++) {
    const world = meadow();
    clutter(world);
    const sim = start(world);
    const p = resident(sim, 6, 'rest');
    const h = hearthOf(sim);
    const m = mindOf(h, p);
    for (let g = 0; g < 6; g++) {
      const from = anywhere(sim);
      const to = anywhere(sim);
      const way: number[] = [];
      if (!plan(sim, from.x, from.y, to.x, to.y, false, way)) continue;
      const far = lengthOf(way, from.x, from.y);
      walks++;
      if (far > 1.2 * Math.hypot(from.x - to.x, from.y - to.y)) detours++;
      putAt(p, m, from.x, from.y);
      let ticks = 0;
      const limit = 60 + (far / SPEED) * 60 * 1.6;
      while (ticks < limit && !walkTo(sim, h, p, m, to.x, to.y, SPEED, 4)) {
        ticks++;
        sim.s.tick++;
        pushed = Math.max(pushed, m.stuck);
      }
      expect(ticks, `walk ${c}.${g}`).toBeLessThan(limit);
    }
  }
  expect(walks).toBeGreaterThan(400);
  expect(detours).toBeGreaterThan(100);
  // Nobody leans against a corner for long before he goes round it.
  expect(pushed).toBeLessThan(20);
});

it('somebody who cannot get anywhere notices it', () => {
  const world = meadow();
  // A tower without a door around the goal.
  for (let i = 60; i < 63; i++) {
    world.edgeN[60 * MAP + i] = world.edgeN[63 * MAP + i] = Edge.Wall;
    world.edgeW[i * MAP + 60] = world.edgeW[i * MAP + 63] = Edge.Wall;
  }
  const sim = start(world);
  const p = resident(sim, 6, 'rest');
  const h = hearthOf(sim);
  const m = mindOf(h, p);
  const goal = 61.5 * TILE;
  for (const x of [58.5 * TILE, 40 * TILE]) {
    putAt(p, m, x, goal);
    let ticks = 0;
    while (!isLost(m) && ticks < 60 * 40) {
      walkTo(sim, h, p, m, goal, goal, SPEED);
      ticks++;
      sim.s.tick++;
    }
    expect(ticks).toBeLessThan(60 * 40);
    expect(p.x).toBeLessThan(60 * TILE);
    // He goes as near as he can, and there he waits: no running to and fro in front of the wall.
    let ran = 0;
    for (let k = 0; k < 60 * 30; k++) {
      const { x: x0, y: y0 } = p;
      walkTo(sim, h, p, m, goal, goal, SPEED);
      sim.s.tick++;
      if (k > 60 * 10) ran += Math.hypot(p.x - x0, p.y - y0);
    }
    expect(p.x).toBeGreaterThan(59 * TILE);
    expect(ran).toBeLessThan(8);
  }
});
