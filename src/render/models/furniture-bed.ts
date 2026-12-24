import type { Color } from '../../data/palette.ts';
import { Vox } from '../vox.ts';
import { BACK, doors, drawers, edgeOf, heap, legs, pick } from './furniture-kit.ts';

const WOODS: readonly Color[] = ['wood', 'oak', 'bark', 'cream'];
const QUILTS: readonly [Color, Color][] = [
  ['brick', 'mustard'],
  ['signblue', 'bone'],
  ['moss', 'cream'],
  ['plum', 'rose'],
];

/** Patchwork of the hand-sewn quilts: squares in two tones with a light one here and there. */
function quilt(v: Vox, x0: number, y0: number, z: number, w: number, l: number, a: Color, b: Color): void {
  const ca = v.color(a);
  const cb = v.color(b);
  const ce = v.color(edgeOf(a));
  v.box(x0, y0, z, w, l, 1, ca);
  for (let y = 0; y < l; y++)
    for (let x = 0; x < w; x++) {
      const px = Math.floor(x / 4);
      const py = Math.floor(y / 4);
      if ((px + py) & 1) v.put(x0 + x, y0 + y, z, (px * 3 + py) % 4 === 1 ? cb : ce);
    }
}

function frame(l: number, wood: Color): Vox {
  const v = new Vox(32, l, 18);
  const c = v.color(wood);
  const e = v.color(edgeOf(wood));
  v.box(BACK, 0, 0, 2, l, 14, c)
    .box(BACK, 0, 13, 3, l, 1, e)
    .box(BACK + 2, 1, 7, 1, l - 2, 5, e);
  v.box(30, 0, 0, 2, l, 8, c).box(30, 0, 7, 2, l, 1, e);
  v.box(5, 0, 2, 25, 1, 3, c).box(5, l - 1, 2, 25, 1, 3, c);
  v.box(5, 1, 3, 25, l - 2, 3, v.color('bone'));
  return v;
}

/**
 * Bed with its head at the wall. The state is `variant % 4`: 0 made, 1 thrown open, 2 stripped,
 * 3 a folded blanket at the foot. `variant >> 2` picks quilt and wood.
 */
function sleeping(l: number, variant: number): Vox {
  const state = variant & 3;
  const [a, b] = pick(QUILTS, variant >> 2);
  const v = frame(l, pick(WOODS, variant >> 2));
  const heads = l > 20 ? [2, l / 2 + 1] : [2];
  const pw = l > 20 ? l / 2 - 3 : l - 4;
  const white = v.color('snow');
  const sheet = v.color('ash');
  for (const [i, y] of heads.entries()) {
    const slip = state === 1 && i === 0 ? 2 : 0;
    if (state === 2) v.pill(6 + i, y, 6, 6, pw, 2, v.color('cream'));
    else v.pill(6 + slip, y, 6, 6, pw, 3, white).box(8 + slip, y + 2, 8, 2, pw - 4, 1, sheet);
  }
  if (state === 0) {
    v.box(13, 0, 4, 17, l, 3, v.color(a));
    quilt(v, 13, 0, 6, 17, l, a, b);
    v.box(12, 0, 5, 3, l, 2, white);
  } else if (state === 1) {
    v.box(12, 1, 6, 18, l - 2, 1, white);
    for (let x = 14; x < 28; x += 3) v.box(x, 3 + (x % 4), 6, 1, l - 9, 1, sheet);
    heap(v, 17, l > 20 ? 12 : 5, 6, 14, l - (l > 20 ? 12 : 5), 5, a, variant + 3);
    v.box(18, l - 1, 1, 11, 1, 6, v.color(a)).box(21, l - 1, 1, 2, 1, 6, v.color(edgeOf(a)));
  } else if (state === 2) {
    for (let x = 14; x < 30; x += 5) v.box(x, 1, 5, 1, l - 2, 1, v.color('sky'));
    v.box(20, l >> 1, 5, 5, 4, 1, v.color('sand'));
  } else {
    v.box(12, 1, 6, 12, l - 2, 1, white);
    v.box(23, 1, 6, 6, l - 2, 3, v.color(a)).box(23, 1, 7, 6, l - 2, 1, v.color(b));
  }
  return v;
}

