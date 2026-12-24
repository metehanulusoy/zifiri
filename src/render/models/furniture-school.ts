import { hash2f } from '../../core/rng.ts';
import type { Color } from '../../data/palette.ts';
import { Vox } from '../vox.ts';
import { BACK, drawers, edgeOf, pick, teaGlass } from './furniture-kit.ts';

/**
 * Desk, the chair stands at +x. 0 papers and a lamp, 1 an old computer, 2 typewriter, 3 files and a
 * phone, 4 a letter that stops in the middle, 5 stamps and a tea glass gone cold.
 */
export function desk(variant: number): Vox {
  const v = new Vox(16, 32, 24);
  const wood = pick<Color>(['wood', 'bark', 'oak'], variant >> 3);
  const c = v.color(wood);
  const e = v.color(edgeOf(wood));
  v.box(3, 1, 0, 11, 9, 8, c).box(3, 28, 0, 11, 3, 8, c).box(3, 1, 1, 1, 30, 7, e);
  drawers(v, 13, 1, 0, 9, 8, 3, e, v.color('gold'));
  v.box(1, 0, 8, 14, 32, 2, c).box(1, 0, 8, 14, 32, 1, e).box(5, 9, 9, 9, 13, 1, v.color('signgreen'));
  const paper = v.color('snow');
  const ink = v.color('iron');
  switch (variant & 7) {
    case 1:
      v.box(2, 11, 10, 7, 9, 1, v.color('ash'))
        .box(2, 10, 11, 7, 11, 8, v.color('bone'))
        .box(9, 11, 12, 1, 9, 6, v.color('soot'))
        .box(9, 12, 13, 1, 5, 3, v.color('glassd'));
      v.box(11, 11, 10, 3, 9, 1, v.color('bone'))
        .box(12, 12, 10, 1, 7, 1, v.color('ash'))
        .box(12, 22, 10, 2, 2, 1, v.color('ash'));
      v.box(3, 2, 10, 6, 5, 3, paper).box(3, 2, 12, 6, 5, 1, v.color('ash'));
      break;
    case 2:
      v.box(5, 11, 10, 7, 9, 2, v.color('signgreen'))
        .box(4, 11, 12, 3, 9, 2, v.color('soot'))
        .box(4, 13, 14, 1, 5, 5, paper)
        .box(4, 14, 16, 1, 3, 1, ink);
      for (let y = 12; y < 19; y += 2)
        v.box(9, y, 12, 1, 1, 1, v.color('bone')).box(11, y, 12, 1, 1, 1, v.color('bone'));
      v.box(4, 24, 10, 7, 5, 2, paper).box(5, 25, 11, 5, 1, 1, ink);
      break;
    case 3:
      for (let i = 0; i < 4; i++)
        v.box(
          3,
          2 + i * 2,
          10,
          7,
          2,
          6 + (i % 2),
          v.color(pick<Color>(['brick', 'signblue', 'moss', 'mustard'], i)),
        ).box(9, 2 + i * 2, 12, 1, 1, 2, paper);
      v.pill(5, 24, 10, 6, 6, 2, v.color('soot'))
        .box(6, 23, 13, 3, 8, 1, v.color('soot'))
        .box(6, 23, 12, 3, 2, 1, v.color('soot'))
        .box(6, 29, 12, 3, 2, 1, v.color('soot'));
      v.box(7, 12, 10, 6, 5, 1, paper).box(8, 13, 10, 1, 3, 1, ink).box(10, 13, 10, 1, 3, 1, ink);
      break;
    case 4:
      v.box(6, 12, 10, 7, 6, 1, paper);
      for (const x of [7, 9]) v.box(x, 13, 10, 1, 4, 1, ink);
      v.box(11, 13, 10, 1, 2, 1, ink).line(11, 16, 11, 13, 20, 11, v.color('signblue'));
      v.box(4, 21, 10, 3, 3, 3, v.color('navy'))
        .box(4, 5, 10, 6, 4, 1, paper)
        .box(6, 6, 11, 2, 2, 1, v.color('brick'));
      v.box(4, 27, 10, 1, 4, 5, v.color('gold')).box(5, 28, 11, 1, 2, 3, v.color('sky'));
      break;
    case 5:
      v.box(4, 3, 10, 5, 4, 1, v.color('blue'))
        .box(5, 9, 10, 2, 2, 3, v.color('bark'))
        .box(5, 12, 10, 2, 2, 3, v.color('bark'))
        .box(8, 24, 10, 5, 5, 3, paper);
      teaGlass(v, 6, 20, 10);
      v.box(8, 13, 10, 5, 4, 1, paper).box(9, 14, 10, 1, 2, 1, v.color('brick'));
      break;
    default:
      v.box(6, 12, 10, 6, 7, 1, paper).box(7, 13, 10, 1, 5, 1, ink).box(9, 13, 10, 1, 4, 1, ink);
      v.box(3, 3, 10, 4, 4, 1, v.color('soot'))
        .line(4, 5, 11, 4, 5, 17, v.color('gold'))
        .line(4, 5, 17, 9, 8, 19, v.color('gold'))
        .pill(7, 6, 16, 5, 5, 2, v.color('signgreen'));
      v.box(4, 23, 10, 6, 7, 2, v.color('sand'))
        .box(5, 24, 12, 5, 5, 1, paper)
        .box(4, 19, 10, 2, 2, 4, v.color('brick'))
        .put(4, 19, 14, v.color('mustard'));
  }
  return v;
}

