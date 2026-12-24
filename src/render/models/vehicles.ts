import { hash2f } from '../../core/rng.ts';
import type { Color } from '../../data/palette.ts';
import { Vox } from '../vox.ts';

export interface CarParts {
  body: Color;
  lights?: boolean;
  wreck?: boolean;
}

function wheels(v: Vox, xs: number[], y0: number, y1: number, r = 3): void {
  const tyre = v.color('ink');
  const hub = v.color('steel');
  for (const x of xs)
    for (const y of [y0, y1]) {
      for (let i = -r; i <= r; i++)
        for (let k = 0; k <= r * 2 - 1; k++)
          if (i * i + (k - r + 0.5) ** 2 <= r * r + 0.5) v.box(x + i, y, k, 1, 2, 1, tyre);
      v.box(x, y === y0 ? y : y + 1, r - 1, 1, 1, 2, hub);
    }
}

/** Everyday saloon, 31 x 15 x 12 voxels, facing +x. */
export function car(p: CarParts): Vox {
  const v = new Vox(33, 17, 14);
  const c = v.slot('body', p.body);
  const glass = v.color('glassd');
  wheels(v, [7, 24], 1, 14);
  v.pill(1, 1, 3, 31, 15, 4, c);
  v.box(2, 2, 7, 29, 13, 1, c);
  // Cabin with windows all round.
  v.pill(8, 2, 8, 15, 13, 4, glass);
  v.pill(9, 3, 11, 13, 11, 2, c);
  for (const x of [8, 15, 22]) {
    v.box(x, 2, 8, 1, 1, 3, c);
    v.box(x, 14, 8, 1, 1, 3, c);
  }
  v.box(1, 1, 3, 31, 1, 1, v.color('soot'));
  v.box(1, 15, 3, 31, 1, 1, v.color('soot'));
  bumperLights(v, 31, 2, 12, 5, p.lights ?? false);
  tail(v, 1, 2, 12, 5);
  if (p.wreck) ruin(v, c);
  return v;
}

function bumperLights(v: Vox, x: number, y0: number, y1: number, z: number, on: boolean): void {
  const c = on ? v.color('lamp', true) : v.color('bone');
  v.box(x, y0, z, 1, 3, 1, c);
  v.box(x, y1, z, 1, 3, 1, c);
}

function tail(v: Vox, x: number, y0: number, y1: number, z: number): void {
  const c = v.color('red');
  v.box(x, y0, z, 1, 3, 1, c);
  v.box(x, y1, z, 1, 3, 1, c);
}

function ruin(v: Vox, body: number): void {
  const rust = v.color('bark');
  v.paint((c, x, y, z) => (c === body && hash2f((x >> 2) * 7 + (z >> 1), y >> 2, 4) < 0.16 ? rust : c));
}

/** Village minibus: the one that used to leave from the square. */
export function minibus(p: CarParts): Vox {
  const v = new Vox(41, 19, 21);
  const c = v.slot('body', p.body);
  const glass = v.color('glassd');
  wheels(v, [9, 31], 1, 16);
  v.pill(1, 1, 3, 39, 17, 15, c);
  v.pill(2, 2, 18, 37, 15, 1, c);
  v.box(1, 1, 11, 37, 17, 4, glass);
  v.box(38, 3, 10, 2, 13, 5, glass);
  for (const x of [1, 8, 15, 22, 29, 36]) {
    v.box(x, 1, 11, 2, 1, 4, c);
    v.box(x, 17, 11, 2, 1, 4, c);
  }
  v.box(1, 1, 7, 39, 1, 1, v.color('signblue'));
  v.box(1, 17, 7, 39, 1, 1, v.color('signblue'));
  bumperLights(v, 39, 2, 14, 5, p.lights ?? false);
  tail(v, 1, 2, 14, 6);
  if (p.wreck) ruin(v, c);
  return v;
}

export interface TruckParts extends CarParts {
  bumper?: boolean;
  spot?: boolean;
  bigBed?: boolean;
  load?: number;
}

