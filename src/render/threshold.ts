import type { Sim } from '../sim/sim.ts';
import { TILES } from '../sim/gridmap.ts';
import { MAP, TILE } from '../world/grid.ts';
import type { Camera } from './camera.ts';
import type { Surface } from './font.ts';
import { INK } from './hud/ink.ts';

/** How far a doorway reaches up over the ground, a window from there, and the mat in front of either. */
const LINTEL = 22;
const SILL = 9;
const MAT = 7;
/** This much of every side is drawn, from each of its corners. */
const CORNER = 0.34;
const WAYS: ReadonlySet<string> = new Set(['door', 'lock', 'climb', 'smash']);

type Point = readonly [x: number, y: number];

/**
 * The corners of the door or window in reach, and of the ground before it. Walls are cut low or turned away from the
 * camera, an awning, a label or the player himself hides the gap, and a thumb would push against the wall beside it.
 */
export function threshold(sim: Sim, cam: Camera, out: Surface): void {
  const { focus: f, x, y } = sim.s.player;
  if (!f || !WAYS.has(f.kind)) return;
  const north = f.id < TILES;
  const tile = f.id % TILES;
  const x0 = (tile % MAP) * TILE;
  const y0 = Math.floor(tile / MAP) * TILE;
  const [x1, y1] = north ? [x0 + TILE, y0] : [x0, y0 + TILE];
  const side = (north ? y < y0 : x < x0) ? -MAT : MAT;
  const [mx, my] = north ? [0, side] : [side, 0];
  const at = (px: number, py: number, z: number): Point => [
    Math.round(cam.sx(px, py)),
    Math.round(cam.sy(px, py, z)),
  ];
  const low = f.label === 'act.climbWindow' || f.kind === 'smash' ? SILL : 0;
  const frame = [at(x0, y0, low), at(x0, y0, LINTEL), at(x1, y1, LINTEL), at(x1, y1, low)];
  const mat = [at(x0, y0, 0), at(x0 + mx, y0 + my, 0), at(x1 + mx, y1 + my, 0), at(x1, y1, 0)];
  for (const [d, color] of [
    [1, INK.dark],
    [0, INK.text],
  ])
    for (const q of [frame, mat]) for (let k = 0; k < 4; k++) corners(out, q[k], q[(k + 1) % 4], d, color);
}

/** Both ends of a line, one pixel wide and `d` pixels further down and to the right. */
function corners(out: Surface, [x0, y0]: Point, [x1, y1]: Point, d: number, color: number): void {
  const n = Math.max(1, Math.abs(x1 - x0), Math.abs(y1 - y0));
  for (let i = 0; i <= n; i++) {
    if (i > n * CORNER && i < n * (1 - CORNER)) continue;
    const x = Math.round(x0 + ((x1 - x0) * i) / n) + d;
    const y = Math.round(y0 + ((y1 - y0) * i) / n) + d;
    if (x >= 0 && y >= 0 && x < out.w && y < out.h) out.px[y * out.w + x] = color;
  }
}
