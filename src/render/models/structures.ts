import { hash2f } from '../../core/rng.ts';
import { Vox } from '../vox.ts';

/**
 * Player-built things. Edge structures (barricade, walls, door, electric fence) are 18 voxels long
 * along y and thin along x, so they sit on the line between two tiles and overlap by one voxel.
 */
export function barricade(damage: number, seed: number): Vox {
  const v = new Vox(7, 18, 17);
  const w = v.color('wood');
  const o = v.color('oak');
  const b = v.color('bark');
  v.box(2, 1, 0, 3, 2, 14, b).box(2, 15, 0, 3, 2, 13, b);
  // Uneven planks nailed across the posts.
  const planks = [
    [1, 3],
    [5, 3],
    [9, 3],
    [12, 2],
  ];
  planks.forEach(([z, h], i) => {
    if (damage > i && i > 0) return;
    const from = Math.floor(hash2f(i, seed, 1) * 2);
    const to = 18 - Math.floor(hash2f(i, seed, 2) * 2);
    const drop = damage > 2 && i === 0 ? 1 : 0;
    v.box(4, from, z - drop, 1, to - from, h, i % 2 ? o : w);
    v.box(3, from, z - drop, 1, to - from, h, i % 2 ? w : b);
  });
  for (const y of [5, 9, 13])
    if (hash2f(y, seed, 4) > damage * 0.28) v.box(4, y, 0, 1, 2, 12 + Math.floor(hash2f(y, seed, 3) * 4), o);
  return v.speckle(o, w, 0.2, seed).speckle(w, b, 0.14, seed + 1);
}

export function reinforced(damage: number, seed: number): Vox {
  const v = new Vox(8, 18, 20);
  const w = v.color('wood');
  const s = v.color('steel');
  v.box(2, 0, 0, 4, 18, 18, w);
  for (let y = 0; y < 18; y += 4) v.box(1, y, 0, 6, 1, 18, v.color('bark'));
  v.box(1, 0, 3, 6, 18, 3, s).box(1, 0, 12, 6, 18, 3, s);
  for (const y of [2, 8, 14]) for (const z of [4, 13]) v.put(6, y, z, v.color('ash')).put(1, y, z, v.color('ash'));
  hurt(v, damage, seed);
  return v.speckle(w, v.color('bark'), 0.18, seed);
}

export function steelWall(damage: number, seed: number): Vox {
  const v = new Vox(8, 18, 22);
  const s = v.color('steel');
  v.box(1, 0, 0, 6, 18, 20, s);
  v.box(0, 0, 0, 8, 1, 21, v.color('iron')).box(0, 17, 0, 8, 1, 21, v.color('iron'));
  v.box(0, 8, 0, 8, 2, 21, v.color('iron'));
  v.box(0, 0, 19, 8, 18, 2, v.color('ash'));
  for (const y of [3, 6, 11, 14])
    for (const z of [3, 10, 16]) v.put(7, y, z, v.color('ash')).put(0, y, z, v.color('ash'));
  hurt(v, damage, seed);
  return v.speckle(s, v.color('slate'), 0.12, seed);
}

/** Bites holes into the upper half, so a wall about to fall can be told apart at a glance. */
function hurt(v: Vox, damage: number, seed: number): void {
  if (damage <= 0) return;
  v.paint((c, x, y, z) => {
    const n = hash2f(y >> 1, (z >> 1) + 40, seed);
    const edge = z / v.h;
    return n < damage * 0.13 * (0.4 + edge * 1.3) && x >= 0 ? 0 : c;
  });
}

export function gate(open: boolean, damage: number): Vox {
  const v = new Vox(19, 18, 21);
  const w = v.color('oak');
  const b = v.color('bark');
  v.box(7, 0, 0, 4, 2, 20, b).box(7, 16, 0, 4, 2, 20, b);
  if (open) {
    v.box(9, 1, 1, 10, 2, 16, w);
    v.box(9, 1, 4, 10, 2, 2, v.color('steel')).box(9, 1, 12, 10, 2, 2, v.color('steel'));
  } else {
    v.box(8, 2, 1, 2, 14, 16, w);
    v.box(7, 2, 4, 4, 14, 2, v.color('steel')).box(7, 2, 12, 4, 14, 2, v.color('steel'));
    v.box(10, 12, 8, 1, 2, 2, v.color('mustard'));
    for (let y = 4; y < 16; y += 4) v.box(8, y, 1, 2, 1, 16, b);
  }
  hurt(v, damage, 5);
  return v;
}

