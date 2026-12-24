import { hash2f } from '../../core/rng.ts';
import type { Color } from '../../data/palette.ts';
import { Vox } from '../vox.ts';
import { edgeOf, JARS, pick, stock, teaGlass } from './furniture-kit.ts';

/** Sizes along the wall and up; the prop stands with its back on the wall's face at the given z. */

/** Tear-off calendar that stops at the fourth: a red band, a big black 4. */
export function calendar(variant: number): Vox {
  const v = new Vox(3, 11, 14);
  v.box(0, 0, 0, 1, 11, 14, v.color(pick<Color>(['signgreen', 'signblue', 'brick'], variant)));
  v.box(1, 1, 1, 1, 9, 9, v.color('snow'))
    .box(1, 1, 10, 1, 9, 3, v.color('red'))
    .box(1, 1, 1, 1, 9, 1, v.color('ash'));
  // Drawn mirrored on purpose: seen from the room, y runs from right to left. Upright strokes are two
  // voxels wide, a single one can fall between two pixels when the wall is seen at an angle.
  const k = v.color('ink');
  v.box(1, 3, 2, 1, 2, 7, k).box(1, 2, 4, 1, 7, 1, k).box(1, 7, 4, 1, 2, 5, k);
  return v;
}

/** Wall clock; every clock in the valley stopped at the same minute. */
export function clockWall(variant: number): Vox {
  const v = new Vox(3, 11, 11);
  const rim = v.color(pick<Color>(['wood', 'signblue', 'steel'], variant));
  for (let y = 0; y < 11; y++)
    for (let z = 0; z < 11; z++) {
      const r = Math.hypot(y - 5, z - 5);
      if (r <= 5.3) v.put(0, y, z, rim).put(1, y, z, r > 4.2 ? rim : v.color('snow'));
    }
  v.line(1, 5, 5, 1, 3, 7, v.color('ink')).line(1, 5, 5, 1, 5, 9, v.color('ink')).put(1, 5, 5, v.color('red'));
  return v;
}

/** Framed pictures: 0 a wedding, 1 tea hills, 2 the sea with a boat, 3 a family of five. */
export function picture(variant: number): Vox {
  const k = variant % 4;
  const l = k === 1 || k === 2 ? 14 : 10;
  const v = new Vox(3, l, 12);
  v.box(0, 0, 0, 2, l, 12, v.color(k % 2 ? 'gold' : 'bark')).box(
    1,
    1,
    1,
    1,
    l - 2,
    10,
    v.color(k === 0 ? 'cream' : 'sky'),
  );
  if (k === 0)
    v.box(1, 3, 1, 1, 2, 6, v.color('snow'))
      .box(1, 6, 1, 1, 2, 6, v.color('soot'))
      .box(1, 3, 7, 1, 2, 2, v.color('skin2'))
      .box(1, 6, 7, 1, 2, 2, v.color('skin2'));
  else if (k === 1) {
    for (let y = 1; y < l - 1; y++) {
      const h = 3 + Math.round(2 + Math.sin(y * 0.55) * 2);
      v.box(1, y, 1, 1, 1, h, v.color(y % 3 ? 'pine3' : 'leaf'));
    }
    v.box(1, 3, 9, 1, 2, 2, v.color('mustard'));
  } else if (k === 2)
    v.box(1, 1, 1, 1, l - 2, 4, v.color('blue'))
      .box(1, 5, 4, 1, 5, 2, v.color('red'))
      .box(1, 7, 6, 1, 1, 4, v.color('wood'))
      .box(1, 8, 6, 1, 2, 3, v.color('snow'));
  else
    for (let i = 0; i < 4; i++)
      v.box(
        1,
        1 + i * 2,
        1,
        1,
        2,
        4 + (i % 2) * 2,
        v.color(pick<Color>(['jean', 'brick', 'mustard', 'signgreen'], i)),
      ).box(1, 1 + i * 2, 5 + (i % 2) * 2, 1, 1, 2, v.color('skin2'));
  return v;
}

export function mirror(variant: number): Vox {
  const v = new Vox(3, 10, 15);
  v.box(0, 0, 0, 2, 10, 15, v.color(variant % 2 ? 'gold' : 'wood')).box(1, 1, 1, 1, 8, 13, v.color('glass'));
  v.line(1, 2, 3, 1, 7, 10, v.color('sky')).line(1, 2, 6, 1, 5, 11, v.color('bone'));
  return v;
}

