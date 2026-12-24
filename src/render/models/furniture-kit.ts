import { hash2f } from '../../core/rng.ts';
import type { Color } from '../../data/palette.ts';
import { Vox } from '../vox.ts';

/**
 * Shared parts of the furniture models. A piece that leans on a wall is as deep as its footprint and
 * leaves the first three voxels empty: that is where the inner half of the wall stands.
 */
export const BACK = 3;

/** The next darker neighbour in the palette, for edges, gaps between doors and grain. */
const EDGE: Partial<Record<Color, Color>> = {
  oak: 'wood',
  wood: 'bark',
  bark: 'umber',
  umber: 'coal',
  bone: 'ash',
  snow: 'ash',
  cream: 'sand',
  sand: 'oak',
  mint: 'leaf',
  sky: 'blue',
  blue: 'signblue',
  teal: 'bin',
  ash: 'steel',
  steel: 'iron',
  iron: 'soot',
  soot: 'coal',
  brick: 'brick2',
  brick2: 'gore',
  tile: 'tile2',
  tile2: 'bark',
  signgreen: 'pine1',
  signblue: 'navy',
  mustard: 'wood',
  red: 'brick',
  olive: 'moss',
  moss: 'pine1',
  felt: 'feltd',
  feltd: 'soot',
  rose: 'tile',
  coral: 'tile',
  plum: 'navy',
  navy: 'coal',
  jean: 'navy',
};

export function edgeOf(c: Color): Color {
  return EDGE[c] ?? 'soot';
}

export function pick<T>(list: readonly T[], i: number): T {
  return list[((i % list.length) + list.length) % list.length];
}

/** Four legs under a table top or a seat, given the outer corners. */
export function legs(v: Vox, x0: number, y0: number, x1: number, y1: number, h: number, c: number, t = 2): void {
  for (const x of [x0, x1 - t + 1]) for (const y of [y0, y1 - t + 1]) v.box(x, y, 0, t, t, h, c);
}

/** Doors on a front: grooves between them, a frame above and below, a knob each. */
export function doors(
  v: Vox,
  x: number,
  y: number,
  z: number,
  l: number,
  h: number,
  n: number,
  line: number,
  knob: number,
): void {
  v.box(x, y, z, 1, l, 1, line).box(x, y, z + h - 1, 1, l, 1, line);
  for (let i = 0; i <= n; i++) v.box(x, Math.min(y + l - 1, y + Math.round((l * i) / n)), z, 1, 1, h, line);
  const wide = l / n;
  for (let i = 0; i < n; i++) {
    const at = y + Math.round(wide * i + (i % 2 === 0 && n > 1 ? wide - 2 : 2));
    v.box(x + 1, at, z + Math.floor(h * 0.45), 1, 1, h > 9 ? 2 : 1, knob);
  }
}

/** Drawers on a front, one above the other. */
export function drawers(
  v: Vox,
  x: number,
  y: number,
  z: number,
  l: number,
  h: number,
  n: number,
  line: number,
  knob: number,
): void {
  v.box(x, y, z, 1, 1, h, line).box(x, y + l - 1, z, 1, 1, h, line);
  for (let i = 0; i <= n; i++) v.box(x, y, Math.min(z + h - 1, z + Math.round((h * i) / n)), 1, l, 1, line);
  for (let i = 0; i < n; i++) {
    const at = z + Math.round((h * (i + 0.5)) / n);
    if (l > 11) v.box(x + 1, y + 3, at, 1, 2, 1, knob).box(x + 1, y + l - 5, at, 1, 2, 1, knob);
    else v.box(x + 1, y + (l >> 1) - 1, at, 1, 2, 1, knob);
  }
}

