import type { Color } from '../../data/palette.ts';
import { Vox } from '../vox.ts';
import { BACK, edgeOf, heap, pick } from './furniture-kit.ts';

/** Bathtub along the wall: 0 dry, 1 filled as a store of water, 2 with a curtain half torn down. */
export function bathtub(variant: number): Vox {
  const v = new Vox(16, 32, 26);
  const c = v.color('snow');
  v.box(BACK, 0, 0, 12, 32, 8, v.color('bone')).pill(BACK, 0, 7, 13, 32, 2, c);
  v.pill(5, 3, 3, 8, 26, 6, 0);
  v.pill(5, 3, 3, 8, 26, variant % 3 === 1 ? 4 : 1, v.color(variant % 3 === 1 ? 'water' : 'ash'));
  if (variant % 3 === 1) v.box(7, 7, 6, 2, 5, 1, v.color('sky')).box(9, 19, 6, 1, 6, 1, v.color('sky'));
  else v.box(8, 5, 3, 2, 2, 1, v.color('iron')).line(9, 7, 3, 9, 14, 3, v.color('sand'));
  v.box(4, 1, 9, 2, 2, 5, v.color('steel'))
    .box(4, 2, 13, 4, 1, 1, v.color('steel'))
    .box(6, 1, 9, 1, 1, 2, v.color('red'));
  if (variant % 3 === 2) {
    v.box(14, 0, 9, 1, 1, 16, v.color('steel'))
      .box(14, 0, 24, 1, 32, 1, v.color('steel'))
      .box(14, 31, 9, 1, 1, 16, v.color('steel'));
    for (let y = 18; y < 31; y++)
      v.box(14 + (y & 1), y, 6 + (y % 3), 1, 1, 18 - (y % 3), v.color(y % 4 < 2 ? 'sky' : 'bone'));
  } else {
    v.box(BACK, 18, 9, 2, 8, 1, v.color('teal'))
      .box(4, 27, 9, 2, 2, 3, v.color('leaf'))
      .box(4, 30, 9, 1, 1, 2, v.color('rose'));
  }
  return v;
}

/** Odd ones are open; 2 and 3 stand in a booth. */
export function toilet(variant: number): Vox {
  const v = new Vox(16, 16, 17);
  const c = v.color('snow');
  const s = v.color('ash');
  v.box(BACK, 3, 6, 4, 10, 9, c).box(BACK, 2, 14, 5, 12, 1, v.color('bone')).put(5, 8, 15, v.color('steel'));
  v.pill(6, 5, 0, 7, 6, 5, s).pill(6, 3, 5, 10, 10, 3, c);
  if (variant % 2) {
    v.pill(8, 5, 5, 6, 6, 3, 0).pill(8, 5, 5, 6, 6, 1, v.color('water'));
    v.box(6, 3, 8, 2, 10, 7, v.color('bone'));
  } else v.pill(7, 4, 8, 9, 8, 1, v.color('bone'));
  v.box(4, 14, 7, 3, 2, 3, v.color('snow')).box(4, 14, 4, 1, 1, 3, v.color('steel'));
  if ((variant >> 1) % 2) {
    // In public buildings each one stands in its own booth without a door.
    const w = v.color('mint');
    for (const y of [0, 15])
      v.box(BACK, y, 2, 12, 1, 14, w)
        .box(13, y, 0, 1, 1, 17, v.color('ash'))
        .box(BACK, y, 15, 12, 1, 1, v.color('leaf'));
  } else v.box(5, 0, 0, 2, 2, 6, v.color(variant % 2 ? 'sky' : 'mint')).put(5, 0, 6, v.color('steel'));
  return v;
}

/** Basin on a foot with a mirror and a shelf for the toothbrushes; odd ones have a cracked mirror. */
export function washbasin(variant: number): Vox {
  const v = new Vox(12, 16, 27);
  const c = v.color('snow');
  v.box(BACK + 1, 6, 0, 3, 4, 8, v.color('ash'));
  v.pill(BACK, 2, 8, 7, 12, 4, c)
    .pill(BACK + 2, 4, 10, 4, 8, 2, 0)
    .pill(BACK + 2, 4, 9, 4, 8, 1, v.color('ash'));
  v.box(BACK, 7, 12, 1, 2, 2, v.color('steel')).box(BACK, 7, 14, 3, 2, 1, v.color('steel'));
  v.box(BACK, 2, 15, 1, 12, 11, v.color('wood')).box(BACK + 1, 3, 16, 1, 10, 9, v.color('glass'));
  v.line(BACK + 1, 4, 17, BACK + 1, 10, 23, v.color('bone'));
  if (variant % 2)
    v.line(BACK + 1, 5, 24, BACK + 1, 12, 17, v.color('ink')).line(
      BACK + 1,
      8,
      20,
      BACK + 1,
      4,
      17,
      v.color('ink'),
    );
  v.box(BACK + 1, 2, 12, 1, 2, 3, v.color('mint'))
    .put(BACK + 1, 2, 15, v.color('red'))
    .put(BACK + 1, 3, 15, v.color('mustard'));
  v.box(BACK + 1, 12, 12, 2, 2, 2, v.color('rose'));
  const out = new Vox(16, 16, 27).stamp(v, 4, 0, 0);
  return out;
}

