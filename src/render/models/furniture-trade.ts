import { hash2f } from '../../core/rng.ts';
import type { Color } from '../../data/palette.ts';
import { Vox } from '../vox.ts';
import { BACK, drawers, edgeOf, heap, legs, loaf, pick, shelving } from './furniture-kit.ts';

/** Brick oven of the bakery with an arched mouth, a long peel and trays on the ledge. */
export function bakeryOven(variant: number): Vox {
  const v = new Vox(34, 48, 31);
  const brick = v.color('tile');
  const joint = v.color('tile2');
  v.box(BACK, 0, 0, 27, 48, 24, brick);
  // Courses of brick on the visible faces.
  for (let z = 0; z < 24; z += 3) {
    v.box(29, 0, z, 1, 48, 1, joint).box(BACK, 0, z, 27, 1, 1, joint).box(BACK, 47, z, 27, 1, 1, joint);
    const shift = (z / 3) % 2 ? 0 : 4;
    for (let y = shift; y < 48; y += 8) v.box(29, y, z, 1, 1, 3, joint);
  }
  v.box(BACK, 0, 24, 28, 48, 1, v.color('ash')).box(BACK, 2, 25, 24, 44, 3, v.color('bone'));
  v.box(6, 18, 25, 10, 12, 6, joint).box(8, 20, 30, 6, 8, 1, v.color('soot'));
  // The mouth: embers deep inside, a stone sill in front.
  for (let y = 13; y < 35; y++) {
    const a = Math.abs(y - 23.5) / 11;
    const top = Math.round(9 + Math.sqrt(Math.max(0, 1 - a * a)) * 9);
    v.box(24, y, 9, 6, 1, top - 8, 0)
      .box(29, y, top, 1, 1, 2, v.color('ash'))
      .box(24, y, 9, 1, 1, top - 8, v.color('coal'));
  }
  if (variant % 2 === 0)
    for (let y = 16; y < 32; y += 2)
      v.box(25, y, 9, 2, 1, 1 + (hash2f(y, 1, variant) < 0.5 ? 1 : 0), v.color(y % 4 ? 'ember' : 'gore'));
  v.box(28, 10, 7, 5, 28, 2, v.color('ash')).box(28, 12, 0, 3, 24, 7, joint);
  v.box(30, 15, 1, 1, 8, 5, v.color('soot')).put(31, 21, 3, v.color('gold'));
  v.box(29, 13, 9, 3, 7, 1, v.color('steel'));
  loaf(v, 29, 13, 10);
  if (variant % 3 !== 2) loaf(v, 29, 27, 9);
  v.box(31, 42, 0, 1, 1, 27, v.color('oak')).box(31, 40, 22, 1, 5, 7, v.color('sand'));
  v.box(30, 3, 12, 1, 5, 6, v.color('snow'))
    .box(30, 4, 13, 1, 3, 1, v.color('ash'))
    .box(30, 4, 15, 1, 3, 1, v.color('ash'));
  return v;
}

/** Rolling rack with trays of buns. */
export function trayRack(variant: number): Vox {
  const v = new Vox(16, 16, 27);
  const s = v.color('steel');
  for (const [x, y] of [
    [2, 1],
    [13, 1],
    [2, 14],
    [13, 14],
  ])
    v.box(x, y, 0, 1, 1, 26, s).put(x, y, 0, v.color('coal'));
  for (let i = 0; i < 6; i++) {
    const z = 3 + i * 4;
    v.box(2, 1, z, 12, 14, 1, v.color('ash'));
    if (hash2f(i, variant, 6) < (variant % 3 === 2 ? 0.7 : 0.25)) continue;
    for (let x = 3; x < 13; x += 3)
      for (let y = 2; y < 13; y += 4) v.box(x, y, z + 1, 2, 3, 1, v.color((x + y + i) % 3 ? 'oak' : 'sand'));
  }
  return v;
}

