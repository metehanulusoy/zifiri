import { hash2f } from '../../core/rng.ts';
import { Vox } from '../vox.ts';
import { BACK, legs } from './furniture-kit.ts';

/** Bench saw: the blade stands in a half-cut plank, sawdust lies underneath. */
export function sawBench(variant: number): Vox {
  const v = new Vox(16, 32, 16);
  const c = v.color(variant % 2 ? 'signblue' : 'signgreen');
  legs(v, 2, 5, 13, 26, 8, v.color('iron'));
  v.box(3, 6, 3, 10, 20, 5, c);
  v.box(1, 3, 8, 14, 26, 1, v.color('ash'));
  v.box(1, 3, 8, 14, 1, 1, v.color('steel')).box(1, 28, 8, 14, 1, 1, v.color('steel'));
  // Fence along the cut, then the plank and the blade in it.
  v.box(2, 5, 9, 1, 22, 2, v.color('mustard'));
  const wood = v.color('oak');
  v.box(5, 0, 9, 6, 32, 2, wood);
  for (let y = 0; y < 32; y += 5) v.box(5 + ((y * 3) % 5), y, 10, 1, 4, 1, v.color('wood'));
  v.box(8, 0, 9, 1, 14, 2, v.color('bark'));
  const steel = v.color('snow');
  for (let y = 10; y < 21; y++)
    for (let z = 9; z < 16; z++) if ((y - 15) ** 2 + (z - 9.5) ** 2 < 33) v.put(8, y, z, steel);
  v.box(8, 14, 10, 1, 3, 1, v.color('iron')).put(8, 15, 15, v.color('red'));
  v.box(13, 9, 4, 1, 4, 3, v.color('soot')).put(14, 10, 5, v.color('red')).put(14, 12, 5, v.color('leaf'));
  for (let i = 0; i < 46; i++) {
    const x = 3 + Math.floor(hash2f(i, 1, 5) * 10);
    const y = 8 + Math.floor(hash2f(i, 2, 5) * 16);
    v.put(x, y, 0, v.color('sand'));
    if (i % 3 === 0) v.put(6 + (x % 4), 12 + (y % 7), 1, v.color('sand'));
  }
  return v;
}

/** Brick hearth with a hood, embers that have been cold for days and a pair of bellows. */
export function forge(variant: number): Vox {
  const v = new Vox(16, 32, 30);
  const b = v.color('brick2');
  const e = v.color('gore');
  v.box(BACK, 2, 0, 12, 22, 10, b);
  for (let z = 1; z < 10; z += 3) v.box(14, 2, z, 1, 22, 1, e).box(BACK, 23, z, 12, 1, 1, e);
  for (let z = 0; z < 10; z += 3)
    for (let y = 4 + ((z / 3) % 2) * 3; y < 23; y += 6) v.put(14, y, z + 2, e).put(14, y, z, e);
  v.box(8, 9, 0, 7, 8, 5, v.color('ink')).box(9, 10, 0, 5, 6, 1, v.color('coal'));
  v.box(BACK, 2, 10, 12, 22, 1, v.color('steel')).box(5, 6, 10, 8, 14, 1, v.color('coal'));
  for (let i = 0; i < 40; i++) {
    const x = 5 + Math.floor(hash2f(i, 3, 9) * 8);
    const y = 6 + Math.floor(hash2f(i, 4, 9) * 14);
    v.put(x, y, 11, v.color(variant % 2 ? (i % 3 ? 'coal' : 'ash') : i % 3 ? 'coal' : 'ember'));
  }
  // Hood on two irons, narrowing into the flue.
  const h = v.color('iron');
  v.box(13, 3, 11, 1, 1, 8, h).box(13, 22, 11, 1, 1, 8, h);
  for (let k = 0; k < 7; k++) v.box(BACK, 2 + k, 19 + k, 12 - k, 22 - k * 2, 1, k % 6 === 0 ? v.color('soot') : h);
  v.box(BACK, 9, 26, 5, 8, 4, v.color('soot'));
  // Bellows beside it, tongs and a poker on the edge.
  v.box(5, 25, 3, 7, 6, 1, v.color('wood'))
    .box(5, 26, 4, 7, 4, 4, v.color('tile2'))
    .box(5, 25, 8, 7, 6, 1, v.color('wood'));
  v.box(12, 27, 8, 3, 2, 1, v.color('oak'))
    .box(5, 26, 0, 1, 1, 3, v.color('bark'))
    .box(11, 29, 0, 1, 1, 3, v.color('bark'));
  v.line(14, 5, 11, 10, 8, 12, v.color('ash')).line(14, 6, 11, 10, 10, 12, v.color('ash'));
  return v;
}

