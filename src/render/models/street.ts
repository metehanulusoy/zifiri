import { hash2f } from '../../core/rng.ts';
import type { Color } from '../../data/palette.ts';
import { Vox } from '../vox.ts';

export function crate(variant: number): Vox {
  const s = 13 + (variant % 3);
  const v = new Vox(s + 2, s + 2, s);
  const c = v.color('oak');
  v.box(1, 1, 0, s, s, s - 1, c);
  const e = v.color('wood');
  v.box(1, 1, 0, s, s, 1, e);
  for (const z of [0, s - 2]) {
    v.box(1, 1, z, s, 1, 1, e).box(1, s, z, s, 1, 1, e).box(1, 1, z, 1, s, 1, e).box(s, 1, z, 1, s, 1, e);
  }
  for (const [x, y] of [
    [1, 1],
    [s, 1],
    [1, s],
    [s, s],
  ])
    v.box(x, y, 0, 1, 1, s - 1, e);
  return v.speckle(c, e, 0.08, variant);
}

export function crates(variant: number): Vox {
  const v = new Vox(30, 30, 27);
  v.stamp(crate(variant), 0, 13, 0)
    .stamp(crate(variant + 1), 14, 10, 0)
    .stamp(crate(variant + 2), 9, 0, 0);
  if (variant % 2 === 0) v.stamp(crate(0), 10, 7, 13);
  return v;
}

export function bin(_variant: number): Vox {
  const v = new Vox(15, 17, 18);
  const c = v.color('bin');
  v.pill(1, 1, 1, 13, 15, 13, c);
  v.pill(0, 0, 14, 15, 17, 2, v.color('signgreen'));
  v.box(5, 5, 16, 5, 7, 1, v.color('signgreen'));
  v.box(2, 2, 0, 3, 3, 1, v.color('ink')).box(10, 12, 0, 3, 3, 1, v.color('ink'));
  for (let z = 3; z < 13; z += 3) v.box(14, 2, z, 1, 13, 1, v.color('signgreen'));
  return v;
}

export function barrel(variant: number): Vox {
  const v = new Vox(13, 13, 16);
  const c = v.slot('body', (['signblue', 'brick', 'olive', 'mustard'] as Color[])[variant % 4]);
  v.cone(6, 6, 0, 15, 5, 5, c);
  for (const z of [0, 5, 10, 14]) v.cone(6, 6, z, 1, 5.4, 5.4, v.color('steel'));
  v.disc(6, 6, 14, 4, v.color('iron'));
  return v.speckle(c, v.color('bark'), 0.08, variant);
}

export function lampPost(on: boolean): Vox {
  const v = new Vox(33, 9, 52);
  const c = v.color('iron');
  v.box(14, 3, 0, 5, 3, 4, v.color('soot'));
  v.box(15, 3, 4, 2, 2, 44, c);
  v.box(15, 3, 46, 11, 2, 2, c);
  v.box(23, 2, 43, 6, 5, 3, v.color('slate'));
  v.box(24, 3, 42, 4, 3, 1, on ? v.color('lamp', true) : v.color('ash'));
  return v;
}

export function pole(_variant: number): Vox {
  const v = new Vox(9, 23, 60);
  const c = v.color('bark');
  v.box(3, 10, 0, 3, 3, 58, c);
  v.box(4, 3, 51, 1, 17, 2, c).box(4, 5, 45, 1, 13, 2, c);
  for (const y of [3, 8, 14, 19]) v.box(4, y, 53, 1, 1, 2, v.color('bone'));
  v.box(6, 9, 30, 2, 5, 8, v.color('slate'));
  return v.speckle(c, v.color('umber'), 0.12, 2);
}

export function bench(_variant: number): Vox {
  const v = new Vox(11, 27, 12);
  const w = v.color('wood');
  for (const y of [3, 22]) v.box(2, y, 0, 7, 2, 5, v.color('iron')).box(1, y, 5, 2, 2, 6, v.color('iron'));
  v.box(2, 1, 5, 7, 25, 1, w).box(1, 1, 8, 1, 25, 3, w);
  return v;
}

export function fountain(_variant: number): Vox {
  const v = new Vox(49, 49, 26);
  const s = v.color('ash');
  v.cone(24, 24, 0, 7, 22, 22, s).cone(24, 24, 3, 5, 19, 19, 0);
  v.disc(24, 24, 4, 19, v.color('water'));
  v.cone(24, 24, 0, 20, 4, 3, s)
    .cone(24, 24, 17, 3, 9, 9, s)
    .disc(24, 24, 19, 7, v.color('water'))
    .cone(24, 24, 20, 5, 2, 1, s);
  return v.speckle(s, v.color('steel'), 0.12, 3);
}