export const TINS: readonly Color[] = [
  'red',
  'signgreen',
  'mustard',
  'signblue',
  'bone',
  'orange',
  'leaf',
  'brick',
];
export const JARS: readonly Color[] = ['brick', 'mustard', 'leaf', 'plum', 'orange', 'tile2', 'olive'];
export const BOOKS: readonly Color[] = [
  'brick',
  'signblue',
  'signgreen',
  'mustard',
  'plum',
  'bone',
  'tile2',
  'teal',
];

/** A row of goods on a board. Equal tins, jars or boxes stand in short runs, the way shops fill a shelf. */
export function stock(
  v: Vox,
  x: number,
  y0: number,
  y1: number,
  z: number,
  deep: number,
  room: number,
  colors: readonly Color[],
  seed: number,
  full = 0.86,
): void {
  let last = -1;
  for (let y = y0, i = 0; y < y1; i++) {
    let k = Math.floor(hash2f(i, seed, 3) * colors.length);
    if (k === last) k = (k + 1) % colors.length;
    last = k;
    const kind = hash2f(i, seed, 1);
    const wide = kind < 0.3 ? 3 : 2;
    const h = Math.max(2, Math.min(room, kind < 0.3 ? room : room - 1 - Math.floor(hash2f(i, seed, 4) * 2)));
    const run = kind < 0.3 ? 1 : 1 + Math.floor(hash2f(i, seed, 5) * 2.4);
    const lid = hash2f(i, seed, 6) < 0.6;
    for (let n = 0; n < run && y + wide <= y1; n++, y += wide) {
      if (hash2f(y, seed, 2) >= full) continue;
      v.box(x, y, z, deep, wide, h, v.color(colors[k]));
      if (lid) v.box(x, y, z + h - 1, deep, wide, 1, v.color(kind < 0.65 ? 'ash' : 'bone'));
      // A joint between neighbours of the same colour.
      if (n > 0) v.box(x + deep - 1, y, z, 1, 1, h, v.color(edgeOf(colors[k])));
    }
    y += hash2f(i, seed, 7) < 0.3 ? 1 : 0;
    if (y1 - y < 2) break;
  }
}

/** Books side by side: thin, tall, now and then one leaning on the next. */
export function bookRow(
  v: Vox,
  x: number,
  y0: number,
  y1: number,
  z: number,
  room: number,
  seed: number,
  full = 0.9,
): void {
  let last = -1;
  for (let y = y0, i = 0; y < y1; i++) {
    const wide = hash2f(i, seed, 11) < 0.3 && y + 2 <= y1 ? 2 : 1;
    if (hash2f(i, seed, 12) < full) {
      let k = Math.floor(hash2f(i, seed, 13) * BOOKS.length);
      if (k === last) k = (k + 1) % BOOKS.length;
      last = k;
      v.box(x, y, z, 2, wide, room - (hash2f(i, seed, 14) < 0.45 ? 1 : 0), v.color(BOOKS[k]));
    }
    y += wide;
  }
}

/** An open shelf unit against the wall: frame, back and boards. Returns the heights of the boards. */
export function shelving(
  v: Vox,
  l: number,
  h: number,
  boards: number,
  frame: Color,
  deep = 5,
  y = 0,
): { z: number; room: number }[] {
  const c = v.color(frame);
  const e = v.color(edgeOf(frame));
  v.box(BACK, y, 0, deep, l, h, c);
  v.box(BACK + 1, y + 1, 1, deep - 1, l - 2, h - 2, 0);
  v.box(BACK, y + 1, 1, 1, l - 2, h - 2, e);
  const out: { z: number; room: number }[] = [];
  const step = (h - 1) / boards;
  for (let i = 0; i < boards; i++) {
    const z = Math.round(step * i);
    v.box(BACK, y, z, deep, l, 1, c);
    out.push({ z: z + 1, room: Math.round(step * (i + 1)) - z - 1 });
  }
  return out;
}