export function electricFence(on: boolean, damage: number): Vox {
  const v = new Vox(7, 18, 21);
  const p = v.color('iron');
  v.box(2, 0, 0, 3, 2, 20, p).box(2, 16, 0, 3, 2, 20, p);
  const wire = on ? v.color('sky', true) : v.color('ash');
  for (const z of [4, 9, 14, 18]) {
    if (damage > 2 && z === 14) continue;
    v.box(3, 0, z, 1, 18, 1, wire);
    v.box(4, 0, z, 1, 2, 1, v.color('bone')).box(4, 16, z, 1, 2, 1, v.color('bone'));
  }
  v.box(4, 7, 8, 1, 4, 5, v.color('mustard'));
  v.box(5, 8, 9, 1, 1, 3, v.color('ink'));
  return v;
}

/** Coils of razor wire filling one tile. */
export function barbed(seed: number, damage: number): Vox {
  const v = new Vox(18, 18, 11);
  const a = v.color('steel');
  const b = v.color('ash');
  for (let k = 0; k < 3; k++)
    for (let i = 0; i < 26 - damage * 6; i++) {
      const t = i / 26 + hash2f(k, seed, 1);
      const y = (i / (26 - damage * 6)) * 17;
      const r = 4.6;
      v.put(
        Math.round(4 + k * 5 + Math.cos(t * 19) * r * 0.6),
        Math.round(y),
        Math.round(4.5 + Math.sin(t * 19) * r),
        i % 3 === 0 ? b : a,
      );
    }
  v.box(8, 0, 0, 1, 1, 9, v.color('bark')).box(8, 17, 0, 1, 1, 9, v.color('bark'));
  return v;
}

export function spikes(left: number): Vox {
  const v = new Vox(18, 18, 8);
  const dirt = v.color('umber');
  v.box(1, 1, 0, 16, 16, 1, dirt);
  v.box(0, 0, 0, 18, 1, 2, v.color('bark')).box(0, 17, 0, 18, 1, 2, v.color('bark'));
  v.box(0, 0, 0, 1, 18, 2, v.color('bark')).box(17, 0, 0, 1, 18, 2, v.color('bark'));
  let n = 0;
  for (let y = 3; y < 17; y += 4)
    for (let x = 3; x < 17; x += 4) {
      if (n++ >= left * 2) continue;
      v.box(x, y, 0, 2, 2, 5, v.color('oak')).box(x, y, 5, 1, 1, 2, v.color('sand'));
    }
  return v;
}

/** Floodlight on a post; the lamp looks along +x. */
export function projector(on: boolean): Vox {
  const v = new Vox(17, 15, 27);
  const p = v.color('iron');
  v.box(6, 6, 0, 3, 3, 16, p);
  v.box(3, 7, 0, 9, 1, 2, p).box(7, 3, 0, 1, 9, 2, p);
  v.pill(4, 3, 15, 8, 9, 9, v.color('steel'));
  v.box(4, 3, 23, 8, 9, 1, v.color('ash'));
  v.box(12, 3, 15, 1, 9, 9, v.color('slate'));
  v.box(12, 4, 16, 1, 7, 7, on ? v.color('lamp', true) : v.color('bone'));
  return v;
}

export function generator(on: boolean): Vox {
  const v = new Vox(20, 16, 14);
  const y = v.color('mustard');
  v.box(1, 1, 0, 18, 14, 2, v.color('soot'));
  v.pill(2, 2, 2, 12, 12, 8, y);
  v.box(4, 4, 10, 6, 8, 2, v.color('coal'));
  v.pill(13, 3, 2, 6, 10, 8, v.color('iron'));
  v.box(2, 1, 11, 12, 1, 1, v.color('soot')).box(2, 14, 11, 12, 1, 1, v.color('soot'));
  v.box(2, 1, 2, 1, 1, 10, v.color('soot')).box(13, 14, 2, 1, 1, 10, v.color('soot'));
  for (let z = 3; z < 9; z += 2) v.box(18, 4, z, 1, 8, 1, v.color('coal'));
  v.box(18, 12, 8, 1, 1, 1, on ? v.color('led', true) : v.color('red'));
  v.box(14, 14, 9, 2, 1, 1, on ? v.color('led', true) : v.color('brick'));
  return v;
}