export function stall(variant: number): Vox {
  const v = new Vox(24, 35, 32);
  const a = v.color((['red', 'signgreen', 'blue', 'mustard'] as Color[])[variant % 4]);
  const b = v.color('snow');
  for (const [x, y] of [
    [2, 1],
    [20, 1],
    [2, 32],
    [20, 32],
  ])
    v.box(x, y, 0, 2, 2, x < 10 ? 27 : 23, v.color('bark'));
  for (let y = 0; y < 35; y++)
    for (let x = 0; x < 24; x++) v.put(x, y, 28 - Math.round(x * 0.2), (y >> 2) & 1 ? a : b);
  v.box(8, 2, 5, 13, 31, 2, v.color('wood')).box(8, 2, 0, 1, 31, 5, v.color('bark'));
  const goods: Color[] = ['red', 'leaf', 'mustard', 'orange', 'plum'];
  for (let y = 4; y < 31; y += 6)
    for (let i = 0; i < 9; i++)
      if (hash2f(i, y, variant) > 0.35)
        v.box(10 + (i % 3) * 3, y + Math.floor(i / 3), 7, 2, 1, 1 + (i % 2), v.color(goods[(y / 2 + variant) % 5]));
  return v;
}

export function signPost(variant: number): Vox {
  const v = new Vox(7, 25, 26);
  v.box(3, 11, 0, 2, 2, 20, v.color('iron'));
  const c = v.color((['signblue', 'signgreen', 'mustard', 'red'] as Color[])[variant % 4]);
  v.pill(4, 2, 15, 2, 21, 9, c);
  v.box(6, 5, 19, 1, 12, 1, v.color('snow')).box(6, 14, 18, 1, 1, 3, v.color('snow'));
  return v;
}

export function sandbags(variant: number): Vox {
  const v = new Vox(11, 33, 13);
  const c = v.color('sand');
  for (let row = 0; row < 3; row++)
    for (let y = row % 2 ? 4 : 0; y < 32; y += 8) v.ball(5, y + 4, 2 + row * 4, 4.5 - row * 0.4, 4.4, 2.5, c);
  return v.speckle(c, v.color('felt'), 0.2, variant);
}

export function cone(_variant: number): Vox {
  const v = new Vox(9, 9, 11);
  v.box(1, 1, 0, 7, 7, 1, v.color('soot'));
  v.cone(4, 4, 1, 9, 3, 0.6, v.color('orange')).cone(4, 4, 5, 2, 1.8, 1.6, v.color('snow'));
  return v;
}

export function container(variant: number): Vox {
  const v = new Vox(65, 31, 29);
  const c = v.slot('body', (['signblue', 'brick', 'mustard', 'signgreen'] as Color[])[variant % 4]);
  v.box(1, 1, 0, 63, 29, 28, c);
  for (let x = 3; x < 63; x += 4) v.box(x, 1, 2, 1, 1, 24, 0).box(x, 29, 2, 1, 1, 24, 0);
  for (let y = 3; y < 29; y += 4) v.box(1, y, 2, 1, 1, 24, 0);
  v.box(63, 14, 2, 1, 2, 24, v.color('soot'))
    .box(64, 10, 8, 1, 1, 12, v.color('ash'))
    .box(64, 19, 8, 1, 1, 12, v.color('ash'));
  return v.speckle(c, v.color('bark'), 0.05, variant);
}

export function rubble(variant: number): Vox {
  const v = new Vox(27, 27, 11);
  const colors: Color[] = ['ash', 'steel', 'brick2', 'felt', 'slate'];
  for (let i = 0; i < 26; i++) {
    const a = hash2f(i, variant, 1) * 6.283;
    const r = hash2f(i, variant, 2) * 11;
    const s = 2 + Math.floor(hash2f(i, variant, 3) * 4);
    const h = Math.max(1, Math.round((1 - r / 13) * 6 * hash2f(i, variant, 4)) + 1);
    v.box(
      Math.round(13 + Math.cos(a) * r - s / 2),
      Math.round(13 + Math.sin(a) * r - s / 2),
      0,
      s,
      s - (i % 2),
      h,
      v.color(colors[i % 5]),
    );
  }
  return v;
}

export function chimney(_variant: number): Vox {
  const v = new Vox(9, 9, 17);
  const c = v.color('tile2');
  v.box(1, 1, 0, 7, 7, 15, c);
  v.box(0, 0, 13, 9, 9, 2, v.color('bark')).box(3, 3, 14, 3, 3, 2, v.color('ink'));
  return v.speckle(c, v.color('brick2'), 0.3, 1);
}

export function acUnit(variant: number): Vox {
  const v = new Vox(16, 14, 9);
  const c = v.color(variant % 2 ? 'ash' : 'bone');
  v.box(1, 1, 0, 14, 12, 7, c);
  v.disc(8, 7, 7, 4, v.color('steel'));
  for (let y = 3; y < 12; y += 2) v.box(14, y, 1, 1, 1, 5, v.color('steel'));
  return v;
}

