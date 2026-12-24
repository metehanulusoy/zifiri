import { hash2f } from '../../core/rng.ts';
import type { Color } from '../../data/palette.ts';
import { Vox } from '../vox.ts';

/** Black cabbage, the plant that grows in front of every house here. */
export function kale(variant: number): Vox {
  const v = new Vox(17, 17, 9);
  const g = v.color('pine3');
  const rib = v.color('mint');
  for (let i = 0; i < 4; i++) {
    const x = 4 + (i % 2) * 8 + (variant % 2);
    const y = 4 + (i >> 1) * 8;
    const h = 2 + ((i + variant) % 3);
    v.box(x, y, 0, 1, 1, h, rib);
    v.ball(x, y, h + 1, 3.4, 3.4, 2.4, g);
    v.put(x - 2, y + 1, h + 2, rib)
      .put(x + 2, y - 1, h + 2, rib)
      .put(x, y, h + 3, v.color('lime'));
  }
  return v.speckle(g, v.color('pine2'), 0.3, variant);
}

/** Dry October maize: thick stalks with hanging blades, ripe cobs between them. */
export function corn(variant: number): Vox {
  const v = new Vox(19, 19, 25);
  const stalk = v.color('olive');
  const blade = v.color('sand');
  const cob = v.color('mustard');
  for (let i = 0; i < 4; i++) {
    const x = 4 + (i % 2) * 9 + Math.floor(hash2f(i, variant, 1) * 3);
    const y = 4 + (i >> 1) * 9 + Math.floor(hash2f(i, variant, 2) * 3);
    const h = 16 + Math.floor(hash2f(i, variant, 3) * 6);
    v.cone(x, y, 0, h, 1.8, 1.2, stalk).box(x, y, h, 1, 1, 2, blade);
    for (let k = 3; k < h - 1; k += 3) {
      const a = hash2f(i, k, variant) * 6.283;
      for (let r = 1; r < 5; r++)
        v.box(
          Math.round(x + Math.cos(a) * r),
          Math.round(y + Math.sin(a) * r),
          k + (r < 3 ? r : 5 - r),
          2,
          2,
          1,
          k % 2 ? blade : stalk,
        );
    }
    v.box(x + 1, y + 1, 8, 2, 2, 4, cob);
  }
  return v.speckle(stalk, blade, 0.25, variant);
}

export function pumpkins(variant: number): Vox {
  const v = new Vox(17, 17, 7);
  const g = v.color('leaf');
  for (let i = 0; i < 26; i++)
    v.put(Math.floor(hash2f(i, variant, 1) * 17), Math.floor(hash2f(i, variant, 2) * 17), i % 3 ? 0 : 1, g);
  const c = v.color('orange');
  const n = 1 + (variant % 3);
  for (let i = 0; i < n; i++) {
    const x = 4 + Math.floor(hash2f(i, variant, 3) * 9);
    const y = 4 + Math.floor(hash2f(i, variant, 4) * 9);
    v.ball(x, y, 2, 3.3, 3.3, 2.6, c).put(x, y, 5, v.color('moss'));
  }
  return v.speckle(c, v.color('mustard'), 0.2, variant);
}

export function beanPoles(variant: number): Vox {
  const v = new Vox(17, 17, 21);
  const pole = v.color('wood');
  const g = v.color('leaf');
  for (const [x, y] of [
    [4, 4],
    [12, 4],
    [4, 12],
    [12, 12],
  ] as const) {
    v.line(x, y, 0, 8, 8, 19, pole);
    for (let z = 1; z < 17; z += 2) {
      const t = z / 19;
      v.ball(x + (8 - x) * t, y + (8 - y) * t, z, 1.8, 1.8, 1.2, g);
    }
  }
  return v.speckle(g, v.color((['red', 'olive', 'lime'] as Color[])[variant % 3]), 0.14, variant);
}

export function scarecrow(variant: number): Vox {
  const v = new Vox(9, 23, 29);
  const pole = v.color('bark');
  const coat = v.color((['jean', 'brick', 'olive'] as Color[])[variant % 3]);
  v.box(4, 11, 0, 1, 1, 21, pole).box(4, 1, 17, 1, 21, 1, pole);
  v.box(3, 8, 9, 3, 7, 10, coat).box(3, 3, 16, 3, 17, 3, coat);
  v.ball(4, 11, 22, 3, 3, 3, v.color('sand'));
  v.box(1, 8, 24, 7, 7, 1, v.color('umber')).box(3, 10, 25, 3, 3, 2, v.color('umber'));
  v.put(7, 10, 22, v.color('ink')).put(7, 12, 22, v.color('ink'));
  return v.speckle(coat, v.color('sand'), 0.08, variant);
}