const PINNED: readonly (readonly [number, number, number, number])[] = [
  [2, 8, 4, 5],
  [3, 2, 5, 4],
  [8, 7, 5, 6],
  [10, 2, 3, 4],
  [15, 9, 4, 4],
  [15, 3, 6, 4],
  [20, 9, 3, 5],
];

/** Cork board: lists, a map, a missing-person sheet, red thread. */
export function noticeBoard(variant: number): Vox {
  const v = new Vox(3, 26, 16);
  v.box(0, 0, 0, 2, 26, 16, v.color('wood')).box(1, 1, 1, 1, 24, 14, v.color('oak'));
  const tones: Color[] = ['snow', 'cream', 'sky', 'snow', 'mint', 'bone', 'coral'];
  PINNED.forEach(([y, z, l, h], i) => {
    if ((i + variant) % 4 === 3) return;
    v.box(1, y, z, 1, l, h, v.color(tones[(i + variant) % 7])).box(1, y + 1, z + 1, 1, l - 2, 1, v.color('steel'));
    v.put(1, y + (l >> 1), z + h - 1, v.color('red'));
  });
  if (variant % 2) v.line(2, 4, 12, 2, 17, 12, v.color('red')).line(2, 17, 12, 2, 12, 5, v.color('red'));
  return v;
}

/** Days scratched into the plaster in fives, then nothing. */
export function tally(variant: number): Vox {
  const n = 3 + (variant % 2);
  const v = new Vox(2, n * 10 + 1, 11);
  v.box(0, 0, 0, 1, n * 10 + 1, 11, v.color('bone'))
    .box(0, 0, 0, 1, 1, 2, 0)
    .box(0, n * 10 - 1, 9, 1, 2, 2, 0);
  const c = v.color('soot');
  for (let i = 0; i < n; i++) {
    const y = n * 10 - 2 - i * 10;
    const count = i === n - 1 ? 2 : 4;
    for (let k = 0; k < count; k++) v.box(0, y - k * 2, 2, 1, 1, 7, c);
    if (count === 4) v.line(0, y + 1, 3, 0, y - 7, 8, c);
  }
  return v;
}

/** Row of children's pictures on a string. */
export function kidsArt(variant: number): Vox {
  const v = new Vox(2, 28, 11);
  v.box(0, 0, 10, 1, 28, 1, v.color('oak'));
  const skies: Color[] = ['sky', 'cream', 'rose', 'mint'];
  for (let i = 0; i < 4; i++) {
    const y = 1 + i * 7;
    const z = 1 + ((i + variant) % 2);
    v.box(0, y, z, 1, 6, 8, v.color('snow'))
      .box(0, y, z + 3, 1, 6, 5, v.color(pick(skies, i + variant)))
      .box(0, y, z, 1, 6, 2, v.color('leaf'));
    if (i % 2) v.box(0, y + 2, z + 2, 1, 3, 3, v.color('brick')).put(0, y + 3, z + 5, v.color('tile2'));
    else
      v.box(0, y + 1, z + 2, 1, 1, 3, v.color('signblue'))
        .box(0, y + 3, z + 2, 1, 1, 3, v.color('red'))
        .box(0, y + 4, z + 6, 1, 1, 1, v.color('mustard'));
  }
  return v;
}

export function antlers(variant: number): Vox {
  const v = new Vox(9, 18, 14);
  const h = v.color('bone');
  v.pill(0, 6, 0, 2, 6, 6, v.color('bark'))
    .box(2, 8, 1, 3, 2, 3, v.color('oak'))
    .put(5, 8, 1, v.color('ink'))
    .put(5, 9, 1, v.color('ink'));
  for (const s of [-1, 1]) {
    const y0 = s < 0 ? 7 : 10;
    v.line(3, y0, 4, 4, y0 + s * 5, 9, h)
      .line(4, y0 + s * 5, 9, 4, y0 + s * 6, 13, h)
      .line(4, y0 + s * 3, 7, 6, y0 + s * 3, 11, h)
      .line(4, y0 + s * 5, 9, 7, y0 + s * 7, 10, h);
  }
  if (variant % 2) v.box(3, 7, 5, 1, 4, 1, v.color('red'));
  return v;
}

