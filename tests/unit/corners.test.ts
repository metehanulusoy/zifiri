import { describe, expect, it } from 'vitest';
import { PLAYER } from '../../src/data/player.ts';
import { dcos, dsin } from '../../src/core/dmath.ts';
import { isFree } from '../../src/sim/collide.ts';
import { edgeCentre, edgeBetween, edgeKind, edgeStops, setEdgeKind, TILES, Who } from '../../src/sim/gridmap.ts';
import { player } from '../../src/sim/player.ts';
import { openLine } from '../../src/sim/reach.ts';
import type { Sim } from '../../src/sim/sim.ts';
import { Edge, MAP, SUB, SUBS, TILE } from '../../src/world/grid.ts';
import { generateTown } from '../../src/world/town.ts';
import { place, run, testSim } from '../helpers.ts';
import { plain, WALL_Y } from './vehicle-kit.ts';

const R = PLAYER.radius;
const RAD = Math.PI / 180;
const DOORS: ReadonlySet<number> = new Set([Edge.Door, Edge.DoorOpen, Edge.DoorLocked]);

function put(sim: Sim, x: number, y: number): void {
  Object.assign(sim.s.player, { x, y, px: x, py: y, vx: 0, vy: 0, mode: 'free', stamina: 100 });
}

/** Holds one direction for at most 1.5 seconds: does that lead beyond the point, and close by it? */
function past(sim: Sim, x: number, y: number, mx: number, my: number, ux: number, uy: number, far = 5): boolean {
  const { player: p } = sim.s;
  for (let t = 0; t < 90; t++) {
    run(sim, 1, { mx, my }, [player]);
    if ((p.x - x) * ux + (p.y - y) * uy > far) return Math.abs((p.x - x) * uy - (p.y - y) * ux) < 12;
  }
  return false;
}

/** Walks that would cross a door of the town between its posts, from both sides and many angles. */
function throughDoors(kind: number, every: number): { walks: number; through: number } {
  const w = generateTown(1234);
  const sim = testSim({}, [player], w);
  const doors = Array.from({ length: TILES * 2 }, (_, k) => k).filter(k => DOORS.has(edgeKind(w, k)));
  for (const k of doors) setEdgeKind(sim, k, Edge.DoorOpen);
  const walks: Parameters<typeof past>[] = [];
  for (const key of doors.filter((_, i) => i % every === 0)) {
    const [ex, ey] = edgeCentre(key);
    const nx = key < TILES ? 0 : 1;
    const ny = 1 - nx;
    for (const side of [-1, 1])
      for (const a of [-45, -30, -15, 0, 15, 30, 45])
        for (const off of [-7, -4, 0, 4, 7]) {
          const mx = nx * dcos(a * RAD) * side + ny * dsin(a * RAD);
          const my = ny * dcos(a * RAD) * side + nx * dsin(a * RAD);
          const x = ex + ny * off - mx * 26;
          const y = ey + nx * off - my * 26;
          if (!isFree(sim, x, y, R, Who.Friend)) continue;
          if (!isFree(sim, ex + nx * side * 10, ey + ny * side * 10, R, Who.Friend)) continue;
          if (!openLine(sim, x, y, ex + ny * off, ey + nx * off, Who.Friend, 0.5)) continue;
          walks.push([sim, x, y, mx, my, nx * side, ny * side]);
        }
  }
  for (const k of doors) setEdgeKind(sim, k, kind);
  let through = 0;
  for (const [, x, y, mx, my, ux, uy] of walks) {
    put(sim, x, y);
    if (past(sim, x + mx * 26, y + my * 26, mx, my, ux, uy)) through++;
  }
  return { walks: walks.length, through };
}