/** Steel cabinet: 0 shut, 1 one drawer pulled out and searched. */
export function fileCabinet(variant: number): Vox {
  const v = new Vox(16, 16, 26);
  const color = pick<Color>(['bin', 'steel', 'olive'], variant >> 1);
  const c = v.color(color);
  v.box(BACK, 1, 0, 9, 14, 20, c).box(BACK, 1, 20, 10, 14, 1, v.color(edgeOf(color)));
  drawers(v, 11, 1, 0, 14, 20, 4, v.color('soot'), v.color('ash'));
  for (let i = 0; i < 4; i++) v.box(12, 6, 3 + i * 5, 1, 4, 1, v.color('snow'));
  if (variant & 1) {
    v.box(12, 1, 10, 4, 14, 5, c)
      .box(12, 2, 11, 3, 12, 4, 0)
      .box(12, 2, 11, 3, 9, 3, v.color('sand'))
      .box(13, 3, 11, 1, 9, 5, v.color('snow'));
    v.box(5, 3, 21, 6, 5, 2, v.color('snow'));
  } else v.box(4, 3, 21, 6, 8, 4, v.color('oak')).box(6, 4, 21, 5, 6, 3, v.color('snow'));
  return v;
}

/** School bench for one, seat behind it (at -x), lid towards +x; the board is at -x's other side. */
export function schoolDesk(variant: number): Vox {
  const v = new Vox(16, 16, 15);
  const m = v.color('signgreen');
  const top = v.color('oak');
  for (const y of [2, 13])
    v.box(1, y, 0, 13, 1, 1, m).box(12, y, 1, 1, 1, 7, m).box(3, y, 1, 1, 1, 4, m).box(1, y, 5, 1, 1, 7, m);
  v.box(9, 1, 8, 6, 14, 2, top).box(9, 1, 8, 6, 14, 1, v.color('wood')).box(10, 2, 6, 4, 12, 1, v.color('wood'));
  v.box(1, 2, 5, 6, 12, 1, top).box(1, 2, 10, 1, 12, 3, top);
  const k = variant & 3;
  if (k === 0)
    v.box(10, 4, 10, 4, 6, 1, v.color('snow'))
      .box(11, 5, 10, 1, 4, 1, v.color('blue'))
      .box(11, 11, 10, 3, 1, 1, v.color('red'));
  if (k === 1) v.box(10, 3, 10, 4, 5, 2, v.color('signblue')).box(10, 9, 10, 4, 4, 1, v.color('mustard'));
  if (k === 2)
    v.box(12, 11, 10, 2, 2, 3, v.color('teal'))
      .put(12, 11, 13, v.color('red'))
      .put(13, 12, 13, v.color('mustard'))
      .box(10, 3, 10, 3, 4, 1, v.color('snow'));
  return v;
}

const BAGS: readonly [Color, Color][] = [
  ['red', 'bone'],
  ['signblue', 'mustard'],
  ['rose', 'plum'],
  ['leaf', 'cream'],
];

/** A school bag with straps, a pocket and a tag. */
export function bagModel(variant: number): Vox {
  const v = new Vox(7, 9, 10);
  const [a, b] = pick(BAGS, variant);
  const c = v.color(a);
  v.pill(1, 0, 0, 5, 9, 9, c)
    .box(2, 1, 9, 3, 7, 1, c)
    .box(5, 1, 1, 2, 7, 4, v.color(edgeOf(a)))
    .box(6, 2, 4, 1, 5, 1, v.color(b));
  v.box(5, 1, 6, 1, 7, 1, v.color(b))
    .box(0, 2, 1, 1, 1, 8, v.color('soot'))
    .box(0, 6, 1, 1, 1, 8, v.color('soot'))
    .box(3, 4, 9, 1, 1, 1, v.color('soot'));
  return v;
}

export function schoolDeskBag(variant: number): Vox {
  const v = new Vox(20, 16, 16);
  v.stamp(schoolDesk(variant + 1), 2, 0, 0);
  // On the seat, exactly as it was left when the buses were called.
  return v.stamp(bagModel(variant), 3, 4, 6);
}