/** Floured table: dough under a cloth, rolling pin, a mixing bowl. */
export function doughTable(variant: number): Vox {
  const v = new Vox(16, 32, 18);
  legs(v, 2, 1, 13, 30, 8, v.color('wood'));
  v.box(2, 2, 4, 12, 28, 1, v.color('oak'))
    .box(1, 0, 8, 14, 32, 2, v.color('oak'))
    .box(1, 0, 8, 14, 32, 1, v.color('wood'));
  drawers(v, 14, 3, 5, 10, 3, 1, v.color('wood'), v.color('gold'));
  v.speckle(v.color('oak'), v.color('bone'), 0.3, 5 + variant);
  for (let i = 0; i < 3; i++)
    v.pill(3 + (i % 2) * 5, 3 + i * 5, 10, 5, 5, 3, v.color(i === variant % 3 ? 'cream' : 'bone'));
  v.box(4, 20, 10, 2, 9, 2, v.color('wood'))
    .box(4, 18, 10, 2, 2, 1, v.color('bark'))
    .box(4, 29, 10, 2, 2, 1, v.color('bark'));
  v.cone(10, 24, 10, 5, 3, 5, v.color('ash')).disc(10, 24, 14, 3.4, v.color('snow'));
  v.pill(4, 5, 0, 7, 8, 4, v.color('snow')).box(5, 20, 5, 6, 6, 3, v.color('snow'));
  return v;
}

const DRESSES: readonly (readonly Color[])[] = [
  ['brick', 'signblue', 'cream', 'moss', 'plum', 'mustard'],
  ['jean', 'bone', 'rose', 'soot', 'teal', 'tile'],
  ['navy', 'sand', 'olive', 'red', 'ash', 'signgreen'],
];

export function clothRail(variant: number): Vox {
  const v = new Vox(16, 32, 22);
  const s = v.color('steel');
  for (const y of [1, 30]) v.box(3, y, 0, 10, 1, 1, s).box(7, y, 0, 1, 1, 20, s);
  v.box(7, 1, 20, 1, 30, 1, s);
  const set = pick(DRESSES, variant);
  for (let i = 0; i < 13; i++) {
    if (hash2f(i, variant, 3) < 0.16) continue;
    const y = 3 + i * 2;
    const k = set[(i * 5) % set.length];
    const h = 11 + (i % 3);
    v.box(4, y, 19 - h, 8, 2, h, v.color(k))
      .box(4, y, 19 - h, 8, 1, h, v.color(edgeOf(k)))
      .box(3, y, 15, 10, 2, 3, v.color(k));
  }
  return v;
}

/** Treadle sewing machine with cloth still under the needle. */
export function sewing(variant: number): Vox {
  const v = new Vox(16, 16, 19);
  const iron = v.color('soot');
  for (const y of [1, 14])
    v.box(4, y, 0, 9, 1, 1, iron).line(4, y, 1, 11, y, 7, iron).line(12, y, 1, 5, y, 7, iron);
  v.box(5, 3, 2, 7, 9, 1, v.color('iron')).box(11, 13, 3, 1, 1, 4, v.color('gold'));
  v.box(2, 0, 8, 12, 16, 2, v.color('wood')).box(2, 0, 8, 12, 16, 1, v.color('bark'));
  v.box(6, 4, 10, 4, 9, 1, iron)
    .box(7, 11, 11, 2, 2, 5, iron)
    .box(7, 4, 15, 2, 9, 2, iron)
    .box(7, 4, 11, 2, 2, 4, iron);
  v.box(7, 6, 17, 2, 4, 1, v.color('gold'))
    .pill(6, 13, 12, 4, 1, 4, v.color('ash'))
    .box(7, 9, 17, 1, 1, 2, v.color('red'));
  const cloth: Color = pick<Color>(['signblue', 'rose', 'snow'], variant);
  v.box(3, 1, 10, 9, 5, 1, v.color(cloth))
    .box(12, 1, 4, 2, 5, 7, v.color(cloth))
    .box(13, 3, 4, 1, 1, 6, v.color(edgeOf(cloth)));
  return v;
}

/** Rolls of cloth on a wall shelf. */
export function fabricShelf(variant: number): Vox {
  const v = new Vox(8, 32, 25);
  const set = pick(DRESSES, variant);
  shelving(v, 32, 24, 4, 'oak').forEach(({ z }, i) => {
    for (let y = 1, k = 0; y < 29; y += 5, k++) {
      if (hash2f(k, i, variant + 2) < 0.14) continue;
      const c = set[(k + i * 2) % set.length];
      v.box(4, y, z, 4, 4, 4, v.color(c))
        .box(7, y + 1, z + 1, 1, 2, 2, v.color('bone'))
        .box(7, y, z + 3, 1, 4, 1, v.color(edgeOf(c)));
    }
  });
  return v;
}

const LEATHER: readonly Color[] = ['bark', 'soot', 'tile2', 'brick2', 'umber', 'signblue', 'olive'];

