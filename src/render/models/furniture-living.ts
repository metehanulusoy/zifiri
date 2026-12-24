import { hash2f } from '../../core/rng.ts';
import type { Color } from '../../data/palette.ts';
import { Vox } from '../vox.ts';
import { BACK, bookRow, BOOKS, doors, drawers, edgeOf, heap, legs, pick, shelving } from './furniture-kit.ts';

const COVERS: readonly [Color, Color][] = [
  ['brick', 'mustard'],
  ['moss', 'cream'],
  ['signblue', 'bone'],
  ['felt', 'brick'],
];

/** Sofa for three, 0..3 by cover; from 4 on somebody made his bed on it. */
export function sofa(variant: number): Vox {
  const v = new Vox(16, 32, 14);
  const [cover, soft] = pick(COVERS, variant);
  const c = v.color(cover);
  const e = v.color(edgeOf(cover));
  v.box(4, 2, 0, 9, 28, 1, v.color('bark'));
  v.box(BACK, 1, 1, 12, 30, 4, e);
  v.box(BACK, 1, 5, 12, 30, 2, c).box(BACK, 1, 5, 4, 30, 8, c);
  v.pill(BACK, 0, 1, 12, 4, 9, c).pill(BACK, 28, 1, 12, 4, 9, c);
  v.box(7, 15, 6, 8, 1, 1, e).box(6, 4, 11, 1, 24, 1, e);
  if (variant < 4) {
    v.box(7, 5, 7, 2, 5, 5, v.color(soft)).box(7, 22, 7, 2, 5, 5, v.color(soft));
    v.box(8, 7, 9, 1, 1, 1, c).box(8, 24, 9, 1, 1, 1, c);
  } else {
    v.pill(7, 4, 7, 7, 5, 3, v.color('snow'));
    v.box(7, 10, 7, 8, 17, 2, v.color('blue')).box(14, 12, 3, 1, 13, 5, v.color('blue'));
    for (let y = 11; y < 27; y += 4) v.box(7, y, 8, 8, 2, 1, v.color('bone'));
  }
  return v;
}

export function armchair(variant: number): Vox {
  const v = new Vox(16, 16, 15);
  const [cover, soft] = pick(COVERS, variant);
  const c = v.color(cover);
  const e = v.color(edgeOf(cover));
  v.box(4, 2, 0, 9, 12, 1, v.color('bark'));
  v.box(BACK, 1, 1, 12, 14, 4, e).box(BACK, 1, 5, 12, 14, 2, c);
  v.pill(BACK, 1, 5, 4, 14, 9, c).pill(BACK, 0, 1, 12, 4, 9, c).pill(BACK, 12, 1, 12, 4, 9, c);
  if (variant < 4) v.box(7, 5, 7, 2, 6, 4, v.color(soft));
  else {
    // A blanket over the arm, pulled off in a hurry.
    v.box(6, 12, 9, 7, 4, 1, v.color('mustard')).box(6, 15, 3, 7, 1, 7, v.color('mustard'));
    for (let x = 7; x < 13; x += 2) v.box(x, 12, 10, 1, 4, 1, v.color('tile'));
  }
  return v;
}

/** Picture tube set on a low cabinet: 0 dark, 1 broken glass, 2 lace, a vase and a bent aerial. */
export function television(variant: number): Vox {
  const v = new Vox(16, 24, 29);
  const wood = pick<Color>(['wood', 'bark', 'oak'], variant >> 2);
  const c = v.color(wood);
  v.box(4, 2, 0, 9, 20, 1, v.color('soot'));
  v.box(BACK, 0, 1, 12, 24, 7, c);
  drawers(v, 14, 0, 1, 24, 6, 1, v.color(edgeOf(wood)), v.color('gold'));
  // Seen from behind it is a plastic shell with slots, on a low cabinet with a plywood back.
  v.box(BACK, 1, 2, 1, 22, 5, v.color(edgeOf(wood))).box(BACK, 11, 2, 1, 2, 5, c);
  v.pill(6, 5, 8, 8, 15, 11, v.color('iron')).pill(4, 7, 9, 3, 11, 8, v.color('steel'));
  for (let z = 10; z < 16; z += 2) v.box(4, 9, z, 1, 7, 1, v.color('soot'));
  v.box(6, 5, 18, 8, 15, 1, v.color('soot')).box(4, 12, 8, 1, 1, 1, v.color('soot'));
  v.box(13, 5, 8, 1, 15, 11, v.color('iron')).box(14, 6, 10, 1, 11, 8, v.color('glassd'));
  v.box(14, 18, 14, 1, 1, 1, v.color('ash')).box(14, 18, 11, 1, 1, 2, v.color('steel'));
  if (variant % 3 === 1) {
    for (const [y, z] of [
      [10, 14],
      [11, 15],
      [9, 13],
      [12, 13],
      [11, 13],
      [10, 16],
      [8, 12],
      [13, 12],
    ])
      v.put(14, y, z, v.color('ink'));
    v.put(14, 7, 16, v.color('glass')).put(14, 14, 11, v.color('glass'));
  } else v.line(14, 8, 12, 14, 12, 16, v.color('glass')).line(14, 9, 11, 14, 14, 16, v.color('glass'));
  if (variant % 3 === 2) {
    v.pill(5, 8, 19, 8, 9, 1, v.color('snow')).box(8, 11, 20, 2, 2, 4, v.color('teal'));
    v.put(8, 11, 24, v.color('red')).put(9, 12, 25, v.color('red')).put(8, 12, 24, v.color('leaf'));
  } else {
    v.line(8, 12, 19, 6, 7, 28, v.color('ash')).line(8, 13, 19, 7, 19, 26, v.color('ash'));
  }
  return v;
}

