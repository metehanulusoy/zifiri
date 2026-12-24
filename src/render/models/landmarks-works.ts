import { hash2f } from '../../core/rng.ts';
import type { Color } from '../../data/palette.ts';
import { Vox } from '../vox.ts';

/** Lies flat with its axis along x. */
function pipe(v: Vox, x0: number, x1: number, y: number, z: number, r: number, c: number, hollow = 0): void {
  for (let i = -r; i <= r; i++)
    for (let k = -r; k <= r; k++) {
      const q = i * i + k * k;
      if (q <= r * r + 0.5) v.box(x0, y + i, z + k, x1 - x0, 1, 1, c);
      if (hollow && q <= (r - 1) * (r - 1)) v.put(x0, y + i, z + k, hollow).put(x1 - 1, y + i, z + k, hollow);
    }
}

export function waterTower(variant: number): Vox {
  const v = new Vox(47, 47, 96);
  const leg = v.color('iron');
  const c = v.color((['signblue', 'brick', 'ash'] as Color[])[variant % 3]);
  for (const [sx, sy] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ] as const)
    for (let z = 0; z < 60; z++)
      v.box(Math.round(22 + sx * (17 - z * 0.1)), Math.round(22 + sy * (17 - z * 0.1)), z, 3, 3, 1, leg);
  for (let z = 0; z < 60; z += 1) {
    const t = (z % 20) / 20;
    const r = 17 - z * 0.1;
    for (const s of [-1, 1]) {
      const a = Math.round(23 - r + 2 * r * t);
      v.put(a, Math.round(23 + s * r), z, leg).put(Math.round(23 + s * r), a, z, leg);
      v.put(Math.round(23 + r - 2 * r * t), Math.round(23 + s * r), z, leg);
    }
  }
  v.box(22, 22, 0, 3, 3, 62, v.color('steel'));
  v.cone(23, 23, 58, 3, 19, 21, v.color('steel'))
    .cone(23, 23, 61, 24, 20, 20, c)
    .cone(23, 23, 85, 8, 20, 4, v.color('slate'));
  for (const z of [61, 72, 84]) v.cone(23, 23, z, 1, 20.5, 20.5, v.color('steel'));
  for (let a = 0; a < 40; a++) {
    const t = (a / 40) * Math.PI * 2;
    v.box(Math.round(23 + Math.cos(t) * 22), Math.round(23 + Math.sin(t) * 22), 61, 1, 1, a % 4 ? 1 : 5, leg);
  }
  return v.speckle(c, v.color('bark'), 0.07, variant);
}

export function gasPump(variant: number): Vox {
  const v = new Vox(15, 19, 29);
  const c = v.color((['red', 'mustard', 'signgreen'] as Color[])[variant % 3]);
  v.box(1, 1, 0, 13, 17, 2, v.color('ash'));
  v.pill(3, 4, 2, 9, 11, 21, c).box(4, 5, 23, 7, 9, 2, v.color('bone'));
  for (const x of [3, 11])
    v.box(x, 6, 13, 1, 7, 6, v.color('ink'))
      .box(x, 7, 15, 1, 5, 2, v.color('lamp'))
      .box(x, 6, 6, 1, 7, 5, v.color('bone'));
  v.line(7, 15, 18, 7, 17, 9, v.color('ink'))
    .line(7, 17, 9, 7, 15, 5, v.color('ink'))
    .box(6, 14, 16, 3, 2, 4, v.color('soot'));
  return v.speckle(c, v.color('bark'), 0.05, variant);
}

export function priceBoard(variant: number): Vox {
  const v = new Vox(9, 29, 47);
  const c = v.color((['red', 'mustard', 'signgreen'] as Color[])[variant % 3]);
  v.box(3, 4, 0, 3, 2, 42, v.color('steel')).box(3, 23, 0, 3, 2, 42, v.color('steel'));
  v.box(2, 1, 14, 5, 27, 31, v.color('bone')).box(2, 1, 36, 5, 27, 9, c);
  for (const x of [1, 7])
    for (let r = 0; r < 3; r++) {
      v.box(x, 4, 17 + r * 6, 1, 6, 3, c);
      for (let k = 0; k < 3; k++)
        if (hash2f(r, k, variant) > 0.25)
          v.box(x, 13 + k * 4, 17 + r * 6, 1, 3, 4, v.color('ink')).put(x, 14 + k * 4, 19 + r * 6, v.color('bone'));
    }
  return v;
}

export function pallets(variant: number): Vox {
  const v = new Vox(19, 19, 22);
  const c = v.color('oak');
  const n = 2 + (variant % 4);
  for (let i = 0; i < n; i++) {
    const s = i % 2;
    const z = i * 4;
    for (const y of [1, 8, 15]) v.box(1 + s, y, z, 16, 3, 2, v.color('wood'));
    for (let x = 1; x < 17; x += 4) v.box(x + s, 1, z + 2, 3, 17, 1, c);
  }
  return v.speckle(c, v.color('sand'), 0.18, variant);
}