/** Hay piled around a pole, the way it is done on steep meadows. */
export function haystack(variant: number): Vox {
  const v = new Vox(29, 29, 34);
  const c = v.color('mustard');
  for (let z = 0; z < 26; z++) {
    const t = z / 26;
    v.disc(14, 14, z, 12.5 * Math.sqrt(1 - t * t * 0.96) * (z < 3 ? 0.92 : 1), c);
  }
  v.box(14, 14, 24, 1, 1, 9, v.color('bark'));
  v.speckle(c, v.color('sand'), 0.34, variant).speckle(c, v.color('oak'), 0.16, variant + 1);
  return v;
}

export function coop(variant: number): Vox {
  const v = new Vox(19, 27, 21);
  const wood = v.color('wood');
  for (const [x, y] of [
    [3, 3],
    [14, 3],
    [3, 22],
    [14, 22],
  ] as const)
    v.box(x, y, 0, 2, 2, 6, v.color('bark'));
  v.box(3, 3, 5, 13, 21, 9, wood);
  for (let y = 5; y < 22; y += 3) v.box(3, y, 5, 13, 1, 9, v.color('oak'));
  v.box(15, 5, 7, 1, 7, 5, v.color('ink')).box(15, 14, 7, 1, 4, 6, v.color('ink'));
  v.line(16, 16, 5, 18, 16, 0, v.color('bark')).line(16, 17, 5, 18, 17, 0, v.color('bark'));
  for (let y = 1; y < 26; y++)
    for (let x = 1; x < 18; x++)
      v.put(x, y, 18 - Math.round(Math.abs(x - 9) * 0.5), v.color(variant % 2 ? 'slate' : 'tile2'));
  return v;
}

export function hives(variant: number): Vox {
  const v = new Vox(13, 29, 15);
  const colors: Color[] = ['blue', 'mustard', 'bone'];
  for (let i = 0; i < 3; i++) {
    const c = v.color(colors[(i + variant) % 3]);
    const y = 1 + i * 9;
    v.box(3, y, 0, 6, 8, 2, v.color('bark')).box(2, y, 2, 8, 8, 9, c).box(1, y, 11, 10, 8, 2, v.color('ash'));
    v.box(10, y + 2, 3, 1, 4, 1, v.color('ink')).box(2, y, 6, 8, 8, 1, v.color('wood'));
  }
  return v;
}

/** Washing that nobody took in. The line runs along y. */
export function washLine(variant: number): Vox {
  const v = new Vox(9, 53, 25);
  const pole = v.color('bark');
  v.box(4, 0, 0, 2, 2, 23, pole).box(4, 51, 0, 2, 2, 23, pole).box(4, 1, 21, 1, 51, 1, v.color('bone'));
  const colors: Color[] = ['snow', 'rose', 'blue', 'mustard', 'mint', 'red', 'bone', 'jean'];
  let y = 4;
  for (let i = 0; y < 44; i++) {
    const wide = 5 + Math.floor(hash2f(i, variant, 1) * 6);
    const long = 7 + Math.floor(hash2f(i, variant, 2) * 7);
    const c = v.color(colors[Math.floor(hash2f(i, variant, 3) * colors.length)]);
    if (hash2f(i, variant, 4) > 0.2) {
      v.box(4, y, 21 - long, 1, wide, long, c);
      // A shirt has sleeves, a sheet has none.
      if (wide < 8) v.box(4, y - 1, 17, 1, wide + 2, 3, c);
    }
    y += wide + 3;
  }
  return v;
}

export function woodpile(variant: number): Vox {
  const v = new Vox(13, 29, 21);
  const colors: Color[] = ['oak', 'wood', 'sand'];
  for (let y = 2; y < 27; y += 3)
    for (let z = 0; z < 14 - (variant % 2) * 2; z += 3) {
      const c = v.color(colors[Math.floor(hash2f(y, z, variant) * 3)]);
      v.box(2, y, z, 9, 2, 2, v.color('bark')).box(10, y, z, 1, 2, 2, c).box(2, y, z, 1, 2, 2, c);
    }
  for (const y of [1, 27]) v.box(2, y, 0, 1, 1, 16, v.color('bark')).box(10, y, 0, 1, 1, 14, v.color('bark'));
  for (let x = 0; x < 13; x++) v.box(x, 0, 17 - (x >> 2), 1, 29, 1, v.color(variant % 3 ? 'slate' : 'moss'));
  return v;
}