export function bed(variant: number): Vox {
  return sleeping(16, variant);
}

export function doubleBed(variant: number): Vox {
  return sleeping(32, variant);
}

/** Cot with bars, a small blanket and one toy left in it. */
export function crib(variant: number): Vox {
  const v = new Vox(16, 24, 15);
  const c = v.color(variant % 2 ? 'mint' : 'bone');
  const e = v.color(variant % 2 ? 'leaf' : 'ash');
  v.box(4, 1, 4, 11, 22, 2, v.color('snow'));
  for (const x of [BACK, 15]) {
    v.box(x, 0, 3, 1, 24, 1, e).box(x, 0, 11, 1, 24, 1, c);
    for (let y = 0; y < 24; y += 3) v.box(x, y, 3, 1, 1, 9, c);
  }
  for (const y of [0, 23]) v.box(BACK, y, 3, 13, 1, 10, c).box(BACK + 2, y, 5, 9, 1, 5, e);
  for (const [x, y] of [
    [BACK, 0],
    [15, 0],
    [BACK, 23],
    [15, 23],
  ])
    v.box(x, y, 0, 1, 1, 14, e);
  v.pill(5, 3, 6, 8, 5, 2, v.color('rose'));
  heap(v, 5, 10, 6, 9, 11, 3, 'sky', variant + 2);
  v.ball(9, 8, 8, 1.6, 1.6, 1.6, v.color('oak'));
  return v;
}

const TICKS: readonly [Color, Color][] = [
  ['bone', 'signblue'],
  ['cream', 'brick'],
  ['ash', 'moss'],
];

/** Floor mattress with a pillow and a cover; three of them side by side mean a family kept together. */
export function mattress(variant: number): Vox {
  const v = new Vox(29, 15, 7);
  const [tick, line] = pick(TICKS, variant);
  const c = v.color(tick);
  v.pill(0, 0, 0, 29, 15, 3, c);
  for (let y = 2; y < 15; y += 4) v.box(0, y, 2, 29, 1, 1, v.color(line));
  v.pill(2, 3, 3, 6, 9, 2, v.color('snow'));
  if (variant % 2 === 0) {
    v.box(11, 0, 3, 16, 15, 1, v.color(line)).box(10, 0, 3, 2, 15, 1, v.color('snow'));
    for (let x = 14; x < 27; x += 4) v.box(x, 0, 3, 1, 15, 1, c);
  } else heap(v, 12, 2, 3, 15, 13, 3, 'mustard', variant);
  return v;
}

/** Two doors, one with a mirror; 4 and up stand open with clothes on the rail. */
export function wardrobe(variant: number): Vox {
  const v = new Vox(16, 32, 28);
  const wood = pick(WOODS, variant);
  const c = v.color(wood);
  const e = v.color(edgeOf(wood));
  v.box(BACK, 1, 0, 10, 30, 1, v.color('soot'));
  v.box(BACK, 0, 1, 11, 32, 25, c).box(BACK, 0, 25, 12, 32, 2, e);
  if (variant < 4) {
    doors(v, 13, 0, 1, 32, 24, 3, e, v.color('gold'));
    v.box(13, 12, 5, 1, 8, 17, v.color('glass'));
    v.line(13, 13, 8, 13, 18, 14, v.color('bone')).line(13, 13, 14, 13, 17, 19, v.color('bone'));
    if (variant % 2) v.box(4, 4, 27, 8, 12, 1, v.color('wood')).box(5, 18, 27, 6, 9, 1, v.color('signblue'));
  } else {
    v.box(5, 1, 2, 9, 30, 22, 0).box(4, 1, 2, 1, 30, 22, e);
    v.box(8, 1, 21, 1, 30, 1, v.color('steel'));
    const coats: Color[] = ['jean', 'brick', 'cream', 'moss', 'plum', 'sand', 'navy'];
    coats.forEach((k, i) => {
      if (i === 3 && variant % 2) return;
      v.box(6, 2 + i * 4, 9 + (i % 3) * 2, 6, 3, 12 - (i % 3) * 2, v.color(k));
    });
    v.box(6, 4, 2, 6, 5, 3, v.color('bark')).box(6, 16, 2, 6, 10, 4, v.color('oak'));
  }
  return v;
}