/** Hotel key board; a few hooks are empty. */
export function keyBoard(variant: number): Vox {
  const v = new Vox(3, 22, 14);
  v.box(0, 0, 0, 1, 22, 14, v.color('bark'))
    .box(0, 0, 13, 2, 22, 1, v.color('gold'))
    .box(0, 0, 0, 2, 22, 1, v.color('gold'));
  for (let r = 0; r < 3; r++)
    for (let i = 0; i < 5; i++) {
      const y = 2 + i * 4;
      const z = 2 + r * 4;
      v.put(1, y, z + 2, v.color('gold'));
      if (hash2f(i, r, variant + 3) < 0.6)
        v.box(1, y, z, 1, 2, 2, v.color(pick<Color>(['red', 'mustard', 'bone'], r)));
    }
  return v;
}

/** Shelf on brackets with jars, a clock or cups. */
export function wallShelf(variant: number): Vox {
  const v = new Vox(6, 26, 10);
  const wood: Color = variant % 2 ? 'oak' : 'wood';
  v.box(0, 0, 2, 5, 26, 1, v.color(wood))
    .box(0, 3, 0, 3, 1, 2, v.color(edgeOf(wood)))
    .box(0, 22, 0, 3, 1, 2, v.color(edgeOf(wood)));
  if (variant % 3 === 0) stock(v, 1, 1, 25, 3, 3, 5, JARS, variant + 2, 0.85);
  else if (variant % 3 === 1) {
    for (let y = 3; y < 13; y += 4) teaGlass(v, 2, y, 3, false);
    v.box(1, 15, 3, 3, 8, 5, v.color('bark'))
      .box(3, 17, 4, 1, 4, 3, v.color('snow'))
      .put(3, 18, 5, v.color('ink'))
      .put(3, 19, 5, v.color('ink'));
  } else {
    for (let y = 2; y < 14; y += 3)
      v.box(1, y, 3, 2, 2, 5 - (y % 2), v.color(pick<Color>(['signblue', 'brick', 'moss'], y)));
    v.pill(1, 17, 3, 4, 4, 3, v.color('tile'))
      .box(1, 16, 6, 4, 6, 2, v.color('leaf'))
      .box(4, 17, 3, 1, 1, 3, v.color('leaf'));
  }
  return v;
}

/** Red box with a glass front: hose and an axe. 1 is smashed and empty. */
export function fireBox(variant: number): Vox {
  const v = new Vox(6, 16, 17);
  v.box(0, 0, 0, 5, 16, 17, v.color('red'))
    .box(4, 1, 1, 1, 14, 15, v.color('brick'))
    .box(2, 2, 2, 3, 12, 13, 0)
    .box(1, 2, 2, 1, 12, 13, v.color('soot'));
  if (variant % 2 === 0)
    v.pill(2, 3, 3, 2, 6, 6, v.color('bone'))
      .box(3, 5, 5, 1, 2, 2, v.color('soot'))
      .box(2, 11, 3, 1, 1, 10, v.color('oak'))
      .box(2, 9, 10, 2, 4, 3, v.color('ash'))
      .line(4, 3, 9, 4, 8, 14, v.color('sky'));
  else for (let y = 2; y < 14; y++) v.box(4, y, 2, 1, 1, 1 + Math.floor(hash2f(y, 1, 4) * 4), v.color('glass'));
  return v;
}

/** Curtain-like drying line of the attic and the mountain huts: corn, peppers, bundles of herbs. */
export function dryingLine(variant: number): Vox {
  const v = new Vox(4, 28, 13);
  v.box(1, 0, 12, 1, 28, 1, v.color('oak'));
  for (let i = 0; i < 7; i++) {
    const y = 1 + i * 4;
    const k = (i + variant) % 3;
    if (k === 0) v.box(1, y, 5, 2, 2, 7, v.color('mustard')).box(1, y, 10, 2, 2, 2, v.color('leaf'));
    else if (k === 1)
      for (let z = 3; z < 12; z += 2) v.box(1, y + (z % 4 === 3 ? 0 : 1), z, 2, 2, 2, v.color('red'));
    else v.box(1, y, 6, 2, 3, 4, v.color('moss')).box(1, y + 1, 10, 1, 1, 2, v.color('olive'));
  }
  return v;
}
