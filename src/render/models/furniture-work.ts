import { hash2f } from '../../core/rng.ts';
import type { Color } from '../../data/palette.ts';
import { Vox } from '../vox.ts';
import { BACK, drawers, edgeOf, heap, legs, pick } from './furniture-kit.ts';

/** Work bench with a vice and a board of tools on the wall; the outline of one missing tool stays. */
export function toolBench(variant: number): Vox {
  const v = new Vox(16, 32, 27);
  legs(v, 3, 1, 13, 30, 8, v.color('bark'));
  v.box(4, 2, 3, 9, 28, 1, v.color('wood'))
    .box(BACK, 0, 8, 12, 32, 2, v.color('oak'))
    .box(BACK, 0, 8, 12, 32, 1, v.color('wood'));
  v.speckle(v.color('oak'), v.color('wood'), 0.12, 9 + variant);
  drawers(v, 13, 20, 4, 11, 4, 1, v.color('bark'), v.color('steel'));
  v.box(BACK, 1, 11, 1, 30, 15, v.color('wood')).box(BACK, 1, 25, 1, 30, 1, v.color('bark'));
  const s = v.color('ash');
  const x = BACK + 1;
  v.box(x, 4, 15, 1, 1, 8, v.color('oak')).box(x, 3, 22, 1, 4, 2, v.color('iron'));
  v.box(x, 9, 14, 1, 1, 9, s)
    .box(x, 8, 22, 1, 3, 2, s)
    .box(x, 13, 17, 1, 6, 5, s)
    .box(x, 19, 18, 1, 2, 3, v.color('red'));
  for (let i = 0; i < 4; i++) v.box(x, 23 + i * 2, 15 + i, 1, 1, 8 - i, v.color(i % 2 ? 'steel' : 'mustard'));
  v.box(11, 3, 10, 4, 5, 2, v.color('signblue'))
    .box(12, 3, 12, 3, 2, 3, v.color('steel'))
    .box(12, 6, 12, 3, 2, 3, v.color('steel'))
    .box(15, 5, 11, 1, 1, 1, s);
  const k = variant % 3;
  if (k === 0)
    v.box(6, 13, 10, 6, 8, 1, v.color('steel'))
      .box(8, 15, 11, 3, 4, 2, v.color('tile'))
      .box(7, 23, 10, 3, 5, 3, v.color('red'))
      .box(8, 24, 13, 1, 3, 1, v.color('soot'));
  else if (k === 1)
    v.box(5, 12, 10, 3, 12, 2, v.color('sand'))
      .box(10, 14, 10, 2, 7, 1, s)
      .box(10, 21, 10, 2, 3, 2, v.color('mustard'));
  else
    v.pill(6, 13, 10, 4, 4, 5, v.color('red'))
      .pill(7, 19, 10, 3, 3, 4, v.color('mustard'))
      .box(11, 23, 10, 3, 5, 1, v.color('signblue'));
  v.box(5, 4, 4, 6, 7, 4, v.color('red')).box(5, 13, 4, 6, 5, 3, v.color('oak'));
  return v;
}

/** Red roll cabinet; odd ones have a drawer open. */
export function toolChest(variant: number): Vox {
  const v = new Vox(18, 16, 21);
  const color = pick<Color>(['red', 'signblue', 'mustard'], variant >> 1);
  const c = v.color(color);
  for (const y of [1, 13]) v.box(5, y, 0, 2, 2, 2, v.color('coal')).box(11, y, 0, 2, 2, 2, v.color('coal'));
  v.box(BACK, 0, 2, 11, 16, 13, c).box(BACK, 0, 15, 12, 16, 1, v.color('soot'));
  drawers(v, 13, 0, 2, 16, 13, 4, v.color(edgeOf(color)), v.color('ash'));
  if (variant & 1)
    v.box(14, 1, 9, 4, 14, 3, c).box(14, 2, 10, 3, 12, 2, v.color('steel')).box(15, 4, 11, 1, 8, 1, v.color('ash'));
  v.box(4, 2, 16, 5, 8, 4, v.color('steel'))
    .box(6, 3, 20, 1, 6, 1, v.color('soot'))
    .box(10, 11, 16, 2, 4, 1, v.color('mustard'));
  return v;
}

