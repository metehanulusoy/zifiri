import type { Color } from '../../data/palette.ts';
import { Vox } from '../vox.ts';
import {
  BACK,
  centred,
  doors,
  drawers,
  edgeOf,
  JARS,
  legs,
  loaf,
  pick,
  plate,
  shelving,
  stock,
  teapotOn,
  TINS,
} from './furniture-kit.ts';

const FRONTS: readonly Color[] = ['oak', 'bone', 'mint', 'sky'];
const TOPS: readonly Color[] = ['bone', 'steel', 'bone', 'ash'];

/** Lower cupboard with a worktop, one tile wide, so several stand in a row. */
function base(v: Vox, variant: number): { front: number; line: number } {
  const color = pick(FRONTS, variant >> 2);
  const front = v.color(color);
  const line = v.color(edgeOf(color));
  v.box(BACK, 0, 0, 10, 16, 1, v.color('soot'));
  v.box(BACK, 0, 1, 11, 16, 8, front);
  v.box(BACK, 0, 9, 13, 16, 2, v.color(pick(TOPS, variant >> 2)));
  return { front, line };
}

/** The lower two bits choose what stands on it, the next two the colour of the kitchen. */
export function kitchenUnit(variant: number): Vox {
  const v = new Vox(16, 16, 20);
  const { line } = base(v, variant);
  doors(v, 13, 0, 1, 16, 8, 2, line, v.color('steel'));
  switch (variant & 3) {
    case 0:
      stock(v, 4, 1, 15, 11, 3, 5, JARS, variant + 3, 0.9);
      break;
    case 1:
      v.box(7, 3, 11, 7, 10, 1, v.color('wood'));
      loaf(v, 9, 5, 12);
      v.box(9, 12, 12, 1, 4, 1, v.color('ash'));
      break;
    case 2:
      for (let k = 0; k < 3; k++) plate(v, 9, 5, 11 + k);
      v.box(5, 10, 11, 4, 4, 4, v.color('brick')).box(6, 11, 14, 2, 2, 1, 0);
      break;
    default:
      v.cone(8, 7, 11, 5, 4, 4, v.color('steel')).disc(8, 7, 15, 3, v.color('iron'));
      v.box(8, 2, 14, 1, 1, 1, v.color('soot')).box(8, 12, 14, 1, 1, 1, v.color('soot'));
  }
  return v;
}

export function kitchenDrawers(variant: number): Vox {
  const v = new Vox(16, 16, 19);
  const { line } = base(v, variant);
  drawers(v, 13, 0, 1, 16, 8, 3, line, v.color('steel'));
  if (variant & 1) {
    // Bread bin and a row of spice jars.
    v.pill(4, 2, 11, 7, 8, 5, v.color('wood')).box(10, 4, 13, 1, 4, 1, v.color('bark'));
    v.box(5, 12, 11, 2, 2, 3, v.color('red')).box(8, 12, 11, 2, 2, 3, v.color('mustard'));
  } else {
    v.box(5, 4, 11, 5, 5, 4, v.color('ash')).box(6, 5, 14, 3, 3, 1, v.color('iron'));
    v.box(6, 6, 15, 1, 1, 3, v.color('wood')).box(8, 5, 15, 1, 1, 2, v.color('oak'));
    v.box(9, 11, 11, 4, 3, 1, v.color('red'));
  }
  return v;
}

export function kitchenSink(variant: number): Vox {
  const v = new Vox(16, 16, 18);
  const { line } = base(v, variant);
  doors(v, 13, 0, 1, 16, 8, 2, line, v.color('steel'));
  v.box(5, 1, 9, 9, 8, 2, v.color('steel')).box(6, 2, 9, 7, 6, 2, 0).box(6, 2, 8, 7, 6, 1, v.color('iron'));
  v.box(4, 4, 11, 1, 1, 5, v.color('ash')).box(4, 4, 15, 4, 1, 1, v.color('ash'));
  if (variant & 1) {
    // Washing-up nobody came back to.
    plate(v, 9, 5, 10);
    plate(v, 9, 4, 11, 'olive');
    v.box(11, 6, 10, 2, 2, 3, v.color('red'));
  }
  // Dish rack.
  v.box(5, 10, 11, 8, 5, 1, v.color('ash'));
  for (let x = 6; x < 12; x += 2) v.box(x, 11, 12, 1, 3, 3, v.color(x === 8 ? 'sky' : 'snow'));
  return v;
}

/** White gas cooker with an oven and the teapot on top. */
export function stove(variant: number): Vox {
  const v = new Vox(16, 16, 20);
  const white = v.color(variant % 3 === 2 ? 'cream' : 'bone');
  v.box(BACK, 1, 0, 10, 14, 1, v.color('soot'));
  v.box(BACK, 0, 1, 12, 16, 9, white);
  v.box(BACK, 0, 10, 12, 16, 1, v.color('soot'));
  v.box(BACK, 0, 11, 1, 16, 4, white);
  for (const [x, y] of [
    [6, 3],
    [6, 11],
    [11, 3],
    [11, 11],
  ])
    v.pill(x - 1, y - 1, 11, 4, 4, 1, v.color('iron')).put(x, y, 11, v.color('coal'));
  v.box(14, 2, 2, 1, 12, 5, v.color('soot')).box(14, 3, 3, 1, 10, 3, v.color('glassd'));
  v.box(15, 3, 7, 1, 10, 1, v.color('steel'));
  for (let y = 2; y < 15; y += 3) v.put(15, y, 9, v.color('brick'));
  if (variant % 3 !== 1) teapotOn(v, 11, 11, 12, variant % 3 === 0 ? 'bone' : 'brick');
  if (variant % 3 === 1) v.pill(8, 2, 12, 6, 6, 2, v.color('iron')).box(9, 3, 13, 4, 4, 1, v.color('tile'));
  return v;
}