/** Nail turret; the head looks along +x and is drawn at its own angle. */
export function turretBase(): Vox {
  const v = new Vox(17, 17, 10);
  v.pill(3, 3, 0, 11, 11, 3, v.color('iron'));
  v.cone(8, 8, 3, 6, 2, 1.6, v.color('steel'));
  v.box(1, 7, 0, 15, 3, 1, v.color('soot')).box(7, 1, 0, 3, 15, 1, v.color('soot'));
  return v;
}

export function turretHead(on: boolean): Vox {
  const v = new Vox(23, 13, 18);
  v.pill(6, 3, 9, 9, 7, 6, v.color('mustard'));
  v.box(14, 4, 11, 8, 2, 2, v.color('iron')).box(14, 7, 11, 8, 2, 2, v.color('iron'));
  v.box(7, 1, 10, 5, 2, 4, v.color('soot'));
  v.box(13, 5, 15, 2, 3, 1, on ? v.color('red', true) : v.color('soot'));
  return v;
}

export function rainCatcher(fill: number): Vox {
  const v = new Vox(18, 18, 18);
  const w = v.color('wood');
  for (const [x, y] of [
    [1, 1],
    [15, 1],
    [1, 15],
    [15, 15],
  ])
    v.box(x, y, 0, 2, 2, 15, v.color('bark'));
  v.cone(8, 8, 0, 9, 5.5, 5.5, v.color('blue')).cone(8, 8, 2, 7, 4.4, 4.4, 0);
  if (fill > 0) v.disc(8, 8, 2 + Math.round(fill * 5), 4.4, v.color('water'));
  for (let z = 0; z < 4; z++) v.box(1 + z, 1 + z, 15 - z, 16 - z * 2, 16 - z * 2, 1, v.color('mint'));
  v.box(6, 6, 11, 5, 5, 4, 0);
  return v.speckle(w, v.color('bark'), 0.1, 2);
}

export function garden(stage: number, seed: number): Vox {
  const v = new Vox(18, 18, 13);
  v.box(0, 0, 0, 18, 18, 3, v.color('bark'));
  v.box(1, 1, 2, 16, 16, 1, v.color('umber'));
  for (let y = 3; y < 17; y += 5)
    for (let x = 3; x < 17; x += 4) {
      const h = 1 + Math.round(stage * 5 + hash2f(x, y, seed));
      v.box(x, y, 3, 1, 1, h, v.color('moss'));
      if (stage > 0.3) v.box(x - 1, y - 1, 2 + h, 3, 3, 1, v.color('leaf'));
      if (stage >= 1) v.box(x, y, 3 + h, 2, 2, 2, v.color((x + y) % 2 ? 'red' : 'mustard'));
    }
  return v;
}

export function workbench(level: number): Vox {
  const v = new Vox(18, 28, 22);
  const top = v.color('oak');
  for (const [x, y] of [
    [2, 1],
    [13, 1],
    [2, 25],
    [13, 25],
  ])
    v.box(x, y, 0, 3, 3, 8, v.color('bark'));
  v.box(1, 0, 8, 16, 28, 2, top);
  v.box(2, 3, 3, 13, 22, 1, v.color('wood'));
  v.box(6, 4, 10, 5, 4, 3, v.color('steel')).box(8, 14, 10, 6, 2, 1, v.color('ash'));
  v.box(1, 0, 10, 2, 28, 9, v.color('wood'));
  v.box(3, 6, 14, 1, 1, 4, v.color('red'))
    .box(3, 10, 13, 1, 2, 5, v.color('steel'))
    .box(3, 15, 14, 1, 1, 4, v.color('blue'));
  if (level > 1) v.box(9, 20, 10, 5, 6, 5, v.color('signgreen')).box(11, 22, 15, 1, 2, 3, v.color('steel'));
  if (level > 2) v.box(12, 8, 10, 3, 4, 7, v.color('mustard')).box(3, 20, 14, 1, 5, 4, v.color('iron'));
  return v.speckle(top, v.color('wood'), 0.16, 3);
}