export function lathe(variant: number): Vox {
  const v = new Vox(16, 32, 21);
  const c = v.color(variant % 2 ? 'teal' : 'signgreen');
  const s = v.color('ash');
  v.box(BACK, 1, 0, 11, 9, 9, c)
    .box(BACK, 22, 0, 11, 9, 9, c)
    .box(BACK, 1, 8, 12, 30, 2, v.color('steel'))
    .box(5, 1, 10, 7, 9, 9, c);
  v.box(12, 3, 13, 1, 2, 3, v.color('red'))
    .box(12, 6, 13, 1, 2, 3, v.color('soot'))
    .box(12, 4, 17, 1, 4, 1, v.color('snow'));
  v.box(6, 10, 12, 5, 2, 5, v.color('iron')).box(8, 12, 14, 1, 12, 1, s).box(7, 12, 13, 3, 7, 3, v.color('gold'));
  v.box(6, 24, 10, 5, 5, 6, c).box(8, 23, 14, 1, 1, 1, s).pill(9, 29, 12, 1, 1, 4, s);
  v.box(5, 16, 10, 8, 4, 2, v.color('iron')).box(12, 17, 12, 2, 2, 2, s).box(14, 16, 9, 1, 5, 1, v.color('red'));
  v.box(4, 11, 5, 9, 11, 1, v.color('iron'));
  for (let i = 0; i < 9; i++) v.put(5 + ((i * 5) % 8), 11 + ((i * 7) % 11), 6, v.color('ash'));
  return v;
}

/** Pillar drill. */
export function drill(variant: number): Vox {
  const v = new Vox(16, 16, 27);
  const c = v.color(variant % 2 ? 'signblue' : 'mustard');
  v.box(BACK, 2, 0, 11, 12, 2, v.color('iron')).pill(4, 6, 2, 4, 4, 22, v.color('ash'));
  v.box(5, 3, 9, 9, 10, 1, v.color('steel')).box(8, 5, 10, 4, 6, 2, v.color('tile2'));
  v.box(BACK, 4, 18, 11, 8, 6, c)
    .box(4, 5, 24, 7, 6, 2, v.color('soot'))
    .box(10, 7, 14, 2, 2, 4, v.color('steel'))
    .box(10, 7, 12, 1, 1, 2, v.color('ash'));
  v.line(12, 12, 20, 15, 15, 17, v.color('ash'))
    .put(15, 15, 16, v.color('red'))
    .box(14, 5, 20, 1, 2, 2, v.color('red'))
    .box(14, 8, 20, 1, 2, 2, v.color('leaf'));
  return v;
}

/** Engine block on a stand, half taken apart. */
export function engine(variant: number): Vox {
  const v = new Vox(16, 16, 19);
  const s = v.color('steel');
  v.box(2, 2, 0, 12, 1, 1, v.color('red'))
    .box(2, 13, 0, 12, 1, 1, v.color('red'))
    .box(7, 2, 0, 1, 12, 1, v.color('red'));
  v.box(4, 2, 1, 1, 1, 6, v.color('red'))
    .box(4, 13, 1, 1, 1, 6, v.color('red'))
    .box(11, 2, 1, 1, 1, 6, v.color('red'))
    .box(11, 13, 1, 1, 1, 6, v.color('red'));
  v.box(3, 3, 6, 10, 10, 6, s)
    .box(4, 3, 12, 8, 10, 2, v.color('iron'))
    .box(5, 4, 14, 6, 8, 1, v.color(variant % 2 ? 'signblue' : 'mustard'));
  for (let y = 4; y < 12; y += 2) v.box(13, y, 8, 1, 1, 3, v.color('ash')).put(7, y, 15, v.color('soot'));
  v.pill(2, 6, 7, 1, 4, 4, v.color('soot'))
    .box(5, 13, 9, 5, 2, 2, v.color('tile2'))
    .box(9, 5, 15, 2, 2, 2, v.color('gold'));
  v.disc(12, 12, 0, 2, v.color('coal'));
  return v;
}

