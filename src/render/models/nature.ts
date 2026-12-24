import { hash2f } from '../../core/rng.ts';
import type { Color } from '../../data/palette.ts';
import { Vox } from '../vox.ts';

/** Scatters shades over a body so foliage looks like needles and leaves instead of plastic. */
function dapple(v: Vox, base: number, dark: number, light: number, seed: number): Vox {
  return v.paint((c, x, y, z) => {
    if (c !== base) return c;
    const n = hash2f(x * 7 + z * 131, y * 13 + z * 37, seed);
    return n < 0.27 ? dark : n > 0.8 ? light : base;
  });
}

export function pine(variant: number): Vox {
  const h = [42, 36, 48, 30][variant % 4];
  const r = [12, 10.5, 13, 8.5][variant % 4];
  const v = new Vox(29, 29, h + 1);
  const trunk = v.color('umber');
  const g = v.color('pine2');
  v.cone(14, 14, 0, 6, 2, 2, trunk);
  for (let z = 3; z <= h; z++) {
    const t = (z - 3) / (h - 3);
    // Slightly bulging cone with a soft skirt and faint tiers.
    const tier = 1 - 0.07 * (((z * 5) % 11) / 11);
    const rr = r * Math.pow(1 - t, 0.82) * tier * (z < 6 ? 0.8 + (z - 3) * 0.07 : 1);
    v.disc(14, 14, z, Math.max(0.4, rr), g);
  }
  return dapple(v, g, v.color('pine1'), v.color('pine3'), variant + 11);
}

export function tree(variant: number): Vox {
  const v = new Vox(31, 31, 40);
  const bark = v.color('bark');
  // Early October: most crowns are still green, two kinds have begun to turn.
  const turning = variant % 8 >= 6;
  const g = v.color(turning ? (variant % 8 === 6 ? 'olive' : 'mustard') : 'leaf');
  v.cone(15, 15, 0, 18, 2.4, 1.6, bark);
  const blobs = [
    [15, 15, 26, 11, 11, 9],
    [10 + (variant % 3), 12, 22, 7, 7, 6],
    [20, 19 - (variant % 4), 23, 7, 7, 6],
    [15, 15, 33, 6, 6, 5],
  ];
  for (const [x, y, z, a, b, c] of blobs) v.ball(x, y, z, a, b, c, g);
  if (turning) return dapple(v, g, v.color('moss'), v.color('mustard'), variant + 3);
  return dapple(v, g, v.color('moss'), v.color('lime'), variant + 3);
}

export function deadTree(variant: number): Vox {
  const v = new Vox(27, 27, 34);
  const c = v.color('bark');
  v.cone(13, 13, 0, 24, 2.2, 1, c);
  const arms = [
    [8, -4, 26],
    [-8, 3, 28],
    [3, 9, 24],
    [-4, -8, 30],
    [6, 6, 32],
  ];
  arms.forEach(([x, y, z], i) => {
    if ((variant >> i) % 5 !== 4) v.line(13, 13, 12 + i * 3, 13 + x, 13 + y, z, c);
  });
  return v.speckle(c, v.color('umber'), 0.3, variant);
}

export function bush(variant: number): Vox {
  const v = new Vox(19, 19, 12);
  const g = v.color(variant % 2 ? 'moss' : 'leaf');
  v.ball(9, 9, 4, 7 + (variant % 3) * 0.6, 7, 6, g);
  v.ball(6, 11, 3, 5, 5, 4, g);
  dapple(v, g, v.color('pine2'), v.color('lime'), variant + 21);
  if (variant % 4 === 3) v.speckle(g, v.color('red'), 0.05, variant);
  return v;
}

/** One tile of clipped tea bushes, planted in rows along x. */
export function tea(variant: number): Vox {
  const v = new Vox(16, 16, 9);
  const g = v.color('leaf');
  for (const y of [0, 8])
    for (let x = 0; x < 16; x++) {
      const h = 6 + Math.round(hash2f(x >> 2, y + variant, 5) * 2);
      v.box(x, y + 1, 0, 1, 6, h - 1, g);
      v.box(x, y + 2, h - 1, 1, 4, 1, g);
    }
  return dapple(v, g, v.color('pine2'), v.color('lime'), variant + 40);
}

export function rock(variant: number): Vox {
  const big = variant % 3 === 0;
  const v = new Vox(23, 21, 16);
  const c = v.color('slate');
  v.ball(11, 10, big ? 3 : 2, big ? 10 : 7, big ? 9 : 6, big ? 10 : 6, c);
  v.ball(6, 13, 1, 5, 5, 5, c);
  v.speckle(c, v.color('steel'), 0.18, variant).speckle(c, v.color('iron'), 0.16, variant + 5);
  if (variant % 2) v.paint((k, _x, _y, z) => (z >= (big ? 11 : 6) ? v.color('moss') : k));
  return v;
}

export function stump(variant: number): Vox {
  const v = new Vox(13, 13, 7);
  v.cone(6, 6, 0, 5, 4.6, 4, v.color('bark'));
  v.disc(6, 6, 4, 3.4, v.color('oak'));
  v.disc(6, 6, 4, 1.6, v.color('wood'));
  return v.speckle(1, v.color('umber'), 0.25, variant);
}

export function logs(variant: number): Vox {
  const v = new Vox(31, 15, 13);
  const bark = v.color('bark');
  const cut = v.color('oak');
  const rows = [
    [3, 0],
    [8, 0],
    [12, 0],
    [5, 4],
    [10, 4],
    [8, 8],
  ];
  for (const [y, z] of rows) {
    for (let x = 1; x < 30; x++) {
      const c = x === 1 || x === 29 ? cut : bark;
      for (let j = -2; j <= 2; j++)
        for (let k = 0; k <= 4; k++) if (Math.abs(j) + Math.abs(k - 2) < 4) v.put(x, y + j, z + k, c);
    }
  }
  return v.speckle(bark, v.color('umber'), 0.2, variant);
}

export function reeds(variant: number): Vox {
  const v = new Vox(15, 15, 16);
  const colors: Color[] = ['olive', 'moss', 'lime'];
  for (let i = 0; i < 16; i++) {
    const x = Math.floor(hash2f(i, variant, 1) * 14);
    const y = Math.floor(hash2f(i, variant, 2) * 14);
    const h = 6 + Math.floor(hash2f(i, variant, 3) * 8);
    v.box(x, y, 0, 1, 1, h, v.color(colors[i % 3]));
    if (i % 4 === 0) v.box(x, y, h, 1, 1, 2, v.color('bark'));
  }
  return v;
}

/** Cliff block, one tile wide, used to close off the map. */
export function cliff(variant: number): Vox {
  const h = 26 + (variant % 4) * 5;
  const v = new Vox(18, 18, h + 2);
  const c = v.color('slate');
  for (let z = 0; z < h; z++) {
    const cut = Math.floor(hash2f(z >> 2, variant, 8) * 2);
    v.box(cut, cut, z, 18 - cut * 2, 18 - cut * 2, 1, c);
  }
  v.speckle(c, v.color('iron'), 0.2, variant).speckle(c, v.color('steel'), 0.14, variant + 1);
  const g = v.color(variant % 5 === 0 ? 'felt' : 'moss');
  v.box(0, 0, h - 1, 18, 18, 1, g);
  v.box(1, 1, h, 16, 16, 1, g);
  return dapple(v, g, v.color('pine2'), v.color('leaf'), variant);
}
