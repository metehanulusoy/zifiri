import { hash2f } from '../../core/rng.ts';
import type { Color } from '../../data/palette.ts';
import { Vox } from '../vox.ts';
import { BOOKS, edgeOf, pick, plate, stub, teaGlass } from './furniture-kit.ts';

const SHOES: readonly Color[] = ['bark', 'soot', 'brick', 'rose', 'signblue', 'olive'];

/** Pairs taken off at the door: 0 a grown-up and a child, 1 slippers, 2 rubber boots, 3 one pair askew. */
export function shoes(variant: number): Vox {
  const v = new Vox(12, 14, 6);
  const pair = (x: number, y: number, l: number, c: Color, askew: number): void => {
    const k = v.color(c);
    for (const [dy, dx] of [
      [0, 0],
      [3, askew],
    ])
      v.box(x + dx, y + dy, 0, l, 2, 2, k)
        .box(x + dx, y + dy, 1, 2, 2, 1, v.color('ink'))
        .box(x + dx + l - 1, y + dy, 1, 1, 2, 1, 0);
  };
  if (variant % 4 === 2) {
    for (const y of [2, 7])
      v.pill(3, y, 0, 6, 4, 2, v.color('signgreen'))
        .box(3, y, 0, 3, 4, 5, v.color('signgreen'))
        .box(4, y + 1, 4, 1, 2, 1, v.color('ink'))
        .box(3, y, 3, 3, 4, 1, v.color('mustard'));
    return v;
  }
  pair(3, 1, 6, pick(SHOES, variant * 2 + 1), variant % 4 === 3 ? 2 : 0);
  if (variant % 4 !== 3) pair(4, 8, variant % 4 === 0 ? 4 : 6, pick(SHOES, variant * 2 + 3), 1);
  return v;
}

/** Sheet with writing and the pen beside it: 0 half written, 1 crumpled beside it, 2 folded twice. */
export function letter(variant: number): Vox {
  const v = new Vox(9, 11, 3);
  const p = v.color('snow');
  const ink = v.color('blue');
  if (variant % 3 === 2)
    return v.box(2, 2, 0, 5, 6, 1, p).box(2, 2, 1, 5, 3, 1, v.color('bone')).box(4, 2, 1, 1, 3, 1, v.color('ash'));
  v.box(1, 1, 0, 7, 6, 1, p);
  for (const [x, l] of [
    [2, 4],
    [4, 4],
    [6, 2],
  ])
    v.box(x, 2, 0, 1, l, 1, ink);
  v.line(2, 9, 0, 7, 8, 0, v.color('soot'));
  if (variant % 3 === 1) v.box(2, 8, 0, 3, 3, 2, p).put(3, 9, 2, v.color('ash'));
  return v;
}

/** The credit book of a shop, open at the last page, with the pencil on a string. */
export function ledger(variant: number): Vox {
  const v = new Vox(11, 15, 4);
  v.box(1, 1, 0, 8, 12, 1, v.color('brick2'))
    .box(1, 1, 1, 7, 6, 1, v.color('snow'))
    .box(1, 7, 1, 7, 6, 1, v.color('bone'));
  v.box(1, 6, 1, 7, 1, 1, v.color('ash'));
  for (let i = 0; i < 3; i++) {
    v.box(2 + i * 2, 2, 1, 1, 3 - ((i + variant) % 2), 1, v.color('blue'));
    if (i < 2) v.box(2 + i * 2, 8, 1, 1, 3, 1, v.color('blue'));
  }
  // The last name is crossed out in red.
  v.box(6, 8, 1, 1, 4, 1, v.color('red'))
    .line(9, 3, 1, 10, 12, 1, v.color('mustard'))
    .put(10, 13, 1, v.color('ink'));
  return v;
}

export function books(variant: number): Vox {
  const v = new Vox(9, 9, 9);
  const n = 2 + (variant % 3);
  for (let i = 0; i < n; i++) {
    const x = 1 + Math.floor(hash2f(i, variant, 2) * 2);
    const y = 1 + Math.floor(hash2f(i, variant, 3) * 2);
    const c = pick(BOOKS, i * 3 + variant);
    v.box(x, y, i * 2, 5, 7, 2, v.color(c))
      .box(x + 4, y + 1, i * 2, 1, 5, 1, v.color('snow'))
      .box(x, y + 6, i * 2, 4, 1, 1, v.color('bone'));
  }
  return v;
}

