import { hash2f } from '../../core/rng.ts';
import type { Color } from '../../data/palette.ts';
import { Vox } from '../vox.ts';
import { canvasTent } from './landmarks-camp.ts';
import { minibus } from './vehicles.ts';

export function cafeTable(variant: number): Vox {
  const v = new Vox(25, 25, 13);
  const top = v.color((['bone', 'oak', 'mint'] as Color[])[variant % 3]);
  v.cone(12, 12, 0, 8, 1, 1, v.color('iron')).disc(12, 12, 0, 3, v.color('iron')).disc(12, 12, 8, 6, top);
  const seat = v.color('wood');
  const spots = [
    [2, 11],
    [20, 11],
    [11, 2],
    [11, 20],
  ] as const;
  spots.forEach(([x, y], i) => {
    if ((variant + i) % 4 === 3) return;
    // One stool usually lies on its side.
    if (i === variant % 5) v.box(x, y, 0, 3, 5, 3, seat).box(x, y + 4, 0, 3, 1, 4, v.color('oak'));
    else
      v.box(x, y, 0, 1, 1, 4, seat)
        .box(x + 2, y + 2, 0, 1, 1, 4, seat)
        .box(x, y, 4, 3, 3, 1, v.color('oak'));
  });
  if (variant % 2 === 0) v.box(10, 10, 9, 1, 1, 2, v.color('brick')).box(14, 13, 9, 1, 1, 2, v.color('brick'));
  return v;
}

export function planter(variant: number): Vox {
  const v = new Vox(13, 29, 15);
  const c = v.color(variant % 2 ? 'ash' : 'tile');
  v.box(2, 2, 0, 9, 25, 7, c).box(1, 1, 5, 11, 27, 2, c).box(3, 3, 5, 7, 23, 2, v.color('umber'));
  const g = v.color('leaf');
  for (let y = 5; y < 26; y += 4) v.ball(6, y, 8, 3.4, 2.8, 2.6 + (y % 3) * 0.5, g);
  v.speckle(g, v.color((['red', 'gold', 'rose', 'violet'] as Color[])[variant % 4]), 0.2, variant);
  return v.speckle(g, v.color('moss'), 0.3, variant + 2);
}

export function clockPost(): Vox {
  const v = new Vox(13, 17, 57);
  const c = v.color('pine1');
  v.box(4, 6, 0, 5, 5, 5, c).box(5, 7, 5, 3, 3, 34, c).box(4, 6, 38, 5, 5, 2, c);
  v.box(3, 3, 40, 7, 11, 11, c).box(4, 5, 51, 5, 7, 2, c).box(5, 7, 53, 3, 3, 2, v.color('mustard'));
  for (const x of [2, 10]) {
    for (let y = 4; y < 13; y++)
      for (let z = 41; z < 50; z++) if ((y - 8) ** 2 + (z - 45) ** 2 < 19) v.put(x, y, z, v.color('bone'));
    // It stopped at ten past three.
    v.line(x, 8, 45, x, 11, 45, v.color('ink')).line(x, 8, 45, x, 9, 48, v.color('ink'));
  }
  return v;
}

export function busStop(variant: number): Vox {
  const v = new Vox(23, 53, 35);
  const post = v.color('iron');
  for (const y of [2, 49]) v.box(3, y, 0, 2, 2, 30, post).box(17, y, 0, 2, 2, 30, post);
  v.box(3, 3, 9, 1, 47, 17, v.color('glass'));
  for (let y = 3; y < 50; y += 15) v.box(3, y, 4, 1, 1, 26, post);
  v.box(1, 1, 30, 21, 51, 2, v.color('signblue')).box(1, 1, 32, 21, 51, 1, v.color('ash'));
  v.box(6, 8, 5, 5, 34, 2, v.color('wood'));
  for (const y of [11, 24, 37]) v.box(7, y, 0, 3, 2, 5, post);
  v.box(4, 38, 11, 1, 9, 13, v.color((['mustard', 'coral', 'mint'] as Color[])[variant % 3]));
  if (variant % 2) v.box(3, 18, 9, 1, 13, 17, 0);
  return v;
}