/** Anvil on a stump with a hammer on it and a horseshoe that was nearly done. */
export function anvil(variant: number): Vox {
  const v = new Vox(16, 16, 15);
  v.disc(8, 8, 0, 6, v.color('bark')).disc(8, 8, 1, 5.6, v.color('bark'));
  for (let z = 2; z < 6; z++) v.disc(8, 8, z, 5.2, v.color('wood'));
  v.disc(8, 8, 5, 4.6, v.color('oak')).disc(8, 8, 4, 5.4, v.color('iron'));
  const s = v.color('steel');
  v.box(6, 5, 6, 4, 6, 1, s).box(7, 6, 7, 2, 4, 1, s).box(6, 4, 8, 4, 8, 1, s).box(5, 3, 9, 5, 10, 2, s);
  v.box(6, 1, 9, 3, 2, 2, s).box(7, 0, 10, 1, 1, 1, s).box(5, 3, 10, 5, 10, 1, v.color('ash'));
  if (variant % 2)
    v.box(6, 5, 11, 3, 1, 1, v.color('ember'))
      .box(6, 6, 11, 1, 3, 1, v.color('ember'))
      .box(8, 6, 11, 1, 3, 1, v.color('ember'));
  else v.box(5, 8, 11, 8, 1, 1, v.color('oak')).box(4, 7, 11, 2, 3, 2, v.color('iron'));
  v.box(12, 11, 0, 3, 3, 3, v.color('signblue')).box(13, 12, 2, 1, 1, 1, v.color('water'));
  return v;
}

/** Water turbine with its generator on a concrete base; the pipe comes out of the floor. */
export function turbine(variant: number): Vox {
  const v = new Vox(32, 48, 29);
  const c = v.color(variant % 2 ? 'signblue' : 'signgreen');
  const e = v.color(variant % 2 ? 'navy' : 'pine1');
  const y = v.color('mustard');
  const s = v.color('steel');
  v.box(1, 1, 0, 30, 46, 3, v.color('ash')).box(1, 1, 0, 30, 46, 1, v.color('steel'));
  for (let k = 0; k < 46; k += 6) v.box(30, 1 + k, 1, 1, 3, 2, y).box(1 + ((k * 2) % 28), 46, 1, 3, 1, 2, y);
  // Lying cylinder along y, built from slices.
  const slice = (y0: number, y1: number, r: number, col: number): void => {
    for (let j = y0; j < y1; j++)
      for (let x = 0; x < 32; x++)
        for (let z = 3; z < 29; z++) if ((x - 15.5) ** 2 + (z - 14.5) ** 2 < r * r) v.put(x, j, z, col);
  };
  slice(4, 7, 9, e);
  slice(7, 24, 11, c);
  slice(12, 13, 11.6, e);
  slice(18, 19, 11.6, e);
  slice(24, 27, 8, e);
  slice(27, 31, 4, y);
  slice(31, 33, 9, s);
  slice(33, 42, 12, v.color('steel'));
  slice(37, 38, 12.6, v.color('iron'));
  slice(42, 45, 7, v.color('iron'));
  // Cooling slots, plate, hatch with handles and the pressure gauge.
  for (let k = 0; k < 5; k++) v.box(25, 9 + k * 3, 12, 2, 1, 6, v.color('soot'));
  v.box(12, 9, 25, 7, 8, 1, e).box(13, 10, 26, 5, 6, 1, v.color('snow')).box(14, 11, 27, 3, 1, 1, v.color('red'));
  v.box(6, 5, 3, 3, 20, 4, v.color('iron')).box(23, 5, 3, 3, 20, 4, v.color('iron'));
  v.pill(13, 36, 26, 5, 5, 2, v.color('red')).box(15, 38, 28, 1, 1, 1, v.color('soot'));
  v.pill(26, 34, 3, 5, 6, 5, s)
    .box(28, 36, 8, 2, 2, 6, s)
    .pill(27, 35, 14, 4, 4, 3, v.color('snow'))
    .box(30, 36, 15, 1, 1, 1, v.color('red'));
  return v;
}

/** Loose boards on the floor, one across the others. */
export function planks(variant: number): Vox {
  const v = new Vox(38, 20, 4);
  const tones = ['oak', 'wood', 'sand'] as const;
  for (let i = 0; i < 2 + (variant % 2); i++) {
    const c = v.color(tones[(i + variant) % 3]);
    const x = (i * 5 + variant * 3) % 8;
    v.box(x, 2 + i * 5, 0, 30, 4, 1, c);
    for (const e of [x + 1, x + 28]) v.put(e, 3 + i * 5, 0, v.color('iron')).put(e, 4 + i * 5, 0, v.color('iron'));
  }
  const top = v.color(tones[(variant + 2) % 3]);
  for (let i = 0; i < 26; i++) v.box(5 + i, 15 - ((i * (3 + (variant % 3))) >> 3), 1, 1, 4, 1, top);
  return v;
}

/** A low heap of sawdust with a few chips. */
export function sawdust(variant: number): Vox {
  const v = new Vox(20, 18, 4);
  const c = v.color('sand');
  v.disc(9, 8, 0, 7.4, c).disc(10, 9, 0, 6.6, c).disc(9, 9, 1, 4.6, c).disc(9, 8, 2, 2.2, v.color('cream'));
  for (let i = 0; i < 12; i++)
    v.put(2 + ((i * 7 + variant * 3) % 16), 2 + ((i * 5 + variant) % 14), 1, v.color(i % 2 ? 'oak' : 'wood'));
  return v;
}