/** Three to five stubs on saucers. */
export function candles(variant: number): Vox {
  const v = new Vox(12, 12, 7);
  stub(v, 3, 3, 0, 3 - (variant % 2));
  stub(v, 8, 4, 0, 1);
  stub(v, 5, 8, 0, 2);
  if (variant % 3) stub(v, 9, 9, 0, 1 + (variant % 2));
  return v;
}

const SETS: readonly [Color, Color][] = [
  ['wood', 'sand'],
  ['signblue', 'ash'],
  ['brick', 'bone'],
];

export function radioSet(variant: number): Vox {
  const v = new Vox(7, 13, 16);
  const [a, b] = pick(SETS, variant);
  const c = v.color(a);
  v.box(1, 1, 0, 5, 11, 7, c)
    .box(5, 2, 1, 1, 6, 5, v.color(b))
    .box(5, 9, 4, 1, 2, 2, v.color('gold'))
    .box(5, 9, 1, 1, 2, 2, v.color('bone'));
  for (let y = 3; y < 7; y += 2) v.box(5, y, 1, 1, 1, 5, v.color(edgeOf(a)));
  v.box(2, 2, 7, 3, 9, 1, v.color(edgeOf(a))).line(2, 10, 8, 2, 12, 15, v.color('ash'));
  return v;
}

/** Tray with a small pot and two glasses. */
export function teapot(variant: number): Vox {
  const v = new Vox(13, 13, 8);
  v.pill(1, 1, 0, 11, 11, 1, v.color('gold')).pill(2, 2, 0, 9, 9, 1, v.color('mustard'));
  const c = v.color(pick<Color>(['bone', 'brick', 'signblue'], variant));
  v.pill(2, 2, 1, 5, 5, 4, c).box(7, 4, 2, 2, 1, 1, c).put(8, 4, 3, c).box(4, 4, 5, 1, 1, 1, v.color('soot'));
  teaGlass(v, 9, 8, 1);
  teaGlass(v, 5, 9, 1, false);
  return v;
}

export function vase(variant: number): Vox {
  const v = new Vox(9, 9, 13);
  const dry = variant % 3 === 2;
  v.pill(2, 2, 0, 5, 5, 4, v.color(pick<Color>(['signblue', 'teal', 'bone'], variant))).box(
    3,
    3,
    4,
    3,
    3,
    1,
    v.color('ink'),
  );
  for (let i = 0; i < 7; i++) {
    const x = 1 + Math.floor(hash2f(i, variant, 6) * 7);
    const y = 1 + Math.floor(hash2f(i, variant, 7) * 7);
    const z = 7 + Math.floor(hash2f(i, variant, 8) * 4);
    v.line(4, 4, 5, x, y, z, v.color(dry ? 'olive' : 'leaf')).box(
      x,
      y,
      z + 1,
      2,
      1,
      1,
      v.color(dry ? 'bark' : pick<Color>(['red', 'mustard', 'rose'], variant + (i & 1))),
    );
  }
  return v;
}

/** Plates left on the table; 1 with crumbs, 2 stacked, 3 a tin and a spoon. */
export function dishes(variant: number): Vox {
  const v = new Vox(14, 14, 7);
  switch (variant % 4) {
    case 2:
      for (let i = 0; i < 3; i++) plate(v, 5, 6, i);
      v.pill(9, 8, 0, 4, 4, 3, v.color('sky')).box(10, 9, 2, 2, 2, 1, 0);
      break;
    case 3:
      v.pill(3, 3, 0, 4, 4, 5, v.color('brick'))
        .pill(3, 3, 4, 4, 4, 1, v.color('ash'))
        .line(9, 4, 0, 11, 10, 0, v.color('ash'))
        .box(6, 9, 0, 2, 2, 4, v.color('sky'));
      break;
    default:
      plate(v, 4, 4, 0, variant % 4 ? 'oak' : 'moss');
      plate(v, 9, 9, 0, variant % 4 ? undefined : 'tile');
      v.line(10, 2, 0, 11, 6, 0, v.color('ash')).box(3, 9, 0, 2, 2, 3, v.color('sky'));
  }
  return v;
}