export function noticeStand(variant: number): Vox {
  const v = new Vox(9, 29, 25);
  const wood = v.color('wood');
  v.box(4, 3, 0, 1, 2, 20, v.color('bark')).box(4, 24, 0, 1, 2, 20, v.color('bark'));
  v.box(4, 1, 7, 1, 27, 14, wood).box(2, 0, 21, 5, 29, 2, v.color('tile2'));
  const paper: Color[] = ['snow', 'cream', 'bone', 'rose'];
  for (let i = 0; i < 9; i++) {
    const y = 3 + Math.floor(hash2f(i, variant, 1) * 20);
    const z = 8 + Math.floor(hash2f(i, variant, 2) * 8);
    v.box(5, y, z, 1, 3 + (i % 2), 4, v.color(paper[i % 4])).box(5, y + 1, z + 2, 1, 2, 1, v.color('ash'));
  }
  return v;
}

export function phoneBox(): Vox {
  const v = new Vox(17, 17, 37);
  const c = v.color('mustard');
  v.box(1, 1, 0, 15, 15, 2, v.color('soot'));
  for (const [x, y] of [
    [1, 1],
    [14, 1],
    [1, 14],
    [14, 14],
  ] as const)
    v.box(x, y, 2, 2, 2, 30, c);
  v.box(1, 1, 30, 15, 15, 4, c).box(2, 2, 34, 13, 13, 1, v.color('bone'));
  v.box(2, 3, 4, 1, 11, 26, v.color('glass'))
    .box(3, 2, 4, 11, 1, 26, v.color('glass'))
    .box(3, 14, 4, 11, 1, 26, v.color('glass'));
  v.box(3, 5, 12, 3, 6, 9, v.color('steel')).box(5, 4, 14, 1, 1, 6, v.color('ink'));
  return v;
}

export function hydrant(): Vox {
  const v = new Vox(9, 9, 13);
  const c = v.color('red');
  v.cone(4, 4, 0, 9, 2.2, 2.2, c).disc(4, 4, 0, 3, c).disc(4, 4, 8, 2.8, c).cone(4, 4, 9, 3, 2, 0.6, c);
  v.box(4, 0, 5, 1, 9, 2, v.color('ash')).box(7, 4, 4, 1, 1, 3, v.color('ash'));
  return v;
}

export function fruitCrates(variant: number): Vox {
  const v = new Vox(19, 19, 15);
  const wood = v.color('oak');
  const goods: Color[] = ['orange', 'red', 'lime', 'mustard', 'plum'];
  const crate = (x: number, y: number, z: number, k: number): void => {
    v.box(x, y, z, 8, 8, 4, wood).box(x + 1, y + 1, z + 1, 6, 6, 3, v.color(goods[(k + variant) % 5]));
    for (let i = 0; i < 7; i++)
      v.put(
        x + 1 + Math.floor(hash2f(i, k, variant) * 6),
        y + 1 + Math.floor(hash2f(i, k, 9) * 6),
        z + 4,
        v.color(goods[(k + variant) % 5]),
      );
  };
  crate(1, 1, 0, 0);
  crate(10, 1, 0, 1);
  crate(1, 10, 0, 2);
  if (variant % 3 !== 1) crate(10, 10, 0, 3);
  crate(3, 4, 5, 4);
  return v.speckle(wood, v.color('wood'), 0.25, variant);
}

/** Horn on a mast: it wailed for a whole day, then the current went. */
export function siren(): Vox {
  const v = new Vox(17, 17, 71);
  const c = v.color('ash');
  v.box(7, 7, 0, 3, 3, 62, c).box(6, 6, 0, 5, 5, 3, v.color('steel'));
  for (let z = 6; z < 58; z += 5) v.box(9, 6, z, 2, 5, 1, v.color('iron'));
  v.box(5, 5, 60, 7, 7, 3, v.color('brick'));
  for (const [dx, dy] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ] as const)
    for (let r = 2; r < 8; r++) {
      const s = r < 5 ? 1 : 2;
      v.box(
        8 + dx * r - (dy ? s : 0),
        8 + dy * r - (dx ? s : 0),
        65 - s,
        dy ? s * 2 + 1 : 1,
        dx ? s * 2 + 1 : 1,
        s * 2 + 1,
        v.color('red'),
      );
    }
  v.box(7, 7, 63, 3, 3, 6, v.color('brick'));
  return v;
}