export function wheelbarrow(variant: number): Vox {
  const v = new Vox(25, 13, 11);
  const c = v.color((['signgreen', 'blue', 'orange'] as Color[])[variant % 3]);
  for (let x = 7; x < 19; x++) {
    const h = x > 15 ? 8 : 9;
    v.box(x, 2, 4, 1, 9, h - 4, c);
  }
  v.box(8, 3, 6, 10, 7, 4, 0).box(8, 3, 5, 10, 7, 1, v.color('bark'));
  for (let i = -2; i <= 2; i++)
    for (let k = 0; k < 5; k++) if (Math.abs(i) + Math.abs(k - 2) < 4) v.put(21 + i, 6, k, v.color('ink'));
  v.line(18, 3, 4, 21, 5, 2, v.color('iron')).line(18, 9, 4, 21, 7, 2, v.color('iron'));
  v.line(9, 2, 5, 0, 2, 7, v.color('wood')).line(9, 10, 5, 0, 10, 7, v.color('wood'));
  v.box(8, 2, 0, 1, 1, 4, v.color('iron')).box(8, 10, 0, 1, 1, 4, v.color('iron'));
  return v;
}

/** Granary on stilts. The discs on the posts keep the mice out. */
export function serender(variant: number): Vox {
  const v = new Vox(49, 49, 60);
  const post = v.color('bark');
  const wall = v.color(variant % 2 ? 'wood' : 'umber');
  const slat = v.color('bark');
  for (const x of [7, 39])
    for (const y of [7, 23, 39]) {
      v.box(x, y, 0, 3, 3, 18, post);
      v.disc(x + 1, y + 1, 16, 4.2, v.color('oak'));
    }
  v.box(4, 4, 18, 41, 41, 2, v.color('oak'));
  v.box(8, 8, 20, 33, 33, 17, wall);
  for (let z = 20; z < 37; z += 4) v.box(8, 8, z, 33, 33, 1, slat);
  // Gallery all round with its rail.
  for (let a = 4; a < 45; a += 5)
    for (const b of [4, 44]) v.box(a, b, 20, 1, 1, 8, post).box(b, a, 20, 1, 1, 8, post);
  v.box(4, 4, 27, 41, 1, 1, v.color('oak')).box(4, 44, 27, 41, 1, 1, v.color('oak'));
  v.box(4, 4, 27, 1, 41, 1, v.color('oak')).box(44, 4, 27, 1, 41, 1, v.color('oak'));
  v.box(41, 20, 20, 1, 8, 13, v.color('umber')).box(41, 21, 20, 1, 6, 12, v.color('oak'));
  const roof = v.color(variant % 3 ? 'tile2' : 'slate');
  const line = v.color('umber');
  for (let y = 1; y < 48; y++)
    for (let x = 1; x < 48; x++) {
      const e = Math.min(x, y, 48 - x, 48 - y);
      const z = 36 + Math.round(Math.min(e, 23) * 0.72);
      v.put(x, y, z, z % 3 === 0 ? line : roof).put(x, y, z - 1, roof);
    }
  for (let i = 0; i < 9; i++) v.box(45, 21 + (i % 2), i * 2, 2, 6, 1, v.color('wood'));
  return v;
}

export function tractor(variant: number): Vox {
  const v = new Vox(37, 23, 29);
  const c = v.slot('body', (['red', 'signblue', 'signgreen'] as Color[])[variant % 3]);
  const tyre = v.color('ink');
  const wheel = (cx: number, y: number, r: number, wide: number): void => {
    for (let i = -r; i <= r; i++)
      for (let k = 0; k <= r * 2; k++) {
        const q = i * i + (k - r) ** 2;
        if (q <= r * r + 1) v.box(cx + i, y, k, 1, wide, 1, q < r * r * 0.3 ? v.color('mustard') : tyre);
      }
  };
  wheel(10, 1, 7, 4);
  wheel(10, 18, 7, 4);
  wheel(29, 3, 4, 3);
  wheel(29, 17, 4, 3);
  v.box(5, 6, 6, 27, 11, 5, v.color('soot'));
  v.pill(17, 7, 10, 17, 9, 7, c).box(33, 8, 10, 1, 7, 6, v.color('ash'));
  v.box(6, 5, 11, 11, 13, 3, c).box(8, 8, 14, 5, 7, 2, v.color('umber')).box(7, 8, 16, 2, 7, 5, v.color('umber'));
  v.line(17, 11, 17, 15, 11, 21, v.color('iron')).box(14, 9, 21, 1, 5, 1, v.color('ink'));
  v.box(24, 6, 17, 2, 2, 8, v.color('iron'));
  for (const y of [5, 17]) v.box(5, y, 14, 1, 1, 13, v.color('iron')).box(16, y, 14, 1, 1, 13, v.color('iron'));
  v.box(3, 4, 27, 16, 15, 1, c);
  return v.speckle(c, v.color('bark'), 0.1, variant + 2);
}