/** Backgammon board, open, dice still lying in it. */
export function gameBoard(_variant: number): Vox {
  const v = new Vox(12, 13, 4);
  v.box(0, 0, 0, 12, 13, 2, v.color('tile2'))
    .box(1, 1, 1, 10, 5, 1, v.color('sand'))
    .box(1, 7, 1, 10, 5, 1, v.color('sand'));
  for (let y = 1; y < 12; y += 2)
    if (y !== 6)
      v.box(1, y, 1, 4, 1, 1, v.color('brick')).box(7, y + (y === 11 ? 0 : 0), 1, 4, 1, 1, v.color('soot'));
  for (const [x, y, c] of [
    [2, 2, 'snow'],
    [2, 3, 'snow'],
    [8, 4, 'ink'],
    [3, 9, 'ink'],
    [9, 9, 'snow'],
    [9, 10, 'ink'],
  ] as const)
    v.put(x, y, 2, v.color(c));
  v.put(5, 3, 2, v.color('snow')).put(6, 4, 2, v.color('snow'));
  return v;
}

/** Birthday cake with six candles that were never lit. */
export function cake(_variant: number): Vox {
  const v = new Vox(13, 13, 9);
  v.disc(6, 6, 0, 6, v.color('ash'))
    .cone(6, 6, 1, 4, 5, 5, v.color('cream'))
    .cone(6, 6, 2, 1, 5.2, 5.2, v.color('tile'))
    .disc(6, 6, 4, 5, v.color('snow'));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    v.box(
      Math.round(6 + Math.cos(a) * 3),
      Math.round(6 + Math.sin(a) * 3),
      5,
      1,
      1,
      3,
      v.color(i % 2 ? 'sky' : 'red'),
    );
  }
  return v.box(6, 6, 5, 1, 1, 1, v.color('red'));
}

/** A child's drawing on the floor with crayons around it: a house, a sun, four figures. */
export function drawing(variant: number): Vox {
  const v = new Vox(14, 17, 2);
  const p = v.color('snow');
  v.box(1, 1, 0, 11, 13, 1, p);
  if (variant % 2 === 0) {
    v.box(6, 3, 0, 4, 4, 1, v.color('brick'))
      .line(6, 2, 0, 4, 5, 0, v.color('tile2'))
      .line(6, 7, 0, 4, 5, 0, v.color('tile2'));
    v.box(2, 11, 0, 2, 2, 1, v.color('mustard')).box(10, 2, 0, 1, 11, 1, v.color('leaf'));
    for (const [y, x, c] of [
      [8, 7, 'signblue'],
      [10, 7, 'red'],
      [12, 8, 'mustard'],
    ] as const)
      v.box(x, y, 0, 10 - x, 1, 1, v.color(c));
  } else {
    // The lights in the sky everybody talked about.
    v.box(1, 1, 0, 6, 13, 1, v.color('navy'));
    for (const [x, y] of [
      [2, 3],
      [4, 6],
      [2, 9],
      [5, 11],
    ])
      v.box(x, y, 0, 2, 1, 1, v.color('acid'));
    v.box(8, 5, 0, 3, 4, 1, v.color('brick')).box(10, 1, 0, 1, 13, 1, v.color('pine3'));
  }
  v.box(12, 5, 0, 1, 3, 1, v.color('red'))
    .box(12, 10, 0, 1, 3, 1, v.color('blue'))
    .box(4, 15, 0, 3, 1, 1, v.color('mustard'))
    .box(9, 15, 0, 2, 1, 1, v.color('leaf'));
  return v;
}

/** Loose papers on the floor. */
export function papers(variant: number): Vox {
  const v = new Vox(18, 18, 1);
  for (let i = 0; i < 4 + (variant % 3); i++) {
    const x = Math.floor(hash2f(i, variant, 2) * 12);
    const y = Math.floor(hash2f(i, variant, 3) * 12);
    const turn = hash2f(i, variant, 4) < 0.5;
    v.box(x, y, 0, turn ? 5 : 4, turn ? 4 : 5, 1, v.color(i % 3 ? 'snow' : 'bone'));
    v.box(x + 1, y + 1, 0, 1, turn ? 2 : 3, 1, v.color('ash')).box(x + 3, y + 1, 0, 1, 2, 1, v.color('ash'));
  }
  return v;
}