/** Coal stove of the living room, with its pipe and a kettle that kept the room moist. */
export function woodStove(variant: number): Vox {
  const v = new Vox(16, 16, 31);
  const body = pick<Color>(['brick2', 'umber', 'signgreen'], variant);
  const c = v.color(body);
  const m = v.color('steel');
  v.box(1, 1, 0, 14, 14, 1, m).box(2, 2, 0, 12, 12, 1, v.color('ash'));
  legs(v, 5, 4, 11, 11, 3, v.color('soot'), 1);
  v.pill(4, 3, 3, 9, 10, 12, c);
  v.pill(4, 3, 7, 9, 10, 1, v.color('gold')).pill(3, 2, 15, 11, 12, 1, v.color('soot'));
  v.box(12, 5, 9, 1, 6, 4, v.color('soot'))
    .box(13, 6, 10, 1, 4, 2, v.color('iron'))
    .put(13, 11, 11, v.color('gold'));
  v.box(12, 5, 4, 1, 6, 2, v.color('soot')).box(13, 7, 4, 1, 2, 1, v.color('gold'));
  v.box(5, 6, 16, 3, 3, 13, m).box(5, 6, 21, 3, 3, 1, v.color('iron')).box(0, 6, 27, 7, 3, 3, m);
  v.pill(9, 6, 16, 4, 5, 4, v.color(variant % 2 ? 'ash' : 'bone'))
    .put(13, 8, 18, v.color('ash'))
    .box(10, 6, 20, 1, 5, 1, v.color('soot'));
  return v;
}

/** Split logs stacked for the winter. */
export function firewood(variant: number): Vox {
  const v = new Vox(16, 16, 13);
  const bark = v.color('bark');
  const cut = v.color('oak');
  const rows = 2 + (variant % 2);
  for (let r = 0; r < rows; r++)
    for (let i = 0; i < 4; i++) {
      const y = i * 4 + (r % 2 ? 2 : 0);
      if (y > 12 || hash2f(i, r, variant) < (r === rows - 1 ? 0.35 : 0)) continue;
      const out = Math.floor(hash2f(i, r, variant + 5) * 2);
      v.pill(BACK, y, r * 4, 11 + out, 4, 4, bark);
      v.box(13 + out, y, r * 4, 1, 4, 4, cut).box(13 + out, y + 1, r * 4 + 1, 1, 2, 2, v.color('sand'));
    }
  return v;
}

export function bookshelf(variant: number): Vox {
  const v = new Vox(8, 32, 25);
  const boards = shelving(v, 32, 24, 4, pick<Color>(['wood', 'oak', 'bark'], variant));
  boards.forEach(({ z, room }, i) => {
    const seed = variant * 11 + i;
    const gap = 6 + Math.floor(hash2f(i, seed, 3) * 16);
    bookRow(v, 5, 1, gap, z, room, seed, variant % 4 === 3 ? 0.6 : 0.96);
    bookRow(v, 5, gap + 5, 31, z, room, seed + 40, variant % 4 === 3 ? 0.5 : 0.96);
    // Between the rows lie flat books, a photograph or a trinket.
    if (hash2f(i, seed, 9) < 0.6)
      for (let k = 0; k < 2; k++) v.box(5, gap, z + k, 3, 4, 1, v.color(pick(BOOKS, i + k + variant)));
    else v.box(6, gap + 1, z, 1, 3, 3, v.color('gold')).box(6, gap + 2, z + 1, 1, 1, 1, v.color('snow'));
  });
  return v;
}

