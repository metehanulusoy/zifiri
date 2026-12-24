import { hash2f } from '../../core/rng.ts';
import type { Color } from '../../data/palette.ts';
import { Vox } from '../vox.ts';

export function well(variant: number): Vox {
  const v = new Vox(29, 29, 33);
  const c = v.color('ash');
  v.cone(14, 14, 0, 9, 9.6, 9.6, c).cone(14, 14, 2, 8, 6.6, 6.6, 0).disc(14, 14, 2, 6.6, v.color('water'));
  v.speckle(c, v.color('steel'), 0.28, variant).speckle(c, v.color('moss'), 0.08, variant + 1);
  const post = v.color('bark');
  v.box(13, 3, 0, 3, 2, 24, post).box(13, 24, 0, 3, 2, 24, post);
  v.box(14, 5, 19, 1, 19, 2, v.color('wood')).box(14, 14, 10, 1, 1, 9, v.color('sand'));
  v.box(12, 12, 9, 5, 5, 4, v.color('oak'));
  const roof = v.color(variant % 2 ? 'slate' : 'tile');
  for (let y = 0; y < 29; y++)
    for (let x = 4; x < 25; x++)
      v.put(x, y, 31 - Math.round(Math.abs(x - 14) * 0.7), y % 4 === 0 ? v.color('tile2') : roof);
  return v;
}

/** Village fountain: carved stone, two spouts and a trough that never runs dry. */
export function spring(variant: number): Vox {
  const v = new Vox(21, 35, 27);
  const c = v.color('ash');
  v.box(2, 1, 0, 6, 33, 20, c).box(1, 0, 20, 8, 35, 2, v.color('bone')).box(2, 8, 22, 6, 19, 3, c);
  v.box(8, 11, 4, 1, 13, 12, v.color('steel')).box(8, 13, 16, 1, 9, 2, v.color('steel'));
  v.box(8, 3, 0, 11, 29, 7, c).box(10, 5, 4, 7, 25, 3, 0).box(10, 5, 4, 7, 25, 1, v.color('water'));
  for (const y of [14, 20]) {
    v.box(9, y, 11, 3, 1, 1, v.color('mustard'));
    v.box(12, y, 5, 1, 1, 6, v.color('blue')).put(12, y + 1, 5, v.color('snow'));
  }
  return v.speckle(c, v.color('steel'), 0.2, variant).speckle(c, v.color('moss'), 0.07, variant + 4);
}

/** Mill wheel, turning axis along x: it hangs on the wall behind it. */
export function waterWheel(): Vox {
  const v = new Vox(17, 41, 41);
  const rim = v.color('bark');
  const board = v.color('wood');
  for (let a = 0; a < 200; a++) {
    const t = (a / 200) * Math.PI * 2;
    for (const r of [18, 17]) {
      const y = 20 + Math.cos(t) * r;
      const z = 20 + Math.sin(t) * r;
      v.put(5, Math.round(y), Math.round(z), rim).put(12, Math.round(y), Math.round(z), rim);
    }
  }
  for (let k = 0; k < 12; k++) {
    const t = (k / 12) * Math.PI * 2;
    for (let r = 13; r < 20; r++)
      v.box(5, Math.round(20 + Math.cos(t) * r), Math.round(20 + Math.sin(t) * r), 8, 1, 1, board);
    if (k % 3 === 0)
      for (const x of [6, 11]) v.line(x, 20, 20, x, 20 + Math.cos(t) * 17, 20 + Math.sin(t) * 17, rim);
  }
  v.box(1, 19, 19, 15, 3, 3, v.color('iron'));
  return v.speckle(board, v.color('moss'), 0.2, 3);
}

export function nets(variant: number): Vox {
  const v = new Vox(11, 35, 19);
  const post = v.color('bark');
  for (const y of [1, 17, 33]) v.box(5, y, 0, 1, 1, 18, post);
  v.box(5, 1, 17, 1, 33, 1, post);
  const c = v.color((['teal', 'navy', 'signgreen'] as Color[])[variant % 3]);
  for (let y = 2; y < 33; y++) {
    const sag = 3 + Math.round(Math.abs(((y - 1) % 16) - 8) * 0.5);
    for (let z = sag; z < 17; z++) if ((y + z) % 3 === 0 || (y - z + 60) % 3 === 0) v.put(5, y, z, c);
    if (y % 6 === 2) v.box(4, y, 16, 3, 2, 2, v.color('orange'));
  }
  return v;
}

export function mooring(variant: number): Vox {
  const v = new Vox(7, 7, 13);
  v.cone(3, 3, 0, 11, 2, 2, v.color('bark')).disc(3, 3, 11, 2, v.color('oak'));
  v.cone(3, 3, 5 + (variant % 2), 2, 2.6, 2.6, v.color('sand'));
  return v;
}

/** Water falling out of the rock into the stream; the face looks to +x. */
export function waterfall(): Vox {
  const v = new Vox(24, 40, 32);
  const c = v.color('slate');
  v.box(0, 0, 0, 14, 40, 29, c).box(14, 0, 0, 5, 9, 22, c).box(14, 31, 0, 5, 9, 25, c);
  v.speckle(c, v.color('iron'), 0.18, 2).speckle(c, v.color('steel'), 0.16, 4);
  const w = v.color('blue');
  const foam = v.color('snow');
  for (let y = 10; y < 30; y++) {
    const r = 1 + (y % 3 === 0 ? 1 : 0);
    v.box(13, y, 0, 1 + r, 1, 28, hash2f(y >> 1, 3, 3) < 0.35 ? foam : w);
    v.box(4, y, 28, 10, 1, 1, w);
  }
  for (let y = 9; y < 31; y++) v.box(15, y, 0, 2 + Math.floor(hash2f(y, 1, 1) * 5), 1, 1 + (y % 2), foam);
  const g = v.color('moss');
  v.box(0, 0, 28, 14, 10, 2, g).box(0, 30, 28, 14, 10, 2, g);
  return v;
}
