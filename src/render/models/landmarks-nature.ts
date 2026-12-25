import { hash2f } from '../../core/rng.ts';
import type { Color } from '../../data/palette.ts';
import { ROCK_HEIGHTS } from '../../world/town/edge.ts';
import { Vox } from '../vox.ts';
import { pine } from './nature.ts';

/** Leaves or moss in three shades instead of one flat colour. */
function mottle(v: Vox, base: number, dark: Color, light: Color, seed: number): Vox {
  const a = v.color(dark);
  const b = v.color(light);
  return v.paint((c, x, y, z) => {
    if (c !== base) return c;
    const n = hash2f(x * 7 + z * 131, y * 13 + z * 37, seed);
    return n < 0.24 ? a : n > 0.82 ? b : base;
  });
}

/** Smooth bumps for a surface, 0..1. */
function lumps(x: number, y: number, scale: number, seed: number): number {
  const i = Math.floor(x / scale);
  const j = Math.floor(y / scale);
  const u = x / scale - i;
  const v = y / scale - j;
  const a = hash2f(i, j, seed) * (1 - u) + hash2f(i + 1, j, seed) * u;
  const b = hash2f(i, j + 1, seed) * (1 - u) + hash2f(i + 1, j + 1, seed) * u;
  return a * (1 - v) + b * v;
}

/**
 * Block of rock with worn edges. It is a little wider than its footprint and lower at the rim, so
 * that neighbours melt into one mountain instead of showing a line between them.
 */
function rockBlock(size: number, h: number, look: number): Vox {
  const over = 5;
  const n = size + over * 2;
  const v = new Vox(n, n, h + 1);
  const c = v.color('slate');
  const crack = v.color('iron');
  const pale = v.color('steel');
  const g = v.color('moss');
  const seed = look * 7 + size;
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const ex = Math.min(x, n - 1 - x);
      const ey = Math.min(y, n - 1 - y);
      const e = Math.min(ex, ey) - Math.max(0, 9 - ex - ey) * 0.6;
      const out = lumps(x, y, 6, seed) * 4;
      // Grass drops towards the rim, where bare stone looks out.
      const top = Math.round(h - lumps(x, y, 9, seed + 1) * 3 - Math.max(0, 5 - (e - out)) * 0.9);
      // How far the layers of the stone are bent here, and which of them jut out.
      const bend = lumps(x, y, 11, seed + 2) * 5;
      let layer = NaN;
      let bare = false;
      for (let z = 0; z < top; z++) {
        const next = Math.floor((z + bend) / 6);
        if (next !== layer) {
          layer = next;
          bare = e < out * 0.7 + hash2f(layer, look, 8) * 2.2 - 0.6;
        }
        if (bare) continue;
        const seam = Math.floor((z + 1 + bend) / 6) !== layer;
        const k = hash2f((x >> 1) + (z >> 1) * 57, y >> 1, seed);
        v.put(x, y, z, seam ? crack : k < 0.12 ? crack : k > 0.86 ? pale : c);
      }
      for (let z = top; z > 1; z--) {
        if (v.get(x, y, z - 1) === 0) continue;
        if (e > out + 1 || lumps(x, y, 4, seed + 4) > 0.5) v.put(x, y, z - 1, g);
        break;
      }
    }
  const dark = v.color('pine1');
  const light = v.color('leaf');
  return v.paint((k, x, y, z) => {
    if (k !== g) return k;
    const q = hash2f(x >> 1, y >> 1, seed + z);
    return q < 0.1 ? dark : q > 0.84 ? light : k;
  });
}

export const crag = (k: number): Vox => rockBlock(16, ROCK_HEIGHTS.crag[(k >> 2) % 4], k & 3);
export const bluff = (k: number): Vox => rockBlock(32, ROCK_HEIGHTS.bluff[(k >> 2) % 4], k & 3);
export const massif = (k: number): Vox => rockBlock(48, ROCK_HEIGHTS.massif[(k >> 2) % 4], k & 3);