/** Wood-burning kitchen range with its pipe, still common in the mountains. */
export function range(variant: number): Vox {
  const v = new Vox(16, 16, 30);
  const c = v.color(variant % 2 ? 'iron' : 'tile2');
  const dark = v.color('soot');
  legs(v, 4, 1, 13, 14, 2, dark);
  v.box(BACK, 0, 2, 12, 16, 8, c);
  v.box(BACK, 0, 10, 13, 16, 1, dark);
  v.disc(10, 4, 10, 2.4, v.color('iron')).disc(10, 11, 10, 2.4, v.color('iron'));
  v.box(15, 1, 4, 1, 5, 4, dark).put(16, 5, 6, v.color('gold'));
  v.box(15, 7, 3, 1, 8, 6, v.color('steel')).box(15, 8, 4, 1, 6, 4, c).put(16, 13, 6, v.color('gold'));
  v.box(16, 0, 9, 1, 16, 1, v.color('gold'));
  v.box(4, 2, 11, 3, 3, 18, v.color('steel')).box(4, 2, 18, 3, 3, 1, v.color('iron'));
  teapotOn(v, 10, 11, 11, variant % 2 ? 'brick' : 'signblue');
  return v;
}

const FRIDGES: readonly Color[] = ['bone', 'cream', 'mint', 'snow'];

/** Variants 0..3 are closed, 4 and up stand open and empty-handed. */
export function fridge(variant: number): Vox {
  const open = variant >= 4;
  const v = new Vox(open ? 24 : 16, 16, 22);
  const color = pick(FRIDGES, variant);
  const c = v.color(color);
  const line = v.color(edgeOf(color));
  v.box(BACK, 1, 0, 10, 14, 1, v.color('soot'));
  v.box(BACK, 1, 1, 11, 14, 20, c);
  if (open) {
    v.box(5, 2, 2, 9, 12, 12, 0).box(4, 2, 2, 1, 12, 12, v.color('steel'));
    for (const z of [5, 9]) v.box(5, 2, z, 8, 12, 1, v.color('ash'));
    v.box(9, 4, 2, 3, 3, 3, v.color('leaf')).box(9, 9, 6, 2, 2, 3, v.color('red'));
    v.box(9, 4, 10, 4, 3, 2, v.color('mustard'));
    v.box(14, 14, 1, 9, 2, 14, c).box(15, 13, 5, 6, 1, 1, v.color('ash'));
    v.box(16, 13, 6, 2, 1, 3, v.color('signgreen'));
    v.box(14, 1, 15, 1, 14, 6, c);
  } else {
    v.box(14, 1, 1, 1, 14, 20, c).box(14, 1, 14, 1, 14, 1, line);
  }
  v.box(15, 3, 16, 1, 1, 4, v.color('steel'));
  if (!open) v.box(15, 3, 8, 1, 1, 5, v.color('steel'));
  if (!open && variant % 2 === 0) {
    // A drawing held by a magnet.
    v.box(15, 7, 7, 1, 5, 6, v.color('snow'));
    v.box(15, 8, 8, 1, 3, 1, v.color('leaf')).put(15, 9, 10, v.color('red')).put(15, 11, 12, v.color('mustard'));
  }
  if (variant % 2) v.pill(5, 4, 21, 6, 8, 1, v.color('wood'));
  return centred(v, 16);
}

/** Dresser: cupboards below, plates behind glass above. */
export function hutch(variant: number): Vox {
  const v = new Vox(16, 32, 25);
  const color = pick<Color>(['wood', 'oak', 'bark', 'cream'], variant);
  const c = v.color(color);
  const line = v.color(edgeOf(color));
  v.box(BACK, 1, 0, 11, 30, 9, c).box(BACK, 0, 9, 13, 32, 1, line);
  doors(v, 13, 1, 1, 30, 8, 3, line, v.color('gold'));
  v.box(BACK, 1, 10, 1, 30, 4, c).box(BACK, 1, 14, 7, 30, 10, c).box(BACK, 0, 23, 8, 32, 1, line);
  v.box(9, 2, 15, 1, 28, 8, v.color('glassd'));
  for (const y of [2, 11, 20, 29]) v.box(9, y, 15, 1, 1, 8, line);
  for (let y = 4; y < 29; y += 4)
    if (y % 9 !== 2)
      v.box(9, y, 16, 1, 3, 3, v.color(y % 8 === 4 ? 'sky' : 'snow')).box(9, y + 1, 20, 1, 1, 2, v.color('bone'));
  stock(v, 5, 3, 29, 10, 3, 3, ['bone', 'sky', 'rose', 'mint'], variant + 21, 0.6);
  return v;
}

/** Winter stores: pickles, tomato paste, jam. */
export function pantryShelf(variant: number): Vox {
  const v = new Vox(8, 32, 24);
  const boards = shelving(v, 32, 23, 3, variant % 2 ? 'wood' : 'oak');
  boards.forEach(({ z, room }, i) =>
    stock(v, 5, 2, 30, z, 3, room - 1, i === 0 ? TINS : JARS, variant * 7 + i, variant % 3 === 2 ? 0.45 : 0.9),
  );
  return v;
}