/** Shoes in pairs, toes to the front, boxes on the lowest board. */
export function shoeShelf(variant: number): Vox {
  const v = new Vox(8, 32, 25);
  shelving(v, 32, 24, 4, 'wood').forEach(({ z }, i) => {
    for (let y = 1, k = 0; y < 27; y += 6, k++) {
      const q = hash2f(k, i, variant + 4);
      if (q < 0.12) continue;
      if (i === 0) {
        v.box(4, y, z, 4, 5, 3, v.color(q < 0.5 ? 'bone' : 'sand')).box(7, y + 1, z + 1, 1, 2, 1, v.color('brick'));
        continue;
      }
      const c = v.color(pick(LEATHER, k + i * 3 + variant));
      for (const d of [0, 3])
        v.box(4, y + d, z, 4, 2, 1, c)
          .box(4, y + d, z + 1, 2, 2, q < 0.4 ? 3 : 1, c)
          .put(6, y + d, z + 1, v.color('ink'));
    }
  });
  return v;
}

/** Tailor's dummy: 0 bare, 1 a half-sewn jacket, 2 a wedding dress with one sleeve missing. */
export function mannequin(variant: number): Vox {
  const v = new Vox(15, 15, 25);
  const k = variant % 3;
  v.box(4, 7, 0, 7, 1, 1, v.color('bark'))
    .box(7, 4, 0, 1, 7, 1, v.color('bark'))
    .box(7, 7, 1, 1, 1, 9, v.color('bark'));
  const c = v.color(k === 0 ? 'sand' : k === 1 ? 'signblue' : 'snow');
  if (k === 2) {
    v.cone(7, 7, 1, 10, 6.6, 3, c);
    for (let i = 0; i < 9; i++) v.put(3 + ((i * 3) % 9), 13 - (i % 2), 2 + i, v.color('ash'));
    v.pill(5, 4, 11, 5, 7, 2, v.color('gold')).pill(4, 3, 13, 6, 9, 7, c).box(5, 11, 12, 3, 2, 6, c);
  } else {
    v.pill(5, 4, 9, 5, 7, 4, c).pill(4, 3, 13, 6, 9, 7, c);
    if (k === 1)
      v.box(9, 7, 9, 1, 1, 10, v.color('snow')).box(4, 1, 11, 4, 2, 8, c).line(9, 4, 12, 9, 6, 17, v.color('snow'));
    else v.box(9, 7, 10, 1, 1, 9, v.color('oak'));
  }
  v.box(6, 6, 20, 3, 3, 2, v.color('sand')).box(7, 7, 22, 1, 1, 2, v.color('bark'));
  if (k !== 0) v.box(9, 5, 18, 2, 1, 1, v.color('mustard')).box(10, 5, 13, 1, 1, 5, v.color('mustard'));
  return v;
}

export function ironing(variant: number): Vox {
  const v = new Vox(11, 24, 17);
  v.line(2, 5, 0, 7, 17, 9, v.color('steel')).line(7, 5, 0, 2, 17, 9, v.color('steel'));
  v.pill(1, 0, 10, 8, 24, 1, v.color(variant % 2 ? 'sky' : 'rose')).box(2, 3, 11, 5, 9, 1, v.color('snow'));
  v.box(3, 16, 11, 3, 5, 3, v.color('iron')).box(4, 16, 14, 1, 5, 1, v.color('red'));
  return v;
}

/** Barber's chair with footrest, facing +x. Odd ones wear the cape. */
export function barberChair(variant: number): Vox {
  const v = new Vox(19, 14, 23);
  const c = v.color(variant % 4 < 2 ? 'brick' : 'signgreen');
  const s = v.color('ash');
  v.disc(8, 7, 0, 5, v.color('steel')).box(7, 6, 1, 2, 2, 4, s);
  v.pill(3, 2, 5, 11, 10, 3, c).pill(2, 2, 8, 3, 10, 10, c).pill(2, 4, 18, 2, 6, 4, c);
  v.box(4, 0, 10, 8, 2, 1, s).box(4, 12, 10, 8, 2, 1, s).box(10, 0, 6, 1, 2, 4, s).box(10, 12, 6, 1, 2, 4, s);
  v.box(14, 4, 2, 4, 6, 1, s).line(13, 7, 5, 16, 7, 2, s);
  if (variant & 1)
    v.box(5, 1, 8, 9, 12, 2, v.color('snow'))
      .box(13, 2, 4, 1, 10, 5, v.color('snow'))
      .box(4, 3, 10, 2, 8, 5, v.color('snow'));
  return v;
}