/** Glass cabinet with the good porcelain that was only for guests. */
export function vitrine(variant: number): Vox {
  const v = new Vox(8, 32, 26);
  const wood = pick<Color>(['bark', 'wood', 'oak'], variant);
  const c = v.color(wood);
  const line = v.color(edgeOf(wood));
  v.box(BACK, 0, 0, 5, 32, 24, c).box(BACK, 0, 24, 5, 32, 1, line);
  doors(v, 7, 0, 1, 32, 7, 4, line, v.color('gold'));
  v.box(5, 1, 9, 3, 30, 14, 0).box(4, 1, 9, 1, 30, 14, v.color('glassd'));
  v.box(5, 1, 15, 3, 30, 1, v.color('glass'));
  for (const y of [0, 10, 21, 31]) v.box(7, y, 8, 1, 1, 16, line);
  const set: Color[] = variant % 2 ? ['snow', 'rose', 'gold'] : ['snow', 'sky', 'gold'];
  for (let y = 2; y < 30; y += 4) {
    if (y === 10 || y === 22) continue;
    v.box(5, y, 9, 2, 3, 3, v.color(set[(y >> 2) % 3])).box(5, y + 1, 12, 1, 1, 1, v.color('snow'));
    v.box(5, y, 16, 2, 3, 4, v.color(set[((y >> 2) + 1) % 3]));
  }
  return v;
}

export function floorLamp(variant: number): Vox {
  const v = new Vox(13, 13, 27);
  const shade = pick<Color>(['cream', 'coral', 'mint'], variant);
  v.pill(3, 3, 0, 7, 7, 1, v.color('bark')).box(6, 6, 1, 1, 1, 18, v.color('gold'));
  v.pill(1, 1, 17, 11, 11, 3, v.color(shade))
    .pill(2, 2, 20, 9, 9, 3, v.color(shade))
    .pill(3, 3, 23, 7, 7, 2, v.color(shade));
  v.pill(1, 1, 17, 11, 11, 1, v.color(edgeOf(shade))).pill(4, 4, 24, 5, 5, 1, v.color('umber'));
  v.box(9, 9, 13, 1, 1, 4, v.color('gold'));
  return v;
}

/** Rubber plant, geranium or what is left of them after weeks without water. */
export function plant(variant: number): Vox {
  const v = new Vox(15, 15, 22);
  v.cone(7, 7, 0, 6, 3, 4, v.color(pick<Color>(['tile', 'signblue', 'bone'], variant))).disc(
    7,
    7,
    5,
    3,
    v.color('umber'),
  );
  const dry = variant % 3 === 2;
  const a = v.color(dry ? 'bark' : 'pine3');
  const b = v.color(dry ? 'olive' : 'leaf');
  v.box(7, 7, 6, 1, 1, dry ? 9 : 6, v.color('bark'));
  for (let i = 0; i < (dry ? 7 : 16); i++) {
    const t = hash2f(i, variant, 5) * 6.283;
    const r = 2 + hash2f(i, variant, 6) * 3.6;
    const z = 8 + Math.floor(hash2f(i, variant, 7) * 11);
    const x = Math.round(7 + Math.cos(t) * r);
    const y = Math.round(7 + Math.sin(t) * r);
    v.box(x - 1, y - 1, z, 3, 2, 1, i % 3 ? a : b).put(x, y + 1, z + 1, b);
  }
  if (!dry && variant % 3 === 1)
    for (let i = 0; i < 5; i++) v.box(4 + ((i * 5) % 8), 3 + ((i * 7) % 9), 15 + (i % 4), 2, 1, 2, v.color('red'));
  if (dry) heap(v, 1, 9, 0, 4, 4, 1, 'olive', variant);
  return v;
}

const RUGS: readonly (readonly [Color, Color, Color, Color])[] = [
  ['brick', 'navy', 'sand', 'mustard'],
  ['navy', 'brick', 'bone', 'mustard'],
  ['brick2', 'signgreen', 'sand', 'coral'],
  ['moss', 'brick', 'bone', 'gold'],
];

/** Flat-woven carpet with a border, a row of stepped diamonds and fringes. */
function weave(w: number, l: number, variant: number, medallions: number): Vox {
  const v = new Vox(w + 4, l, 1);
  const [ground, band, light, spark] = pick(RUGS, variant).map(c => v.color(c));
  const fringe = v.color('bone');
  for (let y = 0; y < l; y++) {
    if (y % 2 === 0) v.box(0, y, 0, 2, 1, 1, fringe).box(w + 2, y, 0, 2, 1, 1, fringe);
    for (let x = 0; x < w; x++) {
      const e = Math.min(x, y, w - 1 - x, l - 1 - y);
      let c = ground;
      if (e < 1) c = band;
      else if (e < 4) c = (x + y) % 6 < 3 ? band : e === 2 ? light : band;
      else if (e === 4) c = light;
      else {
        const span = w / medallions;
        const a = Math.floor(Math.abs((((x + 0.5) % span) / span - 0.5) * 2) * 7);
        const b = Math.floor(Math.abs(((y + 0.5) / l - 0.5) * 2) * 9);
        const r = a + b;
        c = r < 2 ? spark : r < 4 ? band : r < 5 ? light : r > 9 ? band : ground;
      }
      v.put(x + 2, y, 0, c);
    }
  }
  return v;
}

export function rug(variant: number): Vox {
  return weave(40, 28, variant, 2);
}

export function runner(variant: number): Vox {
  return weave(36, 14, variant + 1, 3);
}
