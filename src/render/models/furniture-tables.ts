import type { Color } from '../../data/palette.ts';
import { Vox } from '../vox.ts';
import { edgeOf, legs, loaf, pick, plate, stub, teaGlass, teapotOn, tipped } from './furniture-kit.ts';

const WOODS: readonly Color[] = ['wood', 'oak', 'bark'];

/** Table top with an edge in a darker tone, standing on four legs. Things go on top at z = h. */
function table(w: number, l: number, m: number, h: number, wood: Color): Vox {
  const v = new Vox(w, l, h + 13);
  const c = v.color(wood);
  legs(v, m + 1, m + 1, w - m - 2, l - m - 2, h - 2, v.color(edgeOf(wood)));
  v.box(m, m, h - 2, w - m * 2, l - m * 2, 2, c);
  v.box(m, m, h - 2, w - m * 2, l - m * 2, 1, v.color(edgeOf(wood)));
  return v.speckle(c, v.color(edgeOf(wood)), 0.06, w + l);
}

/** Cloth over the top that hangs down a little on every side; `check` paints it in squares. */
function cloth(v: Vox, m: number, h: number, a: Color, b: Color, check: number): void {
  const ca = v.color(a);
  const cb = v.color(b);
  const w = v.w - m * 2;
  const l = v.l - m * 2;
  v.box(m, m, h - 4, w, l, 4, ca);
  v.box(m + 1, m + 1, h - 4, w - 2, l - 2, 3, 0);
  for (let y = 0; y < l; y++)
    for (let x = 0; x < w; x++) {
      const rim = x === 0 || y === 0 || x === w - 1 || y === l - 1;
      const on = check > 0 && ((Math.floor(x / check) + Math.floor(y / check)) & 1) === 0;
      if (on) v.put(m + x, m + y, h - 1, cb);
      if (rim && check === 0) v.put(m + x, m + y, h - 4, cb);
      if (rim && check > 0 && on) v.box(m + x, m + y, h - 4, 1, 1, 4, cb);
    }
  legs(v, m + 1, m + 1, v.w - m - 2, v.l - m - 2, h - 4, v.color('bark'));
}

function vase(v: Vox, x: number, y: number, z: number, flower: Color): void {
  v.box(x - 1, y - 1, z, 3, 3, 3, v.color('signblue')).put(x, y, z + 3, v.color('leaf'));
  v.put(x - 1, y, z + 4, v.color(flower))
    .put(x + 1, y + 1, z + 4, v.color(flower))
    .put(x, y - 1, z + 5, v.color(flower));
  v.put(x, y, z + 4, v.color('leaf'));
}

/**
 * Family table, 24 x 24. 0 lace and a vase, 1 laid for four, 2 breakfast that nobody finished,
 * 3 newspaper and glasses, 4 a birthday cake, 5 a radio among candle stubs.
 */
export function diningTable(variant: number): Vox {
  const h = 9;
  const v = table(24, 24, 1, h, pick(WOODS, variant >> 3));
  const k = variant & 7;
  if (k === 0) {
    v.pill(6, 6, h, 12, 12, 1, v.color('bone'));
    for (let i = 6; i < 18; i += 2)
      v.put(i, 6, h, 0)
        .put(i + 1, 17, h, 0)
        .put(6, i + 1, h, 0)
        .put(17, i, h, 0);
    vase(v, 12, 12, h + 1, 'red');
  } else if (k === 1) {
    cloth(v, 1, h, 'bone', 'red', 0);
    for (const [x, y] of [
      [12, 4],
      [12, 19],
      [4, 12],
      [19, 12],
    ])
      plate(v, x, y, h);
    v.pill(9, 9, h, 6, 6, 4, v.color('steel')).pill(10, 10, h + 3, 4, 4, 1, v.color('tile'));
    for (const [x, y] of [
      [7, 6],
      [17, 17],
      [6, 17],
      [17, 7],
    ])
      v.box(x, y, h, 1, 1, 3, v.color('sky'));
    loaf(v, 16, 9, h + 1);
  } else if (k === 2) {
    cloth(v, 1, h, 'bone', 'sky', 3);
    teapotOn(v, 8, 8, h, 'brick');
    for (const [x, y] of [
      [14, 4],
      [18, 11],
      [6, 17],
    ])
      teaGlass(v, x, y, h, x !== 14);
    plate(v, 13, 13, h, 'moss');
    plate(v, 13, 19, h, 'cream');
    plate(v, 19, 17, h, 'red');
    loaf(v, 17, 4, h, 'x');
  } else if (k === 3) {
    v.box(4, 5, h, 7, 10, 1, v.color('bone')).box(5, 6, h, 1, 8, 1, v.color('iron'));
    v.box(7, 6, h, 1, 8, 1, v.color('ash')).box(9, 6, h, 1, 5, 1, v.color('ash'));
    v.box(8, 16, h, 1, 2, 1, v.color('soot'))
      .box(8, 19, h, 1, 2, 1, v.color('soot'))
      .put(8, 18, h, v.color('gold'));
    teaGlass(v, 16, 8, h);
    v.box(15, 15, h, 4, 4, 2, v.color('mustard')).box(16, 16, h + 1, 2, 2, 1, v.color('red'));
  } else if (k === 4) {
    cloth(v, 1, h, 'rose', 'snow', 0);
    v.cone(12, 12, h, 4, 5, 5, v.color('cream')).cone(12, 12, h + 2, 1, 5, 5, v.color('red'));
    for (const [x, y] of [
      [10, 10],
      [14, 10],
      [12, 12],
      [10, 14],
      [14, 14],
      [12, 9],
    ])
      v.box(x, y, h + 4, 1, 1, 2, v.color(x === 12 ? 'sky' : 'snow'));
    for (const [x, y, c] of [
      [4, 4, 'mustard'],
      [19, 5, 'teal'],
      [4, 18, 'red'],
      [19, 19, 'blue'],
    ] as const)
      v.box(x, y, h, 2, 2, 2, v.color(c)).put(x, y, h + 2, v.color(c));
  } else {
    v.pill(8, 7, h, 6, 11, 7, v.color('wood')).box(13, 8, h + 1, 1, 5, 5, v.color('sand'));
    v.box(13, 14, h + 3, 1, 2, 2, v.color('gold')).box(10, 16, h + 7, 1, 1, 6, v.color('ash'));
    for (const [x, y, t] of [
      [4, 4, 2],
      [18, 4, 1],
      [19, 12, 3],
      [18, 19, 1],
      [4, 19, 2],
      [16, 8, 1],
    ])
      stub(v, x, y, h, t);
  }
  return v;
}