export function infirmary(): Vox {
  const v = new Vox(18, 28, 16);
  v.box(2, 1, 0, 2, 2, 7, v.color('ash'))
    .box(13, 1, 0, 2, 2, 7, v.color('ash'))
    .box(2, 25, 0, 2, 2, 7, v.color('ash'))
    .box(13, 25, 0, 2, 2, 7, v.color('ash'));
  v.box(1, 0, 6, 16, 28, 2, v.color('ash'));
  v.pill(2, 1, 8, 14, 26, 2, v.color('snow'));
  v.pill(4, 2, 10, 10, 5, 2, v.color('sky'));
  v.box(1, 0, 8, 16, 1, 7, v.color('signgreen'));
  v.box(7, 0, 9, 4, 1, 5, v.color('snow')).box(5, 0, 11, 8, 1, 1, v.color('snow'));
  return v;
}

export function bed(color: 'blue' | 'brick' | 'signgreen' = 'blue'): Vox {
  const v = new Vox(18, 28, 12);
  v.box(1, 0, 0, 16, 28, 4, v.color('wood'));
  v.box(1, 0, 4, 16, 1, 7, v.color('bark'));
  v.box(2, 1, 4, 14, 26, 2, v.color('bone'));
  v.box(2, 9, 5, 14, 18, 2, v.slot('blanket', color));
  v.box(2, 9, 6, 14, 2, 1, v.color('snow'));
  v.pill(4, 2, 6, 10, 5, 2, v.color('snow'));
  return v;
}

export function radio(on: boolean): Vox {
  const v = new Vox(18, 18, 30);
  v.box(2, 1, 0, 14, 16, 8, v.color('wood'));
  v.box(4, 3, 8, 9, 12, 7, v.color('olive'));
  v.box(13, 4, 10, 1, 4, 4, on ? v.color('gold', true) : v.color('soot'));
  v.box(13, 10, 9, 1, 2, 2, v.color('bone')).box(13, 13, 9, 1, 1, 1, on ? v.color('led', true) : v.color('red'));
  v.line(6, 5, 15, 5, 3, 29, v.color('ash'));
  return v;
}

export function campfire(lit: boolean): Vox {
  const v = new Vox(15, 15, 12);
  const s = v.color('slate');
  for (let a = 0; a < 12; a++)
    v.box(
      6 + Math.round(Math.cos(a * 0.524) * 5),
      6 + Math.round(Math.sin(a * 0.524) * 5),
      0,
      2,
      2,
      2,
      a % 3 ? s : v.color('steel'),
    );
  v.line(3, 5, 1, 11, 9, 2, v.color('bark')).line(4, 10, 1, 10, 4, 2, v.color('bark'));
  if (!lit) v.disc(7, 7, 1, 2.5, v.color('coal'));
  return v;
}

export function chest(open: boolean): Vox {
  const v = new Vox(14, 18, 12);
  v.box(1, 1, 0, 12, 16, 8, v.color('wood'));
  if (open) v.box(1, 1, 7, 12, 16, 1, v.color('umber'));
  else v.pill(1, 1, 8, 12, 16, 2, v.color('oak'));
  for (const y of [1, 8, 16]) v.box(0, y, 0, 14, 1, 9, v.color('iron'));
  v.box(13, 8, 5, 1, 2, 2, v.color('mustard'));
  return v;
}

export function torchStand(lit: boolean): Vox {
  const v = new Vox(9, 9, 20);
  v.box(4, 4, 0, 1, 1, 14, v.color('wood')).box(3, 3, 0, 3, 3, 1, v.color('bark'));
  v.box(3, 3, 13, 3, 3, 2, v.color('iron'));
  if (lit) v.box(3, 3, 15, 3, 3, 2, v.color('orange', true)).box(4, 4, 17, 1, 1, 2, v.color('gold', true));
  return v;
}
