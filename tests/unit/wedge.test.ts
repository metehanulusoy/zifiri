import { describe, expect, it } from 'vitest';
import type { Sim } from '../../src/sim/sim.ts';
import type { Vehicle } from '../../src/sim/state.ts';
import { SHAPES, touch } from '../../src/sim/vehicle/body.ts';
import { contact } from '../../src/sim/collide.ts';
import { Edge, MAP, SUB, SUBS, TILE, type World } from '../../src/world/grid.ts';
import { place } from '../helpers.ts';
import { go, plain, ride, WALL_Y } from './vehicle-kit.ts';

const X = 2000;
const Y = 2000;

/** A lone post, like the trunk of a tree. */
const post = (w: World, x: number, y: number): void => {
  w.solid[Math.floor(y / SUB) * SUBS + Math.floor(x / SUB)] = 1;
};

/** Trunks all round the truck, too close together for it to get through and hardly further away than a hand. */
function thicket(): World {
  const w = plain();
  for (const dx of [-28, -12, 4, 20]) for (const dy of [-20, 20]) post(w, X + dx, Y + dy);
  for (const dx of [-28, 28]) for (const dy of [-4, 4]) post(w, X + dx, Y + dy);
  return w;
}

/** Pushes one way after the other, a second and a half each. */
function struggle(sim: Sim, seconds: number, ways = [0, Math.PI, Math.PI / 2, -Math.PI / 2]): void {
  for (let k = 0; k < seconds / 1.5; k++) {
    const a = ways[k % ways.length];
    go(sim, 90, { mx: Math.cos(a), my: Math.sin(a) });
  }
}

/** Does no part of the truck stand in anything? */
const stands = (sim: Sim, v: Vehicle): boolean =>
  SHAPES.truck.at.every(at => {
    const x = v.x + Math.cos(v.angle) * at;
    const y = v.y + Math.sin(v.angle) * at;
    touch(sim, x, y, SHAPES.truck.r);
    return Math.hypot(contact.x - x, contact.y - y) < 0.5;
  });

const away = (v: Vehicle): number => Math.hypot(v.x - X, v.y - Y);

describe('a truck that is held fast between trees', () => {
  it('comes free when the driver has pushed this way and that for a while, and goes on', () => {
    const { sim, v } = ride(thicket(), X, Y);
    struggle(sim, 3);
    expect(away(v)).toBeLessThan(6);
    struggle(sim, 6);
    expect(away(v)).toBeGreaterThan(12);
    expect(stands(sim, v)).toBe(true);
    expect([sim.s.player.x, sim.s.player.y, sim.s.player.mode]).toEqual([v.x, v.y, 'drive']);
    go(sim, 120, { mx: Math.sign(v.x - X) || 1 });
    expect(away(v)).toBeGreaterThan(80);
  });

  it('does not come free by leaning on something one way only', () => {
    const { sim, v } = ride(plain(undefined, Edge.Wall), X, WALL_Y + 24, -Math.PI / 2);
    go(sim, 60, { my: -1 });
    const { y } = v;
    go(sim, 900, { my: -1 });
    expect(Math.abs(v.y - y)).toBeLessThan(1);
  });

  it('stays where it is without its engine', () => {
    const { sim, v } = ride(thicket(), X, Y);
    v.engine = false;
    v.fuel = 0;
    struggle(sim, 12);
    expect(away(v)).toBeLessThan(6);
  });

  it('never comes free through a wall', () => {
    const w = plain();
    // A pen of three by two tiles, narrowed until the truck just fits.
    const tx = 124;
    const ty = 124;
    for (let k = 0; k < 3; k++) w.edgeN[ty * MAP + tx + k] = w.edgeN[(ty + 2) * MAP + tx + k] = Edge.Wall;
    for (let k = 0; k < 2; k++) w.edgeW[(ty + k) * MAP + tx] = w.edgeW[(ty + k) * MAP + tx + 3] = Edge.Wall;
    for (let x = tx * TILE; x < (tx + 3) * TILE; x += SUB) post(w, x, (ty + 2) * TILE - SUB);
    const { sim, v } = ride(w, (tx + 1.5) * TILE, ty * TILE + 13.5);
    struggle(sim, 30);
    expect([Math.floor(v.x / TILE) - tx, Math.floor(v.y / TILE) - ty]).toEqual([1, 0]);
  });
});

describe('a truck at a broken shop front', () => {
  /** A long wall with two broken panes and a shelf behind them. */
  const HOLE = 125;
  const front = (): World => {
    const w = plain(undefined, Edge.Wall);
    w.edgeN[100 * MAP + HOLE] = w.edgeN[100 * MAP + HOLE + 1] = Edge.ShopBroken;
    for (let x = 0; x < 32; x += SUB) for (const y of [-32, -24]) post(w, (HOLE + 1) * TILE + x, WALL_Y + y);
    return w;
  };
  const middle = (HOLE + 1) * TILE;

  it('gets out again by its own wheels, from wherever it was driven into the hole', () => {
    const { sim, v } = ride(front(), middle, WALL_Y + 60);
    const put = (x: number, y: number, angle: number): void => {
      Object.assign(v, { x, y, px: x, py: y, angle, vx: 0, vy: 0, speed: 0, engine: true, fuel: 10, hp: 400 });
    };
    const caught: string[] = [];
    for (let k = 0; k < 40; k++) {
      const x = middle + ((k % 8) - 3.5) * 24;
      const y = WALL_Y + 50 + Math.floor(k / 8) * 12;
      const angle = (((k * 7) % 16) * Math.PI) / 8;
      const to = Math.atan2(WALL_Y + 4 - y, middle - x) + ((k % 3) - 1) * 0.2;
      put(x, y, angle);
      go(sim, 210, { mx: Math.cos(to), my: Math.sin(to) });
      const at = { x: v.x, y: v.y, angle: v.angle };
      let best = 0;
      for (let j = 0; j < 16 && best < 16; j++) {
        // A look from afar, so that being caught begins anew: nobody is pushed out of the hole in so short a time.
        put(x, y, angle);
        go(sim, 1);
        put(at.x, at.y, at.angle);
        go(sim, 200, { mx: Math.cos((j * Math.PI) / 8), my: Math.sin((j * Math.PI) / 8) });
        best = Math.max(best, Math.hypot(v.x - at.x, v.y - at.y));
      }
      if (best < 16)
        caught.push(`${at.x.toFixed(1)},${at.y.toFixed(1)},${at.angle.toFixed(2)}: ${best.toFixed(1)}`);
    }
    expect(caught).toEqual([]);
  });

  it('does not drive over a wall that was built in the hole', () => {
    const w = plain(undefined, Edge.Wall);
    w.edgeN[100 * MAP + HOLE] = w.edgeN[100 * MAP + HOLE + 1] = Edge.WindowBroken;
    const drive = (built: boolean): number => {
      const { sim, v } = ride(w, middle, WALL_Y + 60, -Math.PI / 2);
      if (built) for (const x of [HOLE, HOLE + 1]) place(sim, 'steelWall', x, 100);
      go(sim, 150, { my: -1 });
      return v.y;
    };
    expect(drive(false)).toBeLessThan(WALL_Y - 60);
    expect(drive(true)).toBeGreaterThan(WALL_Y + SHAPES.truck.long);
  });
});