export function dish(variant: number): Vox {
  const v = new Vox(15, 17, 17);
  const c = v.color(variant % 2 ? 'ash' : 'bone');
  v.box(4, 8, 0, 1, 1, 7, v.color('iron')).box(3, 7, 0, 3, 3, 1, v.color('iron'));
  for (let y = -7; y <= 7; y++)
    for (let z = -7; z <= 7; z++) {
      const r = y * y + z * z;
      if (r <= 46) v.put(4 + Math.round(r / 16), 8 + y, 9 + z, c);
    }
  v.line(5, 8, 3, 11, 8, 8, v.color('iron')).box(11, 8, 8, 1, 1, 2, v.color('ink'));
  return v.speckle(c, v.color('bark'), 0.06, variant);
}

/** Water heater on the roof: panel, tank and a frame that rusts. */
export function solarTank(variant: number): Vox {
  const v = new Vox(27, 23, 21);
  for (const y of [3, 18]) v.box(4, y, 0, 1, 1, 13, v.color('iron')).box(22, y, 0, 1, 1, 3, v.color('iron'));
  for (let x = 7; x < 25; x++)
    for (let y = 2; y < 21; y++)
      v.put(x, y, Math.round(13 - (x - 7) * 0.62), v.color(y % 6 === 2 || x === 24 ? 'ash' : 'navy'));
  for (let y = 1; y < 22; y++)
    for (let i = -3; i <= 3; i++)
      for (let k = -3; k <= 3; k++)
        if (i * i + k * k < 11) v.put(4 + i, y, 15 + k, v.color(y === 1 || y === 21 ? 'steel' : 'bone'));
  if (variant % 2) v.box(9, 2, 4, 6, 6, 9, 0);
  return v;
}

export function roofVent(variant: number): Vox {
  const v = new Vox(13, 13, 15);
  const c = v.color('ash');
  if (variant % 2) {
    v.box(2, 2, 0, 9, 9, 8, c).box(1, 1, 8, 11, 11, 2, v.color('steel'));
    for (let y = 4; y < 10; y += 2) v.box(10, y, 2, 1, 1, 5, v.color('iron'));
  } else {
    v.cone(6, 6, 0, 9, 2.4, 2.4, c).cone(6, 6, 9, 3, 4.6, 3, v.color('steel')).disc(6, 6, 12, 2, c);
  }
  return v;
}

export function slide(variant: number): Vox {
  const v = new Vox(45, 13, 27);
  const c = v.color(variant % 2 ? 'mustard' : 'blue');
  const post = v.color('red');
  for (const y of [2, 10])
    v.box(4, y, 0, 1, 1, 24, post).box(12, y, 0, 1, 1, 24, post).box(4, y, 23, 9, 1, 1, post);
  v.box(4, 2, 16, 9, 9, 1, v.color('wood'));
  for (let z = 2; z < 16; z += 3) v.box(3, 2, z, 1, 9, 1, post);
  for (let x = 13; x < 43; x++) {
    const z = Math.max(1, Math.round(16 - (x - 13) * 0.58));
    v.box(x, 3, z, 1, 7, 1, c).box(x, 2, z, 1, 1, 3, post).box(x, 10, z, 1, 1, 3, post);
  }
  return v;
}