/** The double teapot that never leaves the stove: water below, tea above. */
export function teapotOn(v: Vox, x: number, y: number, z: number, top: Color = 'bone'): void {
  const steel = v.color('ash');
  const pot = v.color(top);
  v.pill(x - 2, y - 2, z, 5, 5, 3, steel);
  v.box(x + 3, y, z + 1, 1, 1, 2, steel);
  v.pill(x - 1, y - 1, z + 3, 3, 3, 3, pot);
  v.box(x + 2, y, z + 4, 1, 1, 1, pot);
  v.put(x, y, z + 6, v.color('soot'));
  v.box(x - 3, y, z + 1, 1, 1, 4, v.color('soot'));
}

/** Small waisted glass of tea on its saucer. */
export function teaGlass(v: Vox, x: number, y: number, z: number, full = true): void {
  v.box(x - 1, y - 1, z, 3, 3, 1, v.color('snow'));
  v.put(x, y, z + 1, v.color(full ? 'brick' : 'sky'));
  v.put(x, y, z + 2, v.color(full ? 'red' : 'bone'));
}

/** Plate, seen from above as a light ring. */
export function plate(v: Vox, x: number, y: number, z: number, food?: Color): void {
  v.pill(x - 2, y - 2, z, 5, 5, 1, v.color('snow'));
  v.box(x - 1, y - 1, z, 3, 3, 1, v.color(food ?? 'ash'));
}

/** Loaf of bread. */
export function loaf(v: Vox, x: number, y: number, z: number, along: 'x' | 'y' = 'y'): void {
  const c = v.color('oak');
  if (along === 'y') v.pill(x, y, z, 3, 6, 2, c).box(x + 1, y + 1, z + 1, 1, 4, 1, v.color('sand'));
  else v.pill(x, y, z, 6, 3, 2, c).box(x + 1, y + 1, z + 1, 4, 1, 1, v.color('sand'));
}

/** Candle stub in a pool of wax, thick enough to survive the outline. */
export function stub(v: Vox, x: number, y: number, z: number, h: number): void {
  v.pill(x - 1, y - 1, z, 4, 4, 1, v.color('ash'));
  v.box(x, y, z, 2, 2, h + 1, v.color('cream'))
    .put(x, y, z + h + 1, v.color('soot'))
    .put(x + 1, y + 1, z, v.color('bone'));
}

/** Re-centres a model whose front sticks out of its footprint, so the body stays where it belongs. */
export function centred(v: Vox, deep: number): Vox {
  const extra = v.w - deep;
  if (extra <= 0) return v;
  return new Vox(v.w + extra, v.l, v.h).stamp(v, extra, 0, 0);
}

/** The same model fallen over backwards: its back lies on the floor. */
export function tipped(v: Vox): Vox {
  const out = new Vox(v.h, v.l, v.w);
  out.slots.push(...v.slots);
  for (let z = 0; z < v.h; z++)
    for (let y = 0; y < v.l; y++)
      for (let x = 0; x < v.w; x++) {
        const c = v.get(x, y, z);
        if (c) out.put(v.h - 1 - z, y, x, c);
      }
  return out;
}

/** Soft heap of cloth: a low mound with folds. */
export function heap(
  v: Vox,
  x: number,
  y: number,
  z: number,
  w: number,
  l: number,
  h: number,
  color: Color,
  seed: number,
): void {
  const c = v.color(color);
  const fold = v.color(edgeOf(color));
  for (let j = 0; j < l; j++)
    for (let i = 0; i < w; i++) {
      const a = (i + 0.5) / w - 0.5;
      const b = (j + 0.5) / l - 0.5;
      const r = a * a * 4 + b * b * 4;
      if (r > 1) continue;
      const wave = hash2f((x + i) >> 1, (y + j) >> 1, seed);
      const top = Math.max(1, Math.round(h * (1 - r * 0.7) * (0.65 + wave * 0.45)));
      v.box(x + i, y + j, z, 1, 1, top, wave < 0.22 ? fold : c);
    }
}