/** Bedside cabinet: 0 lamp, 1 book and glasses, 2 pills and water, 3 alarm clock. */
export function nightstand(variant: number): Vox {
  const v = new Vox(16, 8, 21);
  const wood = pick(WOODS, variant >> 2);
  const c = v.color(wood);
  const e = v.color(edgeOf(wood));
  legs(v, 4, 0, 13, 7, 2, e, 1);
  v.box(BACK, 0, 2, 11, 8, 7, c).box(BACK, 0, 9, 12, 8, 1, e);
  drawers(v, 13, 0, 2, 8, 7, 2, e, v.color('gold'));
  switch (variant & 3) {
    case 0:
      v.box(8, 3, 10, 2, 2, 4, v.color('gold'))
        .pill(6, 1, 14, 6, 6, 5, v.color('cream'))
        .box(7, 2, 18, 4, 4, 1, v.color('sand'));
      break;
    case 1:
      v.box(6, 1, 10, 6, 5, 2, v.color('brick')).box(7, 2, 11, 5, 4, 1, v.color('bone'));
      break;
    case 2:
      v.box(6, 2, 10, 2, 2, 4, v.color('sky'))
        .box(10, 1, 10, 2, 2, 2, v.color('orange'))
        .box(10, 5, 10, 3, 2, 1, v.color('snow'));
      break;
    default:
      v.box(8, 2, 11, 2, 4, 4, v.color('red')).box(10, 3, 12, 1, 2, 2, v.color('snow')).box(8, 2, 10, 2, 1, 1, e);
      v.box(8, 5, 10, 2, 1, 1, e).box(9, 2, 15, 1, 1, 1, v.color('gold')).box(9, 5, 15, 1, 1, 1, v.color('gold'));
  }
  return v;
}

/** Chest of drawers with a standing mirror or with framed pictures; 2 and 3 have a drawer pulled out. */
export function chestDrawers(variant: number): Vox {
  const v = new Vox(16, 24, 25);
  const wood = pick(WOODS, variant >> 1);
  const c = v.color(wood);
  const e = v.color(edgeOf(wood));
  legs(v, 4, 0, 12, 23, 2, e, 1);
  v.box(BACK, 0, 2, 10, 24, 10, c).box(BACK, 0, 12, 11, 24, 1, e);
  drawers(v, 12, 0, 2, 24, 10, 3, e, v.color('gold'));
  if ((variant >> 1) % 2 === 1) {
    v.box(13, 1, 6, 3, 22, 3, c).box(13, 2, 8, 2, 20, 1, 0).box(13, 2, 7, 2, 20, 1, v.color('rose'));
    v.box(13, 7, 8, 2, 6, 1, v.color('snow'));
  }
  if (variant & 1) {
    v.box(BACK, 4, 13, 1, 16, 11, e).box(BACK + 1, 5, 14, 1, 14, 9, v.color('glass'));
    v.line(4, 7, 15, 4, 14, 21, v.color('bone'));
    v.box(9, 3, 13, 2, 2, 3, v.color('rose'))
      .box(9, 7, 13, 1, 1, 2, v.color('gold'))
      .box(8, 18, 13, 3, 3, 2, v.color('teal'));
  } else {
    for (const [y, h, k] of [
      [3, 6, 'sky'],
      [9, 5, 'sand'],
      [15, 7, 'mint'],
    ] as const)
      v.box(6, y, 13, 1, 5, h, v.color('gold'))
        .box(7, y + 1, 14, 1, 3, h - 2, v.color(k))
        .put(7, y + 2, 14, v.color('hair1'));
  }
  return v;
}