export function spool(variant: number): Vox {
  const v = new Vox(19, 21, 21);
  const wood = v.color('oak');
  const wire = v.color(variant % 2 ? 'ink' : 'orange');
  for (let i = -9; i <= 9; i++)
    for (let k = -9; k <= 9; k++) {
      const q = i * i + k * k;
      if (q <= 84)
        v.box(9 + i, 2, 10 + k, 1, 2, 1, q < 6 ? v.color('ink') : wood).box(
          9 + i,
          17,
          10 + k,
          1,
          2,
          1,
          q < 6 ? v.color('ink') : wood,
        );
      if (q <= 40 + (variant % 3) * 8) v.box(9 + i, 4, 10 + k, 1, 13, 1, wire);
    }
  return v.speckle(wood, v.color('wood'), 0.3, variant).speckle(wire, v.color('soot'), 0.25, variant + 1);
}

export function pipes(variant: number): Vox {
  const v = new Vox(51, 21, 19);
  const c = v.color((['steel', 'tile', 'ash'] as Color[])[variant % 3]);
  const dark = v.color('ink');
  for (const [y, z] of [
    [4, 4],
    [10, 4],
    [16, 4],
    [7, 9],
    [13, 9],
    [10, 14],
  ] as const) {
    if (z === 14 && variant % 2) continue;
    const slip = Math.floor(hash2f(y, z, variant) * 4);
    pipe(v, 1 + slip, 47 + slip, y, z, 3, c, dark);
  }
  v.box(6, 0, 0, 2, 21, 2, v.color('wood')).box(42, 0, 0, 2, 21, 2, v.color('wood'));
  return v.speckle(c, v.color('bark'), 0.12, variant);
}

export function lumber(variant: number): Vox {
  const v = new Vox(45, 21, 19);
  const c = v.color('oak');
  for (const x of [6, 21, 36]) v.box(x, 1, 0, 2, 19, 2, v.color('bark'));
  for (let z = 0; z < 4 - (variant % 2); z++)
    for (let y = 0; y < 5; y++) {
      const slip = Math.floor(hash2f(y, z, variant) * 4);
      v.box(1 + slip, 1 + y * 4, 2 + z * 4, 40, 3, 3, c).box(
        1 + slip,
        1 + y * 4,
        2 + z * 4,
        1,
        3,
        3,
        v.color('sand'),
      );
    }
  return v.speckle(c, v.color('wood'), 0.22, variant).speckle(c, v.color('sand'), 0.12, variant + 1);
}

/** Mountain of scrap metal: doors, wheels, a washing machine, half a car. */
export function scrap(variant: number): Vox {
  const v = new Vox(41, 41, 25);
  const colors: Color[] = ['steel', 'bark', 'iron', 'ash', 'brick', 'signblue', 'mustard', 'teal'];
  for (let i = 0; i < 46; i++) {
    const a = hash2f(i, variant, 1) * 6.283;
    const r = hash2f(i, variant, 2) * 16;
    const x = 20 + Math.cos(a) * r;
    const y = 20 + Math.sin(a) * r;
    const top = Math.round((1 - r / 18) * 14 * hash2f(i, variant, 5)) + 2;
    const w = 3 + Math.floor(hash2f(i, variant, 3) * 8);
    const l = 3 + Math.floor(hash2f(i, variant, 4) * 6);
    v.box(Math.round(x - w / 2), Math.round(y - l / 2), 0, w, l, top, v.color(colors[i % 8]));
    if (i % 6 === 0) v.line(x, y, top, x + 5 - (i % 11), y + 4 - (i % 9), top + 6, v.color('iron'));
  }
  pipe(v, 12, 15, 30, 5, 4, v.color('ink'), v.color('steel'));
  pipe(v, 25, 28, 9, 6, 4, v.color('ink'), v.color('steel'));
  return v.speckle(v.color('steel'), v.color('bark'), 0.3, variant);
}

export function transformer(variant: number): Vox {
  const v = new Vox(29, 37, 39);
  const c = v.color(variant % 2 ? 'signgreen' : 'ash');
  v.box(2, 2, 0, 25, 33, 3, v.color('steel')).box(5, 6, 3, 18, 25, 19, c);
  for (let y = 8; y < 30; y += 3) v.box(23, y, 5, 3, 1, 15, c).box(2, y, 5, 3, 1, 15, c);
  for (const y of [10, 18, 26]) {
    v.box(13, y, 22, 2, 2, 9, v.color('bone'));
    for (let z = 23; z < 31; z += 2) v.box(12, y - 1, z, 4, 4, 1, v.color('tile'));
    v.box(13, y, 31, 2, 2, 3, v.color('iron'));
  }
  v.box(26, 15, 8, 1, 7, 7, v.color('mustard')).line(26, 18, 14, 26, 18, 9, v.color('ink'));
  return v.speckle(c, v.color('bark'), 0.06, variant);
}