export function swing(variant: number): Vox {
  const v = new Vox(21, 45, 31);
  const post = v.color('blue');
  for (const y of [2, 42]) v.line(3, y, 0, 10, y, 28, post).line(17, y, 0, 10, y, 28, post);
  v.box(10, 2, 28, 1, 41, 2, post);
  const rope = v.color('steel');
  [10, 27].forEach((y, i) => {
    // One of the two hangs from a single rope.
    const broken = (variant + i) % 3 === 0;
    v.box(10, y, 7, 1, 1, 21, rope);
    if (!broken) v.box(10, y + 7, 7, 1, 1, 21, rope).box(8, y, 6, 5, 8, 1, v.color('red'));
    else v.line(10, y, 7, 10, y + 2, 0, v.color('red')).line(11, y, 7, 11, y + 2, 0, v.color('red'));
  });
  return v;
}

export function seesaw(variant: number): Vox {
  const v = new Vox(11, 45, 15);
  const c = v.color(variant % 2 ? 'signgreen' : 'orange');
  v.box(3, 21, 0, 5, 4, 5, v.color('iron'));
  for (let y = 1; y < 44; y++) v.box(4, y, 2 + Math.round(y * 0.16), 3, 1, 2, c);
  v.box(5, 6, 4, 1, 1, 5, v.color('ash')).box(3, 6, 8, 5, 1, 1, v.color('ash'));
  v.box(5, 38, 9, 1, 1, 5, v.color('ash')).box(3, 38, 13, 5, 1, 1, v.color('ash'));
  return v;
}

export function hoop(): Vox {
  const v = new Vox(35, 27, 51);
  v.box(12, 12, 0, 3, 3, 40, v.color('steel'))
    .box(11, 11, 0, 5, 5, 3, v.color('soot'))
    .box(14, 13, 37, 8, 1, 2, v.color('steel'));
  v.box(22, 3, 32, 1, 21, 15, v.color('bone'))
    .box(23, 8, 34, 1, 11, 8, v.color('red'))
    .box(23, 9, 35, 1, 9, 6, v.color('bone'));
  for (let a = 0; a < 20; a++)
    v.put(
      Math.round(27 + Math.cos(a * 0.314) * 4),
      Math.round(13 + Math.sin(a * 0.314) * 4),
      34,
      v.color('orange'),
    );
  return v;
}

export function bikeRack(variant: number): Vox {
  const v = new Vox(29, 37, 15);
  const c = v.color('steel');
  for (let y = 3; y < 36; y += 6) v.box(12, y, 0, 1, 1, 9, c).box(17, y, 0, 1, 1, 9, c).box(12, y, 9, 6, 1, 1, c);
  v.box(12, 3, 1, 1, 31, 1, c).box(17, 3, 1, 1, 31, 1, c);
  // One child's bicycle was never fetched.
  const y = 6 + (variant % 4) * 6;
  const tyre = v.color('ink');
  for (const cx of [7, 21])
    for (let a = 0; a < 40; a++)
      v.put(Math.round(cx + Math.cos(a * 0.157) * 5), y, Math.round(5 + Math.sin(a * 0.157) * 5), tyre);
  const f = v.color(variant % 2 ? 'rose' : 'teal');
  v.line(7, y, 5, 13, y, 10, f)
    .line(13, y, 10, 19, y, 10, f)
    .line(21, y, 5, 19, y, 12, f)
    .line(12, y, 5, 19, y, 10, f);
  v.box(11, y, 11, 4, 1, 1, v.color('umber')).box(19, y - 2, 13, 1, 5, 1, c);
  return v;
}

/** White cross on green, as on every first aid box of the game. */
function greenCross(v: Vox, x: number, y: number, z: number, alongX: boolean): void {
  const g = v.color('signgreen');
  const w = v.color('snow');
  const put = (a: number, k: number, c: number): void =>
    void (alongX ? v.put(x + a, y, z + k, c) : v.put(x, y + a, z + k, c));
  for (let a = 0; a < 9; a++) for (let k = 0; k < 9; k++) put(a, k, g);
  for (let a = 1; a < 8; a++) for (let k = 3; k < 6; k++) put(a, k, w);
  for (let a = 3; a < 6; a++) for (let k = 1; k < 8; k++) put(a, k, w);
}