/** Board on the wall with chalk writing, a sponge and a ledge: 0 the bus notice, 1 sums, 2 letters. */
export function blackboard(variant: number): Vox {
  const v = new Vox(8, 48, 28);
  v.box(BACK, 0, 8, 1, 48, 18, v.color('oak')).box(BACK + 1, 1, 9, 1, 46, 16, v.color('bin'));
  v.box(BACK + 1, 2, 7, 3, 44, 1, v.color('wood'))
    .box(5, 6, 8, 2, 4, 2, v.color('sand'))
    .box(5, 14, 8, 1, 2, 1, v.color('snow'))
    .box(5, 18, 8, 1, 1, 1, v.color('rose'));
  const chalk = v.color('snow');
  const x = BACK + 1;
  const words = (z: number, y0: number, y1: number, seed: number): void => {
    for (let y = y0; y < y1; y++)
      if (hash2f(y, z, seed) < 0.72 && y % 5 !== 4)
        v.box(x, y, z + (hash2f(y, z, seed + 1) < 0.4 ? 1 : 0), 1, 1, hash2f(y, z, seed + 2) < 0.4 ? 2 : 1, chalk);
  };
  if (variant % 3 === 0) {
    words(20, 5, 43, 4);
    words(16, 5, 34, 8);
    v.box(x, 5, 12, 1, 24, 1, v.color('mustard')).box(x, 36, 12, 1, 6, 1, v.color('rose'));
  } else if (variant % 3 === 1) {
    for (let i = 0; i < 4; i++) words(21 - i * 3, 5, 19, i * 3);
    v.box(x, 24, 11, 1, 1, 13, chalk);
    for (let i = 0; i < 3; i++) words(20 - i * 4, 28, 43, i + 30);
  } else {
    // The alphabet strip and a sun somebody drew.
    for (let y = 4; y < 44; y += 4) v.box(x, y, 21, 1, 2, 3, v.color(y % 8 ? 'mustard' : 'snow'));
    words(14, 5, 26, 60);
    for (let i = 0; i < 12; i++)
      v.put(
        x,
        35 + Math.round(Math.cos(i * 0.52) * 4),
        14 + Math.round(Math.sin(i * 0.52) * 4),
        v.color('mustard'),
      );
    v.box(x, 34, 13, 1, 3, 3, v.color('mustard'));
  }
  return v;
}

/** Four steel lockers; `variant & 3` tells which one hangs open. */
export function lockers(variant: number): Vox {
  const v = new Vox(12, 32, 26);
  const color = pick<Color>(['signblue', 'signgreen', 'steel', 'mustard'], variant >> 2);
  const c = v.color(color);
  const e = v.color(edgeOf(color));
  v.box(5, 0, 0, 5, 32, 25, c).box(5, 0, 24, 5, 32, 1, e).box(5, 0, 0, 5, 32, 1, v.color('coal'));
  for (let i = 0; i < 4; i++) {
    const y = i * 8;
    v.box(9, y, 1, 1, 1, 23, e);
    for (let k = 0; k < 3; k++) v.box(9, y + 2, 18 + k * 2, 1, 4, 1, e);
    v.box(10, y + 6, 10, 1, 1, 3, v.color('ash'));
    if (i !== (variant & 3)) continue;
    v.box(6, y + 1, 2, 4, 6, 21, 0)
      .box(5, y + 1, 2, 1, 6, 21, v.color('soot'))
      .box(6, y + 1, 16, 3, 6, 1, e);
    v.box(6, y + 2, 7, 3, 4, 9, v.color('orange'))
      .box(6, y + 2, 2, 3, 3, 2, v.color('bark'))
      .box(10, y + 7, 1, 2, 1, 23, c);
  }
  return new Vox(16, 32, 26).stamp(v, 2, 0, 0);
}

/** Globe for the teacher's desk. */
export function globe(_variant: number): Vox {
  const v = new Vox(9, 9, 12);
  v.pill(2, 2, 0, 5, 5, 1, v.color('bark')).box(4, 4, 1, 1, 1, 2, v.color('gold'));
  v.ball(4, 4, 6.5, 3.6, 3.6, 3.6, v.color('blue'));
  v.paint((c, x, y, z) =>
    z > 2 && c === v.color('blue') && hash2f(x >> 1, (y >> 1) + (z >> 1) * 7, 5) < 0.42 ? v.color('leaf') : c,
  );
  v.line(4, 0, 6, 4, 2, 2, v.color('gold'))
    .line(4, 8, 6, 4, 6, 10, v.color('gold'))
    .put(4, 4, 10, v.color('gold'))
    .put(4, 4, 11, v.color('gold'));
  return v;
}