/**
 * One-tile table. 0 oilcloth and a glass, 1 two plates, 2 book and spectacles, 3 bare, 4 tea for two,
 * 5 backgammon, 6 candle stubs, 7 a phone.
 */
export function smallTable(variant: number): Vox {
  const h = 9;
  const v = table(16, 16, 1, h, pick(WOODS, variant >> 3));
  switch (variant & 7) {
    case 0:
      cloth(v, 1, h, 'bone', 'signgreen', 2);
      v.box(6, 9, h, 2, 2, 4, v.color('sky')).box(9, 5, h, 3, 3, 2, v.color('brick'));
      break;
    case 1:
      plate(v, 5, 8, h, 'oak');
      plate(v, 11, 8, h);
      v.box(8, 3, h, 1, 1, 3, v.color('sky')).box(7, 12, h, 1, 1, 3, v.color('sky'));
      break;
    case 2:
      v.box(4, 4, h, 5, 7, 2, v.color('signblue')).box(5, 5, h + 1, 4, 6, 1, v.color('bone'));
      v.box(11, 9, h, 1, 2, 1, v.color('soot')).box(11, 12, h, 1, 1, 1, v.color('soot'));
      break;
    case 3:
      break;
    case 4:
      v.pill(3, 3, h, 10, 10, 1, v.color('ash'));
      teaGlass(v, 5, 6, h);
      teaGlass(v, 10, 9, h, false);
      v.box(9, 4, h, 3, 3, 2, v.color('snow')).put(10, 5, h + 2, v.color('bone'));
      break;
    case 5:
      v.box(3, 3, h, 10, 7, 1, v.color('tile2')).box(4, 4, h + 1, 8, 5, 1, v.color('sand'));
      for (let y = 4; y < 9; y += 2)
        v.box(4, y, h + 1, 3, 1, 1, v.color('brick')).box(9, y, h + 1, 3, 1, 1, v.color('soot'));
      v.put(6, 5, h + 2, v.color('snow'))
        .put(10, 7, h + 2, v.color('ink'))
        .put(8, 6, h + 2, v.color('snow'));
      teaGlass(v, 5, 12, h);
      teaGlass(v, 11, 12, h);
      break;
    case 6:
      stub(v, 5, 5, h, 2);
      stub(v, 11, 6, h, 1);
      stub(v, 7, 11, h, 3);
      break;
    default:
      v.pill(4, 5, h, 6, 7, 2, v.color('brick')).box(5, 7, h + 2, 4, 3, 1, v.color('bone'));
      v.box(5, 3, h + 3, 3, 11, 1, v.color('soot'))
        .box(5, 3, h + 2, 3, 2, 1, v.color('soot'))
        .box(5, 12, h + 2, 3, 2, 1, v.color('soot'));
  }
  return v;
}