/** Stack of worn tyres, one leaning. */
export function tyres(variant: number): Vox {
  const v = new Vox(16, 16, 17);
  const c = v.color('soot');
  const e = v.color('coal');
  const n = 3 + (variant % 2);
  for (let i = 0; i < n; i++) {
    const o = i % 2;
    v.disc(7 + o, 7, i * 4, 6.3, c)
      .disc(7 + o, 7, i * 4 + 1, 6.3, e)
      .disc(7 + o, 7, i * 4 + 2, 6.3, c);
    v.disc(7 + o, 7, i * 4 + 3, 5.4, e);
  }
  v.box(4, 4, n * 4 - 3, 8, 7, 3, 0).disc(7, 7, n * 4 - 4, 3, v.color('coal'));
  if (variant % 3 === 2) v.disc(7, 7, n * 4 - 3, 3, v.color('signblue'));
  return v;
}

/** Gas bottles chained to the wall. */
export function gasBottles(variant: number): Vox {
  const v = new Vox(8, 16, 20);
  const tones: Color[] = variant % 2 ? ['signblue', 'ash'] : ['orange', 'signgreen'];
  [0, 8].forEach((y, i) => {
    const c = v.color(tones[i]);
    v.pill(BACK, y + 1, 0, 5, 6, 13, c)
      .pill(4, y + 2, 13, 3, 4, 2, c)
      .box(5, y + 3, 15, 1, 2, 2, v.color('gold'))
      .box(4, y + 3, 17, 3, 2, 1, v.color('soot'));
    v.box(7, y + 3, 7, 1, 2, 3, v.color('snow'));
  });
  v.box(7, 0, 10, 1, 16, 1, v.color('ash'));
  return v;
}

/** Tank on feet with a level pipe, a cap and a hose. */
export function fuelTank(variant: number): Vox {
  const v = new Vox(16, 32, 19);
  const c = v.color(variant % 2 ? 'red' : 'mustard');
  const e = v.color(variant % 2 ? 'brick' : 'wood');
  for (const y of [4, 26]) v.box(4, y, 0, 8, 2, 4, v.color('iron'));
  for (let y = 1; y < 31; y++) {
    const cap = y === 1 || y === 30 ? 1 : 0;
    v.box(2 + cap, y, 6 + cap, 12 - cap * 2, 1, 6 - cap * 2, c).box(4, y, 4 + cap, 8, 1, 10 - cap * 2, c);
    if (y === 9 || y === 22) v.box(2, y, 6, 12, 1, 6, e).box(4, y, 4, 8, 1, 10, e);
  }
  v.box(7, 14, 14, 3, 3, 2, v.color('steel'))
    .box(6, 13, 16, 5, 5, 1, v.color('soot'))
    .box(14, 27, 5, 1, 1, 7, v.color('sky'));
  v.box(14, 13, 7, 1, 6, 5, v.color('snow')).box(14, 15, 8, 1, 2, 3, v.color('red'));
  v.box(13, 4, 3, 2, 2, 2, v.color('gold'))
    .line(14, 5, 3, 15, 12, 0, v.color('coal'))
    .line(15, 12, 0, 12, 20, 0, v.color('coal'));
  return v;
}