export function ambulance(variant: number): Vox {
  const v = new Vox(43, 21, 25);
  v.stamp(minibus({ body: 'snow', wreck: false }), 1, 1, 0);
  const body = v.slot('body', 'snow');
  v.box(4, 2, 11, 24, 1, 5, body).box(4, 18, 11, 24, 1, 5, body);
  v.box(2, 2, 7, 38, 1, 2, v.color('signgreen')).box(2, 18, 7, 38, 1, 2, v.color('signgreen'));
  greenCross(v, 11, 2, 9, true);
  greenCross(v, 11, 18, 9, true);
  v.box(26, 5, 20, 4, 11, 1, v.color('ash'))
    .box(26, 5, 21, 4, 4, 2, v.color('blue'))
    .box(26, 12, 21, 4, 4, 2, v.color('blue'));
  const top = v.color('signgreen');
  v.box(11, 9, 19, 9, 3, 1, top).box(14, 6, 19, 3, 9, 1, top);
  if (variant % 2)
    v.box(2, 5, 6, 1, 11, 12, v.color('ink')).box(1, 3, 6, 1, 2, 12, body).box(1, 16, 6, 1, 2, 12, body);
  return v;
}

/** Landing mark on a round concrete plate, flush with the ground. */
export function helipad(): Vox {
  const v = new Vox(97, 97, 1);
  const plate = v.color('steel');
  const worn = v.color('felt');
  const paint = v.color('bone');
  for (let y = 0; y < 97; y++)
    for (let x = 0; x < 97; x++) {
      const r = Math.sqrt((x - 48) ** 2 + (y - 48) ** 2);
      if (r > 47.5) continue;
      const ring = r > 38 && r < 43;
      const bar = Math.abs(y - 48) < 20 && Math.abs(Math.abs(x - 48) - 12) < 3;
      const cross = Math.abs(y - 48) < 3 && Math.abs(x - 48) < 12;
      const n = hash2f(x >> 1, y >> 1, 3);
      v.put(
        x,
        y,
        0,
        (ring || bar || cross) && n > 0.2 ? paint : n > 0.86 || x % 32 === 0 || y % 32 === 0 ? worn : plate,
      );
    }
  return v;
}

export function aidTent(variant: number): Vox {
  const v = canvasTent('snow', variant);
  greenCross(v, 28, 4, 5, true);
  greenCross(v, 28, 32, 5, true);
  return v;
}

/** Mouth of the road tunnel; the way through is choked with rubble. Looks to +x. */
export function tunnel(): Vox {
  const v = new Vox(40, 108, 58);
  const rock = v.color('slate');
  const ring = v.color('ash');
  for (let y = 0; y < 108; y++) {
    const h = 46 + Math.round(hash2f(y >> 3, 1, 4) * 8);
    v.box(0, y, 0, 30 + Math.floor(hash2f(y >> 2, 2, 4) * 5), 1, h, rock);
    v.box(0, y, h - 1, 28, 1, 3, v.color('moss'));
  }
  v.speckle(rock, v.color('iron'), 0.17, 5).speckle(rock, v.color('steel'), 0.17, 9);
  for (let y = 14; y < 94; y++) {
    const inner = Math.sqrt(Math.max(0, 1 - ((y - 53.5) / 34) ** 2));
    const outer = Math.sqrt(Math.max(0, 1 - ((y - 53.5) / 40) ** 2));
    const hi = Math.round(outer * 43);
    if (hi > 0) v.box(30, y, 0, 7, 1, hi, ring);
    const lo = Math.round(inner * 37);
    if (lo > 0) v.box(12, y, 0, 28, 1, lo, 0).box(11, y, 0, 1, 1, lo, v.color('ink'));
  }
  for (let i = 0; i < 40; i++) {
    const y = 22 + Math.floor(hash2f(i, 6, 1) * 62);
    const s = 3 + Math.floor(hash2f(i, 6, 2) * 7);
    v.ball(16 + hash2f(i, 6, 3) * 8, y, hash2f(i, 6, 4) * 15, s, s, s * 0.8, i % 3 ? rock : v.color('steel'));
  }
  return v.speckle(ring, v.color('steel'), 0.16, 2);
}