export function washer(variant: number): Vox {
  const v = new Vox(16, 16, 20);
  const c = v.color('bone');
  v.box(BACK, 1, 0, 10, 14, 1, v.color('soot'))
    .box(BACK, 1, 1, 12, 14, 13, c)
    .box(BACK, 1, 14, 12, 14, 1, v.color('snow'));
  v.box(14, 2, 11, 1, 12, 2, v.color('ash'))
    .box(15, 11, 11, 1, 2, 2, v.color('steel'))
    .box(14, 3, 11, 1, 4, 1, v.color('sky'));
  for (let y = 4; y < 12; y++)
    for (let z = 2; z < 10; z++) {
      const r = Math.hypot(y - 7.5, z - 5.5);
      if (r < 4.2) v.put(14, y, z, r > 3 ? v.color('steel') : v.color(z < 5 ? 'signblue' : 'glassd'));
    }
  if (variant % 2) v.box(5, 3, 15, 3, 4, 4, v.color('sky')).box(5, 8, 15, 3, 3, 3, v.color('orange'));
  else heap(v, 4, 2, 15, 9, 12, 4, 'cream', 4);
  return v;
}

/** Wicker basket with washing in it. */
export function laundry(variant: number): Vox {
  const v = new Vox(11, 11, 13);
  const a = v.color('oak');
  v.pill(1, 1, 0, 9, 9, 8, a);
  for (let z = 1; z < 8; z += 2) v.pill(1, 1, z, 9, 9, 1, v.color('sand'));
  v.pill(1, 1, 7, 9, 9, 1, v.color('wood')).pill(2, 2, 7, 7, 7, 1, v.color('snow'));
  heap(v, 2, 2, 8, 7, 7, 3, pick<Color>(['sky', 'rose', 'mustard'], variant), variant + 7);
  v.box(8, 4, 5, 2, 2, 4, v.color(pick<Color>(['bone', 'jean', 'brick'], variant)));
  return v;
}

/** Hooks by the door with the coats still on them. */
export function coatRack(variant: number): Vox {
  const v = new Vox(12, 16, 26);
  const wood = v.color(variant % 2 ? 'bark' : 'wood');
  v.box(BACK, 0, 0, 1, 16, 25, wood).box(BACK, 0, 22, 4, 16, 2, v.color(variant % 2 ? 'umber' : 'bark'));
  const sets: Color[][] = [
    ['navy', 'brick', 'mustard'],
    ['moss', 'cream', 'signblue'],
    ['plum', 'soot', 'teal'],
  ];
  pick(sets, variant).forEach((k, i) => {
    const y = 1 + i * 5;
    if (i === 1 && variant % 4 === 3) {
      v.box(BACK + 1, y + 1, 17, 1, 1, 3, v.color('gold'));
      return;
    }
    const h = i === 2 ? 9 : 14;
    v.box(BACK + 1, y, 20 - h, 3, 4, h, v.color(k)).box(BACK + 3, y + 2, 20 - h, 1, 1, h, v.color(edgeOf(k)));
    v.box(BACK + 1, y + 1, 19, 2, 2, 2, v.color(edgeOf(k)));
  });
  v.pill(BACK, 2, 24, 5, 5, 2, v.color('felt')).box(BACK, 10, 24, 4, 5, 2, v.color('tile'));
  return new Vox(16, 16, 26).stamp(v, 4, 0, 0);
}

/** Low rack: slippers for guests, boots for the mountain. */
export function shoeRack(variant: number): Vox {
  const v = new Vox(8, 16, 13);
  const wood = v.color(variant % 2 ? 'wood' : 'oak');
  v.box(BACK, 0, 0, 5, 1, 9, wood).box(BACK, 15, 0, 5, 1, 9, wood);
  for (const z of [1, 5, 8]) v.box(BACK, 0, z, 5, 16, 1, wood);
  const tones: Color[] = ['bark', 'soot', 'brick', 'signblue', 'olive', 'rose', 'jean'];
  for (let i = 0; i < 6; i++) {
    const c = v.color(tones[(i * 3 + variant) % tones.length]);
    v.box(BACK + 1, 2 + (i % 3) * 4, i < 3 ? 2 : 6, 4, 3, 2, c).box(
      BACK + 1,
      3 + (i % 3) * 4,
      i < 3 ? 2 : 6,
      4,
      1,
      2,
      v.color('soot'),
    );
  }
  v.box(BACK, 2, 9, 5, 5, 3, v.color('moss')).box(BACK, 10, 9, 4, 3, 1, v.color('gold'));
  return v;
}