describe('a player who walks against an edge', () => {
  it('gets through the doors of the town at the first try', () => {
    const { walks, through } = throughDoors(Edge.DoorOpen, 3);
    expect(walks).toBeGreaterThan(4000);
    expect(through / walks).toBeGreaterThan(0.99);
  });

  it('never gets through a closed one', () => {
    expect(throughDoors(Edge.Door, 15).through).toBe(0);
  });

  it('is led round a post wherever he runs against it', () => {
    const w = plain();
    w.solid[(WALL_Y / SUB) * SUBS + 250] = 1;
    const sim = testSim({}, [player], w);
    const [x, y] = [250 * SUB + SUB / 2, WALL_Y + SUB / 2];
    for (const a of [0, 1, 19, 35, 44])
      for (const quarter of [0, 90, 180, 270])
        for (const off of [-8, -5, -2, 0, 1, 3, 6]) {
          const mx = dcos((quarter + a) * RAD);
          const my = dsin((quarter + a) * RAD);
          put(sim, x - mx * 24 - my * off, y - my * 24 + mx * off);
          expect(past(sim, x, y, mx, my, mx, my, 9), `${quarter + a} degrees, ${off} beside`).toBe(true);
        }
  });

  it('opens his planked door across its whole width', () => {
    const w = plain();
    const sim = testSim({}, [player], w);
    for (const x of [99, 101]) place(sim, 'barricade', x, 100);
    place(sim, 'gate', 100, 100);
    const x = 100.5 * TILE;
    for (const off of [-8, -6, 0, 6, 8])
      for (const a of [-35, -19, 1, 19, 35]) {
        const mx = dsin(a * RAD);
        const my = dcos(a * RAD);
        put(sim, x + off - mx * 20, WALL_Y - my * 20);
        expect(past(sim, x, WALL_Y, mx, my, 0, 1), `${off} beside the middle, ${a} degrees`).toBe(true);
      }
  });

  it('stays where he is when the opening is not at hand', () => {
    const w = plain(undefined, Edge.Wall);
    w.edgeN[100 * MAP + 100] = Edge.DoorOpen;
    const sim = testSim({}, [player], w);
    put(sim, 102 * TILE + 5, WALL_Y - 10);
    run(sim, 120, { my: 1 }, [player]);
    expect(sim.s.player.x).toBeCloseTo(102 * TILE + 5, 1);
  });

  it('is drawn into an open door by the wall right beside it, but not into a hole that is no door', () => {
    const through = (kind: number, off: number, a = 0): boolean => {
      const w = plain(undefined, Edge.Wall);
      w.edgeN[100 * MAP + 100] = kind;
      const sim = testSim({}, [player], w);
      put(sim, 100.5 * TILE + off, WALL_Y - 9);
      run(sim, 60, { mx: dsin(a * RAD), my: dcos(a * RAD) }, [player]);
      return sim.s.player.y > WALL_Y + 8;
    };
    for (const off of [-16, -12, -8, 0, 8, 12, 16]) {
      expect(through(Edge.DoorOpen, off), `${off}`).toBe(true);
      expect(through(Edge.Door, off), `shut, ${off}`).toBe(false);
      // Whoever pushes away from it slides along the wall and is not held back.
      expect(through(Edge.DoorOpen, off, off < 0 ? -40 : 40), `${off}, away`).toBe(Math.abs(off) < 5);
    }
    expect(through(Edge.None, 16)).toBe(false);
  });

  it('finds no way where two things meet at their corners, nor through a gap thinner than himself', () => {
    const w = plain();
    const at = (WALL_Y / SUB) * SUBS + 250;
    // A closed row with one slanted step in it.
    for (let i = 1; i < 12; i++) w.solid[at - i] = w.solid[at + SUBS + i - 1] = 1;
    const sim = testSim({}, [player], w);
    for (const dir of [-1, 1])
      for (let x = 250 * SUB - 20; x <= 250 * SUB + 20; x += 2)
        for (const mx of [-0.7, -0.3, 0, 0.3, 0.7]) {
          put(sim, x, WALL_Y + SUB - dir * 26);
          run(sim, 90, { mx, my: dir }, [player]);
          const { x: px, y: py } = sim.s.player;
          if (Math.abs(px - 250 * SUB) < 80) expect((py - WALL_Y - SUB) * dir).toBeLessThan(5);
        }
  });

  it('walks round furniture without trembling and never crosses a wall', () => {
    const w = generateTown(1234);
    const sim = testSim({}, [player], w);
    const { player: p } = sim.s;
    let steps = 0;
    // All over the rooms of the fire station and of the houses around it.
    for (let ty = 118; ty < 140; ty += 1)
      for (let tx = 124; tx < 160; tx += 1) {
        const [x, y] = [(tx + 0.4) * TILE, (ty + 0.6) * TILE];
        if (sim.grid.near[ty * MAP + tx] === 0 || !isFree(sim, x, y, R, Who.Friend)) continue;
        const a = ((tx * 37 + ty * 53) % 360) * RAD;
        put(sim, x, y);
        let back = 0;
        let last = [0, 0];
        for (let t = 0; t < 90; t++) {
          const from = [p.x, p.y];
          run(sim, 1, { mx: dcos(a), my: dsin(a) }, [player]);
          const made = [p.x - from[0], p.y - from[1]];
          if (made[0] * last[0] + made[1] * last[1] < -0.05) back++;
          last = made;
          const [i, j, i0, j0] = [p.x, p.y, ...from].map(v => Math.floor(v / TILE));
          if (i !== i0 && j === j0)
            expect(edgeStops(sim, edgeBetween(j * MAP + i0, j * MAP + i), Who.Friend)).toBe(false);
          if (j !== j0 && i === i0)
            expect(edgeStops(sim, edgeBetween(j0 * MAP + i, j * MAP + i), Who.Friend)).toBe(false);
          steps++;
        }
        expect(back, `${tx},${ty}`).toBeLessThan(8);
      }
    expect(steps).toBeGreaterThan(20000);
  });
});