export function tank(variant: number): Vox {
  const v = new Vox(33, 33, 46);
  const c = v.color(variant % 2 ? 'ash' : 'bone');
  v.cone(16, 16, 0, 40, 14, 14, c).cone(16, 16, 40, 5, 13, 7, c);
  for (const z of [0, 13, 26, 39]) v.cone(16, 16, z, 1, 14.5, 14.5, v.color('steel'));
  v.box(29, 14, 0, 3, 1, 42, v.color('iron')).box(29, 18, 0, 3, 1, 42, v.color('iron'));
  for (let z = 2; z < 42; z += 3) v.box(31, 14, z, 1, 5, 1, v.color('iron'));
  return v.speckle(c, v.color('bark'), 0.03, variant);
}

/** Lattice mast of the radio station. */
export function radioMast(lit: boolean): Vox {
  const v = new Vox(41, 41, 150);
  const red = v.color('brick');
  const white = v.color('bone');
  for (let z = 0; z < 140; z++) {
    const r = 15 * (1 - z / 158);
    const c = Math.floor(z / 18) % 2 ? white : red;
    for (const [sx, sy] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ])
      v.box(Math.round(20 + sx * r), Math.round(20 + sy * r), z, 2, 2, 1, c);
    const k = z % 18;
    const t = k / 18;
    for (const s of [-1, 1]) {
      const a = Math.round(20 - r + 2 * r * t);
      const b = Math.round(20 + r - 2 * r * t);
      v.put(a, Math.round(20 + s * r), z, c).put(b, Math.round(20 + s * r), z, c);
      v.put(Math.round(20 + s * r), a, z, c).put(Math.round(20 + s * r), b, z, c);
    }
    if (k === 0) {
      const n = Math.round(r);
      v.box(20 - n, 20 - n, z, n * 2 + 1, 1, 1, c).box(20 - n, 20 + n, z, n * 2 + 1, 1, 1, c);
      v.box(20 - n, 20 - n, z, 1, n * 2 + 1, 1, c).box(20 + n, 20 - n, z, 1, n * 2 + 1, 1, c);
    }
  }
  v.box(20, 20, 138, 1, 1, 10, white);
  v.box(19, 19, 146, 3, 3, 3, lit ? v.color('red', true) : v.color('brick2'));
  v.ball(26, 20, 104, 3, 6, 6, v.color('ash')).ball(14, 20, 86, 3, 5, 5, v.color('ash'));
  return v;
}

/** Fence pieces, 16 long along y, thin along x; neighbours join without a seam. */
export function fence(variant: number): Vox {
  const v = new Vox(5, 16, 14);
  const w = v.color('wood');
  v.box(1, 0, 3, 1, 16, 2, v.color('bark')).box(1, 0, 8, 1, 16, 2, v.color('bark'));
  for (let y = 0; y < 16; y += 4) v.box(2, y, 0, 1, 3, 11 + Math.floor(hash2f(y, variant, 6) * 2), w);
  return v.speckle(w, v.color('oak'), 0.25, variant).speckle(w, v.color('bark'), 0.1, variant + 3);
}

export function chain(variant: number): Vox {
  const v = new Vox(5, 16, 25);
  const c = v.color('steel');
  v.box(1, 0, 0, 2, 2, 24, v.color('iron'));
  v.box(2, 0, 22, 1, 16, 1, c);
  for (let y = 0; y < 16; y++)
    for (let z = 1; z < 22; z++) if ((y + z) % 4 === 0 || (y - z + 64) % 4 === 0) v.put(2, y, z, c);
  if (variant % 5 === 0) v.box(2, 6, 2, 1, 6, 9, 0);
  return v;
}

export function stoneWall(variant: number): Vox {
  const v = new Vox(8, 16, 13);
  const c = v.color('ash');
  v.box(1, 0, 0, 6, 16, 11, c).box(0, 0, 11, 8, 16, 1, v.color('steel'));
  return v.speckle(c, v.color('steel'), 0.24, variant).speckle(c, v.color('moss'), 0.06, variant + 1);
}

export function hedge(variant: number): Vox {
  const v = new Vox(11, 16, 17);
  const g = v.color('pine2');
  v.box(1, 0, 0, 9, 16, 14, g).box(2, 0, 14, 7, 16, 2, g);
  return v.speckle(g, v.color('pine1'), 0.25, variant).speckle(g, v.color('leaf'), 0.18, variant + 7);
}

export function railGate(open: boolean): Vox {
  const v = new Vox(19, 16, 24);
  const c = v.color('iron');
  v.box(8, 0, 0, 3, 2, 23, c).box(8, 14, 0, 3, 2, 23, c);
  if (open) for (let x = 9; x < 19; x += 3) v.box(x, 1, 1, 1, 1, 20, c);
  else for (let y = 3; y < 14; y += 3) v.box(9, y, 1, 1, 1, 20, c);
  if (open) v.box(9, 1, 5, 10, 1, 1, c).box(9, 1, 17, 10, 1, 1, c);
  else v.box(9, 2, 5, 1, 12, 1, c).box(9, 2, 17, 1, 12, 1, c);
  return v;
}
