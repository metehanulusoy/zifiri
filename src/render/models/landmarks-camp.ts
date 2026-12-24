import type { Color } from '../../data/palette.ts';
import { Vox } from '../vox.ts';

/** Long tent with upright walls, open towards +x. Shared by the first aid post and the soldiers. */
export function canvasTent(color: Color, variant: number): Vox {
  const v = new Vox(53, 37, 31);
  const c = v.color(color);
  for (let x = 2; x < 51; x++)
    for (let y = 4; y < 33; y++) {
      const ridge = 27 - Math.round(Math.abs(y - 18) * 0.85) - (x % 12 === 6 ? 0 : 1);
      const wall = y === 4 || y === 32;
      if (wall) v.box(x, y, 0, 1, 1, ridge, c);
      else v.box(x, y, ridge - 2, 1, 1, 2, c);
      if (x === 2) v.box(x, y, 0, 1, 1, ridge, c);
      if (x === 50 && (y < 12 || y > 24)) v.box(x, y, 0, 1, 1, ridge, c);
      if (x === 40) v.box(x, y, 0, 1, 1, ridge - 2, v.color('ink'));
    }
  for (const x of [5, 27, 48])
    v.line(x, 4, 14, x, 0, 0, v.color('sand')).line(x, 32, 14, x, 36, 0, v.color('sand'));
  v.box(50, 11, 0, 1, 1, 21, v.color('bark')).box(50, 25, 0, 1, 1, 21, v.color('bark'));
  return v.speckle(c, v.color(color === 'snow' ? 'bone' : 'olive'), 0.14, variant);
}

export const tent = (variant: number): Vox => canvasTent(variant % 2 ? 'olive' : 'moss', variant);

export function campTent(variant: number): Vox {
  const v = new Vox(37, 29, 21);
  const c = v.color((['orange', 'signgreen', 'blue'] as Color[])[variant % 3]);
  for (let x = 1; x < 35; x++)
    for (let y = 1; y < 28; y++) {
      const h = 18 - Math.round(Math.abs(y - 14) * 1.3) - (x > 28 ? (x - 28) >> 1 : 0);
      if (h > 0) v.box(x, y, 0, 1, 1, h, c);
    }
  v.box(26, 11, 0, 9, 7, 10, 0).box(26, 12, 0, 9, 5, 12, 0).box(25, 10, 0, 1, 9, 13, v.color('ink'));
  v.line(1, 14, 18, 0, 14, 0, v.color('bone'));
  for (let x = 1; x < 30; x += 9) v.box(x, 0, 0, 1, 1, 2, v.color('iron')).box(x, 28, 0, 1, 1, 2, v.color('iron'));
  return v.speckle(c, v.color('bark'), 0.05, variant);
}

/** Arm along y with its counterweight; the box stands at the northern end. */
export function barrierArm(variant: number): Vox {
  const v = new Vox(15, 59, 31);
  v.box(3, 2, 0, 9, 8, 15, v.color('mustard'))
    .box(3, 2, 15, 9, 8, 1, v.color('ink'))
    .box(5, 0, 11, 5, 2, 5, v.color('iron'));
  const red = v.color('red');
  const white = v.color('snow');
  const tilt = variant % 2 ? 0.3 : 0;
  for (let y = 6; y < 58; y++)
    v.box(6, y, Math.round(12 + (y - 6) * tilt), 3, 1, 2, Math.floor((y - 6) / 7) % 2 ? white : red);
  if (!tilt) v.box(7, 55, 0, 1, 2, 12, v.color('iron'));
  return v;
}

/** Concrete block that nobody pushes aside. */
export function roadBlock(variant: number): Vox {
  const v = new Vox(15, 33, 17);
  const c = v.color('ash');
  for (let z = 0; z < 15; z++) {
    const t = z < 4 ? 0 : z < 8 ? (z - 3) * 0.7 : 3 + (z - 8) * 0.1;
    const inset = 1 + Math.round(t);
    v.box(inset, 1, z, 15 - inset * 2, 31, 1, c);
  }
  if (variant % 2 === 0)
    for (let y = 2; y < 31; y++)
      for (let z = 9; z < 13; z++)
        if (((y + z) >> 2) % 2) for (const x of [3, 4, 10, 11]) if (v.get(x, y, z)) v.put(x, y, z, v.color('red'));
  return v.speckle(c, v.color('steel'), 0.16, variant).speckle(c, v.color('bone'), 0.08, variant + 1);
}