/** The pick-up from the fire station garage. Upgrades are separate parts so they can be seen. */
export function truck(p: TruckParts): Vox {
  const v = new Vox(45, 19, 24);
  const c = v.slot('body', p.body);
  const glass = v.color('glassd');
  wheels(v, [10, 32], 1, 16);
  v.pill(2, 1, 3, 37, 17, 5, c);
  // Bed at the back, cab in the middle, bonnet in front.
  v.box(4, 3, 7, 15, 13, 4, v.color('umber'));
  v.box(4, 3, 8, 15, 13, 3, 0);
  v.box(2, 1, 8, 19, 2, 2, c);
  v.box(2, 16, 8, 19, 2, 2, c);
  v.box(2, 1, 8, 2, 17, 2, c);
  if (p.bigBed) {
    v.box(2, 1, 10, 19, 1, 4, v.color('wood'));
    v.box(2, 17, 10, 19, 1, 4, v.color('wood'));
    v.box(2, 1, 10, 1, 17, 4, v.color('wood'));
  }
  v.pill(20, 1, 8, 12, 17, 6, glass);
  v.pill(20, 1, 13, 11, 17, 3, c);
  v.box(20, 1, 8, 2, 17, 6, c);
  v.box(26, 1, 8, 1, 17, 5, c);
  v.box(30, 1, 8, 2, 2, 5, c);
  v.box(30, 16, 8, 2, 2, 5, c);
  v.pill(31, 1, 7, 8, 17, 2, c);
  v.box(23, 6, 16, 5, 7, 1, v.color('bone'));
  bumperLights(v, 38, 2, 14, 6, p.lights ?? false);
  v.box(38, 6, 5, 1, 7, 2, v.color('soot'));
  tail(v, 2, 2, 14, 6);
  if (p.bumper) {
    v.box(39, 0, 2, 2, 19, 6, v.color('steel'));
    for (let y = 1; y < 19; y += 4) v.box(41, y, 4, 3, 1, 1, v.color('ash'));
  }
  if (p.spot) {
    v.box(28, 6, 16, 3, 7, 3, v.color('iron'));
    v.box(31, 7, 17, 1, 5, 1, v.color('lamp', p.lights ?? false));
  }
  const load = p.load ?? 0;
  if (load > 0) v.box(5, 4, 8, 6, 6, 5, v.color('oak'));
  if (load > 1) v.box(12, 8, 8, 5, 6, 4, v.color('wood'));
  if (load > 2) v.box(6, 10, 8, 5, 5, 6, v.color('oak'));
  if (p.wreck) ruin(v, c);
  return v;
}

export function bicycle(rider: Vox | null): Vox {
  const v = new Vox(30, 21, 34);
  const y = 10;
  const tyre = v.color('ink');
  for (const cx of [7, 22])
    for (let a = 0; a < 40; a++)
      v.put(cx + Math.round(Math.cos(a * 0.157) * 5), y, 5 + Math.round(Math.sin(a * 0.157) * 5), tyre);
  const f = v.color('red');
  v.line(7, y, 5, 13, y, 11, f)
    .line(13, y, 11, 20, y, 11, f)
    .line(13, y, 5, 20, y, 11, f)
    .line(22, y, 5, 20, y, 13, f)
    .line(7, y, 5, 13, y, 5, f);
  v.box(11, y - 1, 12, 4, 3, 1, v.color('umber'));
  v.box(20, y - 3, 14, 1, 7, 1, v.color('steel'));
  if (rider) v.stamp(rider, 13 - 24, y - 15, 7);
  return v;
}

/** Fire engine that never left the yard; it is scenery only. */
export function fireEngine(): Vox {
  const v = new Vox(59, 23, 28);
  const c = v.color('red');
  wheels(v, [11, 25, 47], 1, 20, 4);
  v.pill(1, 1, 4, 57, 21, 14, c);
  v.box(1, 1, 9, 57, 21, 1, v.color('bone'));
  v.box(43, 1, 12, 14, 21, 5, v.color('glassd'));
  v.pill(43, 1, 17, 14, 21, 4, c);
  for (let x = 4; x < 40; x += 9) {
    v.box(x, 0, 6, 7, 1, 8, v.color('ash'));
    v.box(x, 22, 6, 7, 1, 8, v.color('ash'));
  }
  v.box(3, 7, 18, 40, 2, 2, v.color('ash')).box(3, 14, 18, 40, 2, 2, v.color('ash'));
  for (let x = 4; x < 42; x += 4) v.box(x, 7, 19, 1, 9, 1, v.color('ash'));
  v.box(48, 5, 21, 4, 4, 2, v.color('blue')).box(48, 14, 21, 4, 4, 2, v.color('blue'));
  bumperLights(v, 57, 3, 17, 7, false);
  return v;
}

export function boat(): Vox {
  const v = new Vox(33, 15, 9);
  const c = v.color('wood');
  for (let x = 0; x < 33; x++) {
    const w = x < 24 ? 6 : 6 - Math.floor(((x - 24) * 6) / 9);
    for (let z = 1; z < 6; z++) v.box(x, 7 - w, z, 1, w * 2 + 1, 1, c);
    if (x > 1 && w > 1) v.box(x, 7 - w + 1, 3, 1, w * 2 - 1, 4, 0);
  }
  v.box(8, 2, 5, 3, 11, 1, v.color('oak')).box(18, 2, 5, 3, 11, 1, v.color('oak'));
  return v.speckle(c, v.color('bark'), 0.15, 3);
}