export function trailer(variant: number): Vox {
  const v = new Vox(41, 21, 17);
  const wood = v.color('wood');
  const c = v.color(variant % 2 ? 'signgreen' : 'brick');
  for (const x of [12, 24])
    for (const y of [1, 17])
      for (let i = -3; i <= 3; i++)
        for (let k = 0; k < 7; k++) if (i * i + (k - 3) ** 2 < 11) v.box(x + i, y, k, 1, 3, 1, v.color('ink'));
  v.box(4, 2, 5, 28, 17, 2, v.color('iron')).box(4, 2, 7, 28, 17, 6, c).box(5, 3, 8, 26, 15, 6, 0);
  v.box(5, 3, 7, 26, 15, 1, wood).box(32, 10, 5, 8, 1, 1, v.color('iron'));
  if (variant % 3 !== 2)
    for (let i = 0; i < 9; i++)
      v.ball(8 + (i % 5) * 5, 6 + (i % 3) * 4, 10, 3.6, 3.2, 3, v.color(variant % 3 ? 'sand' : 'lime'));
  return v.speckle(c, v.color('bark'), 0.1, variant);
}

export function greenhouse(variant: number): Vox {
  const v = new Vox(37, 51, 23);
  const frame = v.color('ash');
  const film = v.color('sky');
  for (let y = 1; y < 50; y++)
    for (let a = 0; a <= 60; a++) {
      const t = (a / 60) * Math.PI;
      const x = Math.round(18 - Math.cos(t) * 16);
      const z = Math.round(Math.sin(t) * 19);
      const torn = hash2f((x >> 2) + variant, y >> 2, 6) < 0.16;
      if (y % 8 === 1) v.put(x, y, z, frame);
      else if (!torn) v.put(x, y, z, (x + y) % 11 < 2 ? v.color('snow') : film);
    }
  const g = v.color('leaf');
  for (const x of [7, 17, 27])
    for (let y = 4; y < 47; y++) v.box(x, y, 0, 4, 1, 3 + Math.floor(hash2f(x, y, variant) * 4), g);
  v.box(16, 1, 0, 6, 1, 13, v.color('ink'));
  return v.speckle(g, v.color('red'), 0.05, variant);
}

/** Trays where the first leaf withers in the open air. */
export function teaRack(variant: number): Vox {
  const v = new Vox(21, 35, 23);
  const post = v.color('bark');
  for (const x of [2, 17]) for (const y of [1, 16, 32]) v.box(x, y, 0, 2, 2, 21, post);
  const leaf = v.color('leaf');
  for (const z of [6, 12, 18]) {
    v.box(2, 1, z, 17, 33, 1, v.color('oak')).box(3, 2, z + 1, 15, 31, 1, leaf);
    v.box(2, 1, z + 1, 1, 33, 1, v.color('wood')).box(18, 1, z + 1, 1, 33, 1, v.color('wood'));
  }
  return v
    .speckle(leaf, v.color('pine2'), 0.3, variant)
    .speckle(leaf, v.color('umber'), 0.2 + (variant % 3) * 0.1, variant + 1);
}

export function teaBaskets(variant: number): Vox {
  const v = new Vox(17, 15, 12);
  const c = v.color('oak');
  const n = 1 + (variant % 2);
  for (let i = 0; i < n; i++) {
    const x = 5 + i * 7;
    const y = 5 + i * 4;
    v.cone(x, y, 0, 8, 3, 4.4, c).disc(x, y, 7, 3.4, v.color('leaf')).ball(x, y, 8, 3, 3, 2, v.color('leaf'));
  }
  return v.speckle(c, v.color('wood'), 0.35, variant).speckle(v.color('leaf'), v.color('lime'), 0.25, variant);
}