export function razorWire(variant: number): Vox {
  const v = new Vox(15, 35, 17);
  const c = v.color('ash');
  const dark = v.color('steel');
  for (let a = 0; a < 230; a++) {
    const t = a * 0.21;
    const x = Math.round(7 + Math.cos(t) * 6);
    const z = Math.round(7 + Math.sin(t) * 6.5);
    v.put(x, 1 + Math.floor((a / 230) * 33), z, a % 5 === variant % 5 ? dark : c);
  }
  for (const y of [2, 17, 32])
    v.line(3, y, 0, 11, y, 12, v.color('bark')).line(11, y, 0, 3, y, 12, v.color('bark'));
  return v;
}

export function tankTrap(variant: number): Vox {
  const v = new Vox(21, 21, 19);
  const c = v.color(variant % 2 ? 'bark' : 'steel');
  for (let i = 0; i < 2; i++) {
    v.line(2 + i, 4, 0, 17 + i, 15, 16, c)
      .line(3, 16 + i, 0, 16, 3 + i, 16, c)
      .line(16 + i, 17, 0, 4 + i, 5, 16, c);
    v.line(2 + i, 4, 1, 17 + i, 15, 17, c)
      .line(3, 16 + i, 1, 16, 3 + i, 17, c)
      .line(16 + i, 17, 1, 4 + i, 5, 17, c);
  }
  return v.speckle(c, v.color('iron'), 0.3, variant);
}

export function watchTower(variant: number): Vox {
  const v = new Vox(41, 41, 84);
  const post = v.color('bark');
  const board = v.color('wood');
  for (const x of [6, 32]) for (const y of [6, 32]) v.box(x, y, 0, 3, 3, 76, post);
  for (let z = 0; z < 44; z++) {
    const t = (z % 22) / 22;
    const a = Math.round(7 + 26 * t);
    for (const s of [7, 33])
      v.put(a, s, z, post)
        .put(a, s, z + 1, post)
        .put(s, a, z, post)
        .put(s, a, z + 1, post);
  }
  v.box(3, 3, 45, 35, 35, 2, board);
  for (const s of [3, 37]) v.box(3, s, 47, 35, 1, 11, board).box(s, 3, 47, 1, 35, 11, board);
  for (let k = 0; k < 6; k++)
    v.ball(8 + k * 5, 37, 58, 3, 2, 2, v.color('sand')).ball(37, 8 + k * 5, 58, 2, 3, 2, v.color('sand'));
  const roof = v.color(variant % 2 ? 'iron' : 'moss');
  for (let y = 1; y < 40; y++)
    for (let x = 1; x < 40; x++)
      v.box(x, y, 76 + Math.round((20 - Math.abs(x - 20)) * 0.3), 1, 1, 1, y % 5 ? roof : v.color('slate'));
  for (let z = 1; z < 47; z += 4) v.box(38, 17, z, 1, 7, 1, board);
  v.box(38, 16, 0, 1, 1, 48, post).box(38, 24, 0, 1, 1, 48, post);
  return v;
}

export function floodlight(variant: number): Vox {
  const v = new Vox(23, 25, 63);
  v.box(5, 6, 3, 12, 13, 9, v.color('mustard')).box(5, 6, 12, 12, 13, 1, v.color('soot'));
  for (const y of [4, 19])
    for (const x of [7, 14]) v.disc(x, y, 1, 2.6, v.color('ink')).disc(x, y, 2, 2.6, v.color('ink'));
  v.box(10, 11, 13, 3, 3, 38, v.color('steel'));
  for (const [y, z] of [
    [4, 49],
    [14, 49],
    [4, 56],
    [14, 56],
  ] as const)
    v.box(10, y, z, 4, 8, 5, v.color('iron')).box(
      14,
      y + 1,
      z + 1,
      1,
      6,
      3,
      v.color(variant === 1 ? 'lamp' : 'bone', variant === 1),
    );
  return v;
}

export function armyCrate(variant: number): Vox {
  const v = new Vox(21, 19, 17);
  const c = v.color('moss');
  v.box(1, 1, 0, 19, 17, 8, c).box(1, 1, 7, 19, 17, 1, v.color('olive'));
  if (variant % 3)
    v.box(4, 3, 8, 14, 12, 7, c)
      .box(4, 3, 14, 14, 12, 1, v.color('olive'))
      .box(9, 15, 10, 4, 1, 3, v.color('mustard'));
  for (const x of [4, 15]) v.box(x, 0, 1, 1, 19, 7, v.color('soot'));
  v.box(8, 18, 3, 5, 1, 2, v.color('mustard'));
  return v.speckle(c, v.color('pine1'), 0.18, variant);
}