export function forklift(variant: number): Vox {
  const v = new Vox(33, 19, 31);
  const c = v.color(variant % 2 ? 'orange' : 'mustard');
  for (const x of [6, 18])
    for (const y of [2, 14])
      for (let i = -3; i <= 3; i++)
        for (let k = 0; k < 7; k++) if (i * i + (k - 3) ** 2 < 11) v.box(x + i, y, k, 1, 3, 1, v.color('ink'));
  v.pill(2, 3, 3, 19, 13, 8, c)
    .box(2, 3, 11, 6, 13, 4, c)
    .box(9, 6, 11, 5, 7, 2, v.color('umber'))
    .box(8, 6, 13, 2, 7, 6, v.color('umber'));
  for (const y of [3, 15]) v.box(6, y, 14, 1, 1, 14, v.color('iron')).box(19, y, 10, 1, 1, 18, v.color('iron'));
  v.box(6, 3, 27, 14, 13, 1, c);
  for (const y of [5, 12]) v.box(22, y, 0, 2, 2, 29, v.color('iron')).box(24, y, 1, 8, 2, 1, v.color('steel'));
  return v.speckle(c, v.color('bark'), 0.08, variant);
}

/** Brick chimney of the tea factory, seen from half the valley. */
export function smokestack(): Vox {
  const v = new Vox(31, 31, 132);
  const c = v.color('brick');
  v.box(3, 3, 0, 25, 25, 12, c).box(2, 2, 11, 27, 27, 2, v.color('ash'));
  v.cone(15, 15, 13, 112, 9.5, 6, c);
  v.speckle(c, v.color('brick2'), 0.25, 3).speckle(c, v.color('tile'), 0.14, 5);
  for (const z of [40, 68, 96]) v.cone(15, 15, z, 2, 10 - z * 0.03, 10 - z * 0.03, v.color('iron'));
  v.cone(15, 15, 122, 5, 7.4, 7.4, v.color('soot')).disc(15, 15, 126, 5, v.color('ink'));
  for (let z = 14; z < 122; z += 3) v.box(Math.round(24.5 - (z - 13) * 0.03), 13, z, 2, 5, 1, v.color('iron'));
  return v;
}

export function tyreStack(variant: number): Vox {
  const v = new Vox(21, 21, 19);
  const c = v.color('ink');
  const n = 2 + (variant % 3);
  for (let i = 0; i < n; i++) {
    const x = 7 + (i % 2);
    v.cone(x, 8, i * 4, 4, 6, 6, c)
      .cone(x, 8, i * 4, 4, 2.6, 2.6, 0)
      .cone(x, 8, i * 4 + 3, 1, 6, 6, v.color('soot'))
      .cone(x, 8, i * 4 + 3, 1, 2.6, 2.6, 0);
  }
  if (variant % 2)
    for (let i = -5; i <= 5; i++)
      for (let k = 0; k < 11; k++) {
        const q = i * i + (k - 5) ** 2;
        if (q < 30 && q > 6) v.box(14 + i, 16, k, 1, 4, 1, c);
      }
  return v;
}

/** Ground station antenna on a lattice foot. */
export function bigDish(variant: number): Vox {
  const v = new Vox(45, 45, 54);
  const c = v.color('bone');
  v.box(10, 10, 0, 25, 25, 3, v.color('ash'));
  for (const [x, y] of [
    [12, 12],
    [30, 12],
    [12, 30],
    [30, 30],
  ] as const)
    v.line(x, y, 3, 21, 21, 22, v.color('iron')).line(x + 1, y, 3, 22, 21, 22, v.color('iron'));
  v.box(20, 20, 20, 5, 5, 6, v.color('steel'));
  for (let a = -20; a <= 20; a++)
    for (let b = -20; b <= 20; b++) {
      const q = a * a + b * b;
      if (q > 400) continue;
      // The bowl leans back and looks up at the ridge.
      const deep = q / 46;
      const x = 20 + deep * 0.86 - b * 0.5;
      const z = 30 + b * 0.86 + deep * 0.5;
      for (const s of [0, 1]) v.put(Math.round(x) - s, 22 + a, Math.round(z), q > 360 ? v.color('steel') : c);
    }
  v.line(22, 22, 30, 36, 22, 40, v.color('iron')).box(35, 21, 39, 3, 3, 3, v.color('red'));
  return v.speckle(c, v.color('ash'), 0.12, variant);
}

export function airShaft(variant: number): Vox {
  const v = new Vox(19, 19, 25);
  const c = v.color('ash');
  v.box(2, 2, 0, 15, 15, 18, c).box(1, 1, 18, 17, 17, 3, v.color('steel'));
  for (let y = 4; y < 15; y += 2)
    v.box(17, y, 6, 1, 1, 9, v.color('ink'))
      .box(1, y, 6, 1, 1, 9, v.color('ink'))
      .box(y, 17, 6, 1, 1, 9, v.color('ink'));
  return v.speckle(c, v.color('steel'), 0.2, variant).speckle(c, v.color('moss'), 0.06, variant + 3);
}