/** Tall steel rack with boxes, cans and crates, deep enough for big things. */
export function rack(variant: number): Vox {
  const v = new Vox(16, 32, 27);
  const s = v.color('signblue');
  for (const x of [BACK, 13]) for (const y of [0, 15, 31]) v.box(x, y, 0, 1, 1, 26, s);
  for (let i = 0; i < 3; i++) {
    const z = 2 + i * 8;
    v.box(BACK, 0, z, 11, 32, 1, v.color('orange')).box(BACK, 1, z, 11, 30, 1, v.color('steel'));
    for (let y = 1; y < 27;) {
      const q = hash2f(y, i, variant + 6);
      const l = 5 + Math.floor(hash2f(y, i, variant + 7) * 4);
      if (y + l > 31) break;
      if (q < 0.5) {
        const h = 4 + Math.floor(q * 6);
        v.box(5, y, z + 1, 8, l, h, v.color('oak'))
          .box(5, y + (l >> 1), z + 1, 8, 1, h, v.color('sand'))
          .box(5, y, z + h, 8, l, 1, v.color('sand'))
          .box(12, y + 1, z + 2, 1, 2, 1, v.color('snow'));
      } else if (q < 0.7)
        v.pill(7, y, z + 1, 5, 5, 6, v.color(q < 0.6 ? 'red' : 'signgreen')).pill(
          8,
          y + 1,
          z + 6,
          3,
          3,
          1,
          v.color('ash'),
        );
      else if (q < 0.85)
        v.box(4, y, z + 1, 9, l, 3, v.color('soot')).box(12, y + 1, z + 2, 1, l - 2, 1, v.color('steel'));
      y += l + 1;
    }
  }
  return v;
}

/** Cardboard boxes, one torn open. */
export function cartons(variant: number): Vox {
  const v = new Vox(16, 16, 20);
  const c = v.color('oak');
  const tape = v.color('sand');
  const box = (x: number, y: number, z: number, w: number, l: number, h: number): void => {
    v.box(x, y, z, w, l, h, c)
      .box(x, y + (l >> 1), z, w, 1, h, tape)
      .box(x, y, z + h - 1, w, l, 1, tape)
      .box(x, y + (l >> 1), z + h - 1, w, 1, 1, c);
  };
  box(2, 1, 0, 12, 14, 8);
  v.box(13, 3, 2, 1, 4, 2, v.color('snow')).box(13, 9, 2, 1, 3, 3, v.color('brick'));
  if (variant % 3 === 0) box(3, 2, 8, 9, 9, 6);
  else if (variant % 3 === 1) {
    box(3, 5, 8, 9, 9, 6);
    v.box(4, 6, 12, 7, 7, 2, v.color('wood'))
      .box(5, 7, 12, 2, 2, 3, v.color('red'))
      .box(8, 9, 12, 2, 2, 2, v.color('sky'))
      .box(12, 5, 13, 2, 9, 1, tape);
  } else {
    box(3, 1, 8, 10, 7, 5);
    box(4, 9, 8, 7, 6, 4);
    box(4, 2, 13, 7, 5, 4);
  }
  return v;
}

const SACKS: readonly [Color, Color][] = [
  ['bone', 'signblue'],
  ['sand', 'brick'],
  ['cream', 'signgreen'],
];

/** Sacks of flour or animal feed, piled crosswise. */
export function sacks(variant: number): Vox {
  const v = new Vox(16, 16, 16);
  const [a, b] = pick(SACKS, variant);
  const c = v.color(a);
  const e = v.color(edgeOf(a));
  const sack = (x: number, y: number, z: number, w: number, l: number): void => {
    v.pill(x, y, z, w, l, 4, c).box(x + 1, y + 1, z + 4, w - 2, l - 2, 1, c);
    if (w > l) v.box(x + 3, y + 1, z + 4, w - 6, l - 2, 1, v.color(b)).box(x, y + 1, z + 1, 1, l - 2, 1, e);
    else
      v.box(x + 1, y + 3, z + 4, w - 2, l - 6, 1, v.color(b)).box(x + w - 1, y + 3, z + 1, 1, l - 6, 2, v.color(b));
  };
  sack(1, 1, 0, 7, 14);
  sack(8, 1, 0, 7, 14);
  sack(1, 1, 5, 14, 7);
  if (variant % 2) sack(1, 8, 5, 14, 7);
  sack(3, 2, variant % 2 ? 10 : 9, 7, 11);
  if (variant % 3 === 2) heap(v, 9, 9, 0, 7, 7, 2, 'snow', 3);
  return v;
}