/** Long table: 0 white cloth and four places, 1 mess tins, 2 maps and pencils, 3 bare, 4 check cloth. */
export function longTable(variant: number): Vox {
  const h = 9;
  const v = table(16, 32, 1, h, pick(WOODS, variant >> 3));
  const k = variant & 7;
  if (k === 0 || k === 4) {
    cloth(v, 1, h, 'bone', k === 0 ? 'sand' : 'red', k === 0 ? 0 : 3);
    for (const y of [8, 23]) {
      plate(v, 4, y, h);
      plate(v, 11, y, h);
    }
    v.box(7, 15, h, 2, 2, 4, v.color('sky'))
      .box(7, 12, h, 2, 2, 2, v.color('snow'))
      .box(7, 18, h, 2, 2, 2, v.color('red'));
  } else if (k === 1) {
    for (const [x, y] of [
      [3, 5],
      [10, 13],
      [3, 21],
      [10, 25],
    ])
      v.pill(x, y, h, 4, 4, 2, v.color('steel')).box(
        x + 1,
        y + 1,
        h + 1,
        2,
        2,
        1,
        v.color(y === 13 ? 'tile' : 'iron'),
      );
    v.cone(8, 18, h, 5, 3, 3, v.color('ash')).disc(8, 18, h + 4, 2, v.color('iron'));
  } else if (k === 2) {
    v.box(3, 4, h, 10, 16, 1, v.color('sand'))
      .box(4, 6, h, 8, 1, 1, v.color('leaf'))
      .box(6, 8, h, 1, 9, 1, v.color('blue'));
    v.box(8, 12, h, 3, 1, 1, v.color('red')).box(10, 15, h, 1, 3, 1, v.color('red'));
    v.box(4, 23, h, 5, 6, 1, v.color('snow'))
      .box(10, 24, h, 1, 4, 1, v.color('red'))
      .box(6, 25, h + 1, 2, 2, 3, v.color('signgreen'));
  }
  return v;
}

/** Low table in front of the sofa: 0 tray with tea, 1 newspaper, 2 knitting, 3 candle stubs. */
export function coffeeTable(variant: number): Vox {
  const h = 6;
  const v = table(16, 16, 1, h, pick<Color>(['oak', 'wood', 'bark'], variant >> 2));
  switch (variant & 3) {
    case 0:
      v.pill(3, 3, h, 10, 10, 1, v.color('gold')).pill(4, 4, h, 8, 8, 1, v.color('mustard'));
      teaGlass(v, 6, 6, h + 1);
      teaGlass(v, 10, 9, h + 1);
      break;
    case 1:
      v.box(3, 4, h, 6, 9, 1, v.color('bone'))
        .box(4, 5, h, 1, 7, 1, v.color('iron'))
        .box(6, 5, h, 1, 7, 1, v.color('ash'));
      v.box(11, 9, h, 2, 2, 3, v.color('sky'));
      break;
    case 2:
      v.ball(6, 6, h + 1.5, 2.6, 2.6, 2.4, v.color('red')).line(8, 7, h + 1, 13, 11, h + 1, v.color('ash'));
      v.box(8, 9, h, 5, 4, 1, v.color('red')).line(7, 10, h + 1, 13, 8, h + 2, v.color('ash'));
      break;
    default:
      stub(v, 5, 6, h, 2);
      stub(v, 10, 10, h, 1);
      v.box(9, 3, h, 3, 3, 1, v.color('snow'));
  }
  return v;
}

const SEATS: readonly [Color, Color][] = [
  ['oak', 'red'],
  ['wood', 'signgreen'],
  ['bark', 'mustard'],
  ['mint', 'bone'],
];

/** Kitchen chair, seat towards +x. Odd variants carry a cushion. */
export function chair(variant: number): Vox {
  const [wood, soft] = pick(SEATS, variant >> 1);
  const v = new Vox(12, 11, 16);
  const c = v.color(wood);
  const e = v.color(edgeOf(wood));
  legs(v, 2, 1, 9, 9, 5, e, 1);
  v.box(1, 1, 5, 9, 9, 2, c);
  v.box(1, 1, 7, 1, 1, 8, e).box(1, 9, 7, 1, 1, 8, e);
  v.box(1, 1, 12, 1, 9, 3, c).box(1, 1, 9, 1, 9, 1, c);
  if (variant & 1) v.box(3, 2, 7, 6, 7, 1, v.color(soft));
  return v;
}

export function chairFallen(variant: number): Vox {
  return tipped(chair(variant));
}

/** Little straw stool of the tea houses. */
export function stool(variant: number): Vox {
  const v = new Vox(9, 9, 8);
  const wood = pick<Color>(['bark', 'signgreen', 'brick', 'signblue'], variant);
  legs(v, 1, 1, 7, 7, 5, v.color(wood), 1);
  v.box(1, 1, 4, 7, 7, 1, v.color(wood)).box(1, 1, 5, 7, 7, 1, v.color('sand'));
  for (let i = 2; i < 7; i += 2) v.box(i, 2, 5, 1, 5, 1, v.color('oak'));
  return v;
}

export function officeChair(variant: number): Vox {
  const v = new Vox(13, 13, 17);
  const c = v.color(pick<Color>(['signblue', 'soot', 'brick2'], variant));
  const m = v.color('iron');
  v.box(2, 6, 0, 9, 1, 1, m).box(6, 2, 0, 1, 9, 1, m).box(6, 6, 1, 1, 1, 4, m);
  v.pill(2, 2, 5, 9, 9, 2, c);
  v.box(1, 5, 7, 1, 3, 2, m).pill(1, 2, 8, 2, 9, 7, c);
  v.box(4, 1, 8, 5, 1, 1, m).box(4, 11, 8, 5, 1, 1, m).box(5, 1, 6, 1, 1, 2, m).box(5, 11, 6, 1, 1, 2, m);
  return v;
}