/** One step of a slope: a rock face towards +x whose top runs back into the ground. */
export function ledge(variant: number): Vox {
  const v = new Vox(26, 20, 13);
  const c = v.color('slate');
  const g = v.color('moss');
  for (let y = 0; y < 20; y++) {
    const lip = 20 + Math.floor(hash2f(y >> 2, variant, 4) * 4);
    const high = 9 + Math.floor(hash2f(y >> 2, variant, 5) * 3);
    for (let x = 0; x < lip; x++) {
      const h = Math.max(1, Math.round((high * (x + 2)) / lip));
      v.box(x, y, 0, 1, 1, h, x > lip - 7 ? c : g);
      v.put(x, y, h - 1, g);
    }
  }
  v.speckle(c, v.color('iron'), 0.18, variant).speckle(c, v.color('steel'), 0.18, variant + 2);
  return mottle(v, g, 'pine2', 'leaf', variant);
}

export function boulder(variant: number): Vox {
  const v = new Vox(33, 31, 24);
  const c = v.color('slate');
  const k = variant % 3;
  v.ball(16, 15, 4 + k, 14, 12, 14 + k * 2, c)
    .ball(8, 19, 3, 8, 8, 8, c)
    .ball(24, 10, 4, 7, 7, 9, c);
  v.speckle(c, v.color('steel'), 0.16, variant).speckle(c, v.color('iron'), 0.17, variant + 5);
  const g = v.color('moss');
  if (variant % 4 !== 3) v.paint((q, _x, _y, z) => (z >= 14 + k * 2 && q === c ? g : q));
  return v;
}

export function fallenTree(variant: number): Vox {
  const v = new Vox(49, 21, 13);
  const bark = v.color('bark');
  for (let x = 2; x < 44; x++) {
    const r = 3.6 - x * 0.03;
    for (let y = -4; y <= 4; y++)
      for (let z = -4; z <= 4; z++) if (y * y + z * z <= r * r) v.put(x, 10 + y, 4 + z, bark);
  }
  v.disc(2, 10, 4, 1, v.color('oak')).box(1, 8, 2, 1, 5, 5, v.color('oak'));
  for (let i = 0; i < 5; i++) {
    const x = 16 + i * 6;
    const side = i % 2 ? 1 : -1;
    v.line(x, 10, 5, x + 4, 10 + side * (5 + (variant % 3)), 8 + (i % 3), bark);
  }
  if (variant % 2 === 0) v.speckle(bark, v.color('moss'), 0.25, variant);
  return v.speckle(bark, v.color('umber'), 0.25, variant + 1);
}

export function fern(variant: number): Vox {
  const v = new Vox(17, 17, 8);
  const colors: Color[] = ['leaf', 'pine3', 'lime'];
  for (let i = 0; i < 9; i++) {
    const a = (i * 40 + variant * 13) * 0.01745;
    const c = v.color(colors[(i + variant) % 3]);
    for (let r = 1; r < 8; r++)
      v.put(
        Math.round(8 + Math.cos(a) * r),
        Math.round(8 + Math.sin(a) * r),
        Math.round(1 + r * 0.9 - r * r * 0.07),
        c,
      );
  }
  return v;
}

export function mushrooms(variant: number): Vox {
  const v = new Vox(13, 13, 6);
  const cap = v.color((['red', 'mustard', 'oak'] as Color[])[variant % 3]);
  for (let i = 0; i < 4; i++) {
    const x = 2 + Math.floor(hash2f(i, variant, 1) * 8);
    const y = 2 + Math.floor(hash2f(i, variant, 2) * 8);
    const h = 1 + Math.floor(hash2f(i, variant, 3) * 3);
    v.box(x, y, 0, 1, 1, h, v.color('sand'));
    v.box(x - 1, y - 1, h, 3, 3, 1, cap).put(x, y, h + 1, cap);
  }
  return v;
}