/** Mirror wall of the barber: bottles, brushes, a towel. */
export function barberUnit(variant: number): Vox {
  const v = new Vox(9, 32, 27);
  const c = v.color('wood');
  v.box(BACK, 0, 6, 6, 32, 2, v.color('snow')).box(BACK, 0, 0, 5, 32, 6, c);
  drawers(v, 7, 0, 0, 16, 6, 1, v.color('bark'), v.color('gold'));
  drawers(v, 7, 16, 0, 16, 6, 1, v.color('bark'), v.color('gold'));
  v.box(BACK, 1, 10, 2, 30, 16, v.color('gold'));
  const m = BACK + 2;
  for (const y of [2, 17]) {
    v.box(m, y, 11, 1, 13, 14, v.color('glass')).line(m, y + 2, 13, m, y + 10, 22, v.color('sky'));
    v.line(m, y + 4, 12, m, y + 11, 19, v.color('bone'));
  }
  const bottles: Color[] = ['leaf', 'signblue', 'mustard', 'red', 'snow', 'orange'];
  for (let i = 0; i < 8; i++) {
    const y = 2 + i * 4 - (i > 3 ? 1 : 0);
    if ((i + variant) % 5 === 4) continue;
    v.box(6, y, 8, 2, 2, 3 + (i % 2), v.color(bottles[(i + variant) % 6])).put(6, y, 11 + (i % 2), v.color('ash'));
  }
  v.box(7, 12, 3, 2, 6, 5, v.color('snow')).box(8, 12, 4, 1, 6, 1, v.color('red'));
  return v;
}

/** Sorting shelf of the post office: every hole has its street, half of them still full. */
export function pigeonHoles(variant: number): Vox {
  const v = new Vox(8, 32, 25);
  const c = v.color('oak');
  const e = v.color('wood');
  v.box(BACK, 0, 0, 5, 32, 24, c).box(BACK, 0, 0, 5, 32, 2, e);
  for (let r = 0; r < 5; r++)
    for (let k = 0; k < 6; k++) {
      const y = 1 + k * 5;
      const z = 3 + r * 4;
      v.box(5, y, z, 3, 4, 3, 0).box(4, y, z, 1, 4, 3, v.color('bark'));
      const q = hash2f(k, r, variant + 5);
      if (q < 0.7)
        v.box(5, y, z, 2, q < 0.3 ? 2 : 4, q < 0.5 ? 1 : 2, v.color(q < 0.2 ? 'sand' : q < 0.4 ? 'sky' : 'snow'));
      if (q > 0.85) v.box(5, y + 1, z, 3, 2, 2, v.color('oak'));
    }
  return v;
}

/** Canvas sacks and a parcel that never left. */
export function mailbags(variant: number): Vox {
  const v = new Vox(16, 16, 15);
  heap(v, 1, 1, 0, 9, 9, 13, 'sand', 3);
  v.box(4, 4, 11, 3, 3, 2, v.color('oak')).box(3, 4, 5, 1, 1, 1, v.color('signblue'));
  heap(v, 6, 7, 0, 9, 8, 9, 'sand', 9 + variant);
  v.box(9, 10, 8, 3, 3, 2, v.color('oak')).box(13, 9, 3, 1, 3, 2, v.color('signblue'));
  v.box(9, 1, 0, 6, 6, 5, v.color('oak'))
    .box(9, 3, 0, 6, 1, 5, v.color('bone'))
    .box(12, 1, 0, 1, 6, 5, v.color('bone'))
    .box(10, 1, 5, 2, 2, 1, v.color('snow'));
  return v;
}

/** Strongbox: 0 locked, 1 forced open. */
export function safe(variant: number): Vox {
  const v = new Vox(18, 17, 17);
  const c = v.color('bin');
  v.box(BACK, 1, 0, 11, 14, 1, v.color('coal'))
    .box(BACK, 1, 1, 12, 14, 15, c)
    .box(BACK, 1, 15, 12, 14, 1, v.color('soot'));
  if (variant % 2) {
    v.box(5, 3, 3, 10, 10, 11, 0).box(4, 3, 3, 1, 10, 11, v.color('soot')).box(5, 3, 8, 8, 10, 1, v.color('steel'));
    v.box(7, 5, 3, 4, 5, 2, v.color('bone')).box(15, 14, 2, 3, 2, 13, c);
    return v;
  }
  v.box(15, 2, 2, 1, 12, 12, v.color('soot')).box(15, 3, 3, 1, 10, 10, c);
  v.disc(15, 8, 7, 0, v.color('gold')).box(16, 6, 8, 1, 3, 3, v.color('gold')).put(16, 7, 9, v.color('soot'));
  v.box(16, 10, 6, 1, 1, 5, v.color('ash')).box(16, 9, 8, 1, 3, 1, v.color('ash'));
  return v;
}