export function teddy(variant: number): Vox {
  const v = new Vox(8, 9, 9);
  const c = v.color(variant % 2 ? 'sand' : 'oak');
  v.pill(1, 2, 0, 4, 5, 4, c)
    .box(4, 1, 0, 3, 2, 2, c)
    .box(4, 6, 0, 3, 2, 2, c)
    .box(2, 1, 2, 2, 1, 2, c)
    .box(2, 7, 2, 2, 1, 2, c);
  v.pill(1, 2, 4, 4, 5, 4, c)
    .box(2, 2, 8, 1, 1, 1, c)
    .box(2, 6, 8, 1, 1, 1, c)
    .box(5, 4, 5, 1, 1, 1, v.color('cream'))
    .put(4, 3, 6, v.color('ink'))
    .put(4, 5, 6, v.color('ink'))
    .box(4, 3, 3, 1, 3, 1, v.color('red'));
  return v;
}

export function ball(variant: number): Vox {
  const v = new Vox(8, 8, 7);
  const [a, b] = pick<readonly [Color, Color]>(
    [
      ['red', 'bone'],
      ['orange', 'signblue'],
    ],
    variant,
  );
  v.ball(3.5, 3.5, 3, 3.2, 3.2, 3.2, v.color(a));
  return v.paint((c, x, y) => ((x + y) % 5 < 2 ? v.color(b) : c));
}

/** Suitcase: 0 packed and strapped, 1 open with folded clothes and a framed photograph on top. */
export function suitcase(variant: number): Vox {
  const v = new Vox(17, 15, 13);
  const color = pick<Color>(['bark', 'signblue', 'brick2'], variant >> 1);
  const c = v.color(color);
  if (variant % 2 === 0) {
    v.pill(2, 1, 0, 5, 13, 10, c).box(2, 4, 0, 5, 1, 10, v.color('gold')).box(2, 10, 0, 5, 1, 10, v.color('gold'));
    v.box(4, 5, 10, 1, 5, 2, v.color('soot')).box(4, 6, 10, 1, 3, 1, 0).box(6, 6, 6, 1, 3, 2, v.color('snow'));
    v.box(8, 3, 0, 5, 9, 4, v.color('mustard')).box(8, 3, 4, 5, 9, 1, v.color('tile'));
    return v;
  }
  v.box(4, 1, 0, 9, 13, 4, c)
    .box(5, 2, 1, 7, 11, 3, 0)
    .box(3, 1, 3, 1, 13, 9, c)
    .box(4, 2, 4, 1, 11, 7, v.color('sand'));
  v.box(5, 2, 1, 7, 4, 3, v.color('signblue'))
    .box(5, 6, 1, 7, 4, 2, v.color('cream'))
    .box(5, 10, 1, 7, 3, 3, v.color('rose'));
  v.box(6, 6, 3, 4, 4, 1, v.color('gold')).box(7, 7, 3, 2, 2, 1, v.color('hair1'));
  return v;
}

/** Bucket and mop, or a pan under a dripping roof. */
export function bucket(variant: number): Vox {
  const v = new Vox(11, 11, 21);
  const c = v.color(variant % 2 ? 'steel' : 'signblue');
  v.cone(5, 5, 0, 7, 3, 4, c).disc(5, 5, 6, 3, v.color('water'));
  if (variant % 3 === 0) v.line(5, 5, 4, 1, 2, 19, v.color('oak')).box(4, 4, 6, 3, 3, 2, v.color('bone'));
  return v;
}

/** Hammer and a line of nails beside boards that were never put up. */
export function hammer(_variant: number): Vox {
  const v = new Vox(16, 14, 4);
  v.box(1, 1, 0, 14, 3, 2, v.color('oak'))
    .box(3, 5, 0, 13, 3, 1, v.color('wood'))
    .box(4, 5, 0, 1, 3, 1, v.color('bark'));
  v.box(4, 10, 0, 8, 1, 1, v.color('sand')).box(11, 9, 0, 2, 4, 2, v.color('iron'));
  for (let i = 0; i < 4; i++) v.box(2 + i * 3, 12 + (i & 1), 0, 2, 1, 1, v.color('ash'));
  return v;
}