export function flowers(variant: number): Vox {
  const v = new Vox(15, 15, 7);
  const g = v.color('leaf');
  const c = v.color((['violet', 'gold', 'snow', 'rose', 'red'] as Color[])[variant % 5]);
  v.ball(7, 7, 1, 5.6, 5, 2.6, g).ball(5 + (variant % 4), 9, 1, 4.6, 4.6, 2.2, g);
  return v
    .speckle(g, v.color('moss'), 0.2, variant)
    .paint((k, x, y, z) => (v.get(x, y, z + 1) === 0 && hash2f(x, y, variant + 9) < 0.24 ? c : k));
}

/** Hazelnut: many stems from one root, wide and light. */
export function hazel(variant: number): Vox {
  const v = new Vox(33, 33, 27);
  const bark = v.color('bark');
  const g = v.color('leaf');
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05 + variant;
    const r = 6 + (i % 3) * 2;
    const x = 16 + Math.cos(a) * r;
    const y = 16 + Math.sin(a) * r;
    v.line(16, 16, 0, x, y, 15, bark);
    v.ball(x, y, 17 + (i % 2) * 3, 6.4, 6.4, 5, g);
  }
  v.ball(16, 16, 21, 7, 7, 5, g);
  return mottle(v, g, 'moss', variant % 3 === 0 ? 'mustard' : 'olive', variant + 8);
}

/** Leaf, shadow and light of a tree that has already turned. */
const TURNED: readonly (readonly [Color, Color, Color])[] = [
  ['mustard', 'wood', 'gold'],
  ['olive', 'moss', 'mustard'],
  ['wood', 'umber', 'mustard'],
];

/**
 * Garden tree with fruit; in October the persimmons are the brightest thing in the street. From
 * variant 9 on it is a wild one from the edge of the forest, and those turn first.
 */
export function fruitTree(variant: number): Vox {
  const v = new Vox(31, 31, 33);
  const bark = v.color('bark');
  const green = [variant % 3 === 1 ? 'olive' : 'leaf', 'moss', 'lime'] as const;
  const [base, dark, light] = variant > 8 ? TURNED[variant % 3] : green;
  const g = v.color(base);
  v.cone(15, 15, 0, 14, 2.2, 1.4, bark);
  for (const [dx, dy] of [
    [5, 3],
    [-5, 2],
    [1, -5],
  ])
    v.line(15, 15, 9, 15 + dx, 15 + dy, 17, bark);
  v.ball(15, 15, 22, 11, 10, 8, g)
    .ball(9 + (variant % 3), 18, 19, 6, 6, 5, g)
    .ball(21, 11, 20, 6, 7, 5, g);
  mottle(v, g, dark, light, variant + 2);
  const fruit = v.color(variant > 8 ? 'red' : (['orange', 'red', 'mustard'] as Color[])[variant % 3]);
  const leaf = [g, v.color(dark), v.color(light)];
  return v.paint((c, x, y, z) =>
    leaf.includes(c) && hash2f(x >> 1, (y >> 1) * 31 + (z >> 1), variant) < 0.05 ? fruit : c,
  );
}

/** Pine torn out by the landslide, roots in the air. */
export function tornPine(variant: number): Vox {
  const up = pine(variant);
  const v = new Vox(up.h + 8, up.w, up.l);
  const map = up.slots.map(s => v.color(s.color, s.glow, s.name));
  for (let z = 0; z < up.h; z++)
    for (let y = 0; y < up.l; y++)
      for (let x = 0; x < up.w; x++) {
        const c = up.get(x, y, z);
        if (c && y > 5) v.put(z + 6, x, y - 6, map[c - 1]);
      }
  const root = v.color('umber');
  for (let i = 0; i < 7; i++)
    v.line(7, 14, 8, Math.floor(hash2f(i, 1, 2) * 6), 7 + i * 2, 2 + Math.floor(hash2f(i, 4, 2) * 13), root);
  return v;
}
