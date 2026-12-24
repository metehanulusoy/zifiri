import { hash2f } from '../../core/rng.ts';
import type { Color } from '../../data/palette.ts';
import { Vox } from '../vox.ts';
import { BACK, doors, edgeOf, loaf, pick, shelving, stock, teaGlass, teapotOn, TINS } from './furniture-kit.ts';

const PLAIN: readonly Color[] = ['steel', 'soot', 'wood', 'bone', 'blue', 'red', 'mustard'];

/** Wall shelf of a shop. The fuller half of the variants come first; 3 is nearly bare. */
function shopShelf(variant: number, goods: readonly Color[], frame: Color): Vox {
  const v = new Vox(8, 32, 25);
  const boards = shelving(v, 32, 24, 4, frame);
  const full = [0.95, 0.8, 0.62, 0.28][variant & 3];
  boards.forEach(({ z, room }, i) => {
    stock(v, 5, 1, 31, z, 3, room - 1, goods, variant * 5 + i + 1, full);
    // Price strip along the board.
    for (let y = 3; y < 30; y += 6) v.box(7, y, z - 1, 1, 2, 1, v.color('snow'));
  });
  return v;
}

export function foodShelf(variant: number): Vox {
  return shopShelf(variant, TINS, variant & 4 ? 'bone' : 'ash');
}

export function goodsShelf(variant: number): Vox {
  const v = shopShelf(variant, PLAIN, variant & 4 ? 'oak' : 'wood');
  // Something long always leans against it: a rake, a broom, a spade.
  v.box(7, 28, 0, 1, 1, 20, v.color('oak')).box(7, 27, 19, 1, 3, 3, v.color(variant % 2 ? 'steel' : 'mustard'));
  return v;
}

/** Free-standing double shelf; both long sides carry goods. */
function gondola(variant: number, goods: readonly Color[]): Vox {
  const v = new Vox(16, 32, 17);
  const c = v.color('bone');
  const e = v.color('ash');
  v.box(1, 0, 0, 14, 32, 1, e).box(7, 0, 1, 2, 32, 15, c).box(1, 0, 1, 14, 1, 15, c).box(1, 31, 1, 14, 1, 15, c);
  v.box(1, 0, 14, 14, 1, 2, v.color('red')).box(1, 31, 14, 14, 1, 2, v.color('red'));
  const full = [0.95, 0.8, 0.6, 0.3][variant & 3];
  for (let i = 0; i < 3; i++) {
    const z = 1 + i * 5;
    const deep = i === 2 ? 4 : 5;
    v.box(7 - deep, 1, z - 1, deep, 30, 1, e).box(9, 1, z - 1, deep, 30, 1, e);
    stock(v, 8 - deep, 1, 31, z, deep - 1, 4, goods, variant * 9 + i, full);
    stock(v, 9, 1, 31, z, deep - 1, 4, goods, variant * 9 + i + 50, full);
  }
  return v;
}

export function foodGondola(variant: number): Vox {
  return gondola(variant, TINS);
}

export function goodsGondola(variant: number): Vox {
  return gondola(variant, PLAIN);
}

const PANELS: readonly Color[] = ['wood', 'signgreen', 'signblue', 'oak', 'bone', 'brick'];

/**
 * Shop counter, customer side towards +x. The till, a scale, a jar of sweets and the tip dish change
 * with `variant & 1`; `variant >> 1` picks the colour of the front.
 */
export function counter(variant: number): Vox {
  const v = new Vox(16, 32, 21);
  const color = pick(PANELS, variant >> 1);
  const c = v.color(color);
  const e = v.color(edgeOf(color));
  v.box(3, 1, 0, 11, 30, 1, v.color('soot')).box(2, 0, 1, 12, 32, 9, c);
  for (let y = 0; y < 32; y += 8) v.box(13, y, 1, 1, 1, 9, e);
  v.box(13, 0, 1, 1, 32, 1, e).box(1, 0, 10, 14, 32, 2, v.color('oak')).box(14, 0, 10, 1, 32, 2, v.color('wood'));
  // Till with its drawer sprung open.
  v.box(4, 3, 12, 8, 8, 4, v.color('steel'))
    .box(4, 3, 16, 4, 8, 4, v.color('soot'))
    .box(8, 4, 17, 1, 6, 2, v.color('leaf'));
  for (let y = 4; y < 10; y += 2) v.box(9, y, 16, 2, 1, 1, v.color('bone'));
  if (variant & 1) {
    v.box(1, 4, 12, 3, 6, 2, v.color('iron')).box(2, 5, 13, 2, 4, 1, v.color('leaf'));
    v.pill(5, 15, 12, 5, 5, 6, v.color('sky'))
      .box(6, 16, 12, 3, 3, 4, v.color('red'))
      .pill(5, 15, 17, 5, 5, 1, v.color('gold'));
    v.box(6, 24, 12, 6, 4, 1, v.color('bone')).box(7, 25, 13, 4, 2, 1, v.color('ash'));
  } else {
    // Scale with two pans.
    v.box(6, 16, 12, 4, 9, 2, v.color('red'))
      .box(7, 20, 14, 2, 1, 5, v.color('gold'))
      .box(7, 15, 18, 2, 11, 1, v.color('gold'));
    v.pill(5, 13, 15, 5, 5, 1, v.color('steel'))
      .pill(5, 23, 15, 5, 5, 1, v.color('steel'))
      .box(7, 15, 16, 1, 1, 2, v.color('gold'))
      .box(7, 25, 16, 1, 1, 2, v.color('gold'));
    v.box(11, 28, 12, 3, 3, 4, v.color('mustard'));
  }
  return v;
}

/** Glass-door cooler: dark now, half empty. */
export function drinksFridge(variant: number): Vox {
  const v = new Vox(16, 16, 27);
  const c = v.color(variant % 2 ? 'red' : 'signblue');
  v.box(BACK, 0, 0, 11, 16, 25, v.color('bone'))
    .box(BACK, 0, 21, 12, 16, 5, c)
    .box(14, 2, 22, 1, 12, 2, v.color('snow'));
  v.box(5, 1, 2, 9, 14, 18, 0).box(4, 1, 2, 1, 14, 18, v.color('ash'));
  for (let i = 0; i < 4; i++) {
    v.box(5, 1, 1 + i * 5, 8, 14, 1, v.color('steel'));
    for (let y = 2; y < 14; y += 3)
      if (hash2f(y, i, variant + 4) < 0.7)
        v.box(9, y, 2 + i * 5, 3, 2, 3, v.color(pick<Color>(['orange', 'leaf', 'red', 'sky'], i + variant))).box(
          10,
          y,
          5 + i * 5,
          1,
          1,
          1,
          v.color('snow'),
        );
  }
  v.box(13, 1, 1, 1, 1, 20, v.color('steel'))
    .box(13, 14, 1, 1, 1, 20, v.color('steel'))
    .box(14, 13, 8, 1, 1, 6, v.color('iron'));
  v.line(13, 3, 4, 13, 8, 12, v.color('glass'));
  return v;
}

const FRUIT: readonly (readonly Color[])[] = [
  ['red', 'orange', 'leaf', 'mustard'],
  ['plum', 'lime', 'tile', 'cream'],
  ['orange', 'olive', 'brick', 'leaf'],
];

/** Greengrocer's stepped stand of slatted boxes. */
export function fruitStand(variant: number): Vox {
  const v = new Vox(16, 32, 17);
  const wood = v.color('oak');
  const e = v.color('wood');
  const set = pick(FRUIT, variant);
  for (let i = 0; i < 2; i++) {
    const x = i === 0 ? 1 : 8;
    const z = i === 0 ? 7 : 2;
    v.box(x, 0, 0, 7, 32, z, v.color(i === 0 ? 'wood' : 'bark'));
    for (let k = 0; k < 2; k++) {
      const y = k * 16;
      const c = v.color(set[i * 2 + k]);
      v.box(x, y, z, 7, 16, 4, wood)
        .box(x + 1, y + 1, z + 1, 5, 14, 3, 0)
        .box(x, y, z + 2, 7, 16, 1, e)
        .box(x + 1, y + 1, z + 1, 5, 14, 1, c);
      for (let j = 0; j < 7; j++)
        for (let n = 0; n < 3; n++)
          if (hash2f(j + k * 9, n + i * 5, variant) < 0.72)
            v.box(
              x + 1 + n * 2 - (n >> 1),
              y + 1 + j * 2,
              z + 2,
              2,
              2,
              1 + (hash2f(j, n + k, variant + 3) < 0.4 ? 1 : 0),
              c,
            );
      v.box(x + 6, y + 6, z + 4, 1, 4, 3, v.color('snow')).box(x + 6, y + 7, z + 5, 1, 2, 1, v.color('soot'));
    }
  }
  return v;
}

/** Slanted shelves of loaves and sesame rings, some gone. */
export function breadShelf(variant: number): Vox {
  const v = new Vox(8, 32, 25);
  shelving(v, 32, 24, 3, 'wood').forEach(({ z }, i) => {
    v.box(7, 1, z, 1, 30, 1, v.color('oak'));
    for (let y = 2; y < 28; y += 7) {
      if (hash2f(y, i, variant + 8) > [0.95, 0.7, 0.45][variant % 3]) continue;
      if (i === 2)
        v.box(5, y, z, 2, 5, 5, v.color('oak'))
          .box(5, y + 1, z + 1, 2, 3, 3, v.color('wood'))
          .put(6, y, z + 4, v.color('sand'))
          .put(6, y + 4, z + 1, v.color('sand'));
      else {
        loaf(v, 5, y, z);
        loaf(v, 4, y, z + 2);
      }
    }
  });
  return v;
}

/** Tea corner of the cafe: boiler, glasses upside down, sugar. */
export function teaBar(variant: number): Vox {
  const v = new Vox(16, 32, 27);
  const color = pick<Color>(['wood', 'brick', 'signgreen'], variant);
  const c = v.color(color);
  v.box(2, 0, 0, 12, 32, 10, c).box(1, 0, 10, 14, 32, 2, v.color('oak'));
  for (let y = 0; y < 32; y += 5) v.box(13, y, 1, 1, 1, 8, v.color(edgeOf(color)));
  const s = v.color('ash');
  v.box(4, 3, 12, 8, 12, 9, s).box(4, 3, 20, 8, 12, 1, v.color('steel')).box(4, 3, 12, 8, 12, 1, v.color('iron'));
  v.box(12, 5, 14, 1, 1, 2, v.color('gold'))
    .box(12, 9, 14, 1, 1, 2, v.color('gold'))
    .put(12, 7, 18, v.color('red'))
    .put(12, 11, 18, v.color('snow'));
  teapotOn(v, 7, 6, 21, 'brick');
  v.pill(6, 11, 21, 4, 4, 3, v.color('bone'));
  for (let y = 18; y < 30; y += 3) teaGlass(v, 11, y, 12, y % 2 === 0);
  v.box(4, 18, 12, 4, 5, 3, v.color('mustard'))
    .box(5, 25, 12, 3, 4, 5, v.color('signblue'))
    .box(5, 25, 16, 3, 4, 1, v.color('gold'));
  return v;
}

/** Glass display with trays of meat and a white tiled front. */
export function meatCounter(variant: number): Vox {
  const v = new Vox(16, 32, 19);
  v.box(2, 0, 0, 12, 32, 9, v.color('snow'));
  for (let y = 0; y < 32; y += 4) v.box(13, y, 0, 1, 1, 9, v.color('ash'));
  v.box(13, 0, 4, 1, 32, 1, v.color('ash')).box(13, 0, 8, 1, 32, 1, v.color('brick'));
  v.box(2, 0, 9, 12, 32, 1, v.color('steel'));
  const cuts: Color[] = ['rose', 'brick', 'tile', 'coral'];
  for (let i = 0; i < 4; i++) {
    const y = 1 + i * 8;
    v.box(6, y, 10, 7, 6, 1, v.color('bone'));
    if ((i + variant) % 4 === 3) continue;
    for (let k = 0; k < 3; k++) v.box(6 + k * 2, y + 1, 11, 2, 4, 1 + (k & 1), v.color(cuts[(i + k) % 4]));
  }
  // Curved glass, drawn as its two edges and a glint.
  v.box(2, 0, 10, 3, 32, 7, v.color('ash')).box(2, 0, 17, 9, 32, 1, v.color('steel'));
  for (const y of [0, 31]) v.box(5, y, 10, 8, 1, 4, v.color('sky')).box(5, y, 14, 6, 1, 3, v.color('sky'));
  v.box(6, 5, 18, 5, 5, 1, v.color('oak'))
    .box(7, 7, 19 - 1, 4, 1, 1, v.color('snow'))
    .box(3, 22, 18, 6, 6, 1, v.color('red'));
  return v;
}

/** Rail with hooks over a tiled wall; what hangs there is wrapped in cloth. */
export function meatRail(variant: number): Vox {
  const v = new Vox(9, 32, 27);
  v.box(BACK, 0, 0, 2, 32, 24, v.color('snow'));
  for (let z = 3; z < 24; z += 4) v.box(BACK, 0, z, 2, 32, 1, v.color('ash'));
  v.box(BACK, 0, 24, 3, 2, 2, v.color('iron'))
    .box(BACK, 30, 24, 3, 2, 2, v.color('iron'))
    .box(6, 0, 24, 1, 32, 1, v.color('steel'));
  for (let i = 0; i < 4; i++) {
    const y = 3 + i * 7;
    v.box(6, y + 2, 21, 1, 1, 3, v.color('ash'));
    if ((i * 5 + variant) % 4 === 1) continue;
    const h = 9 + ((i + variant) % 3) * 2;
    v.pill(5, y, 21 - h, 4, 5, h, v.color('cream'))
      .box(8, y + 1, 22 - h, 1, 1, h - 2, v.color('sand'))
      .box(5, y, 21 - h, 4, 5, 1, v.color('tile'));
  }
  return v;
}

/** Glass-fronted cabinet with hunting rifles, boxes of cartridges and a stuffed shelf below. */
export function gunCabinet(variant: number): Vox {
  const v = new Vox(8, 32, 27);
  const c = v.color('bark');
  const e = v.color('umber');
  v.box(BACK, 0, 0, 5, 32, 26, c).box(BACK, 0, 25, 5, 32, 2, e);
  doors(v, 7, 0, 0, 32, 7, 3, e, v.color('gold'));
  v.box(5, 1, 8, 3, 30, 16, 0).box(4, 1, 8, 1, 30, 16, v.color('signgreen'));
  for (let i = 0; i < 6; i++) {
    const y = 3 + i * 5;
    if ((i + variant * 2) % 5 === 4) continue;
    v.box(5, y, 8, 2, 2, 6, v.color('wood'))
      .box(5, y, 13, 1, 1, 10, v.color('soot'))
      .box(6, y, 13, 1, 1, 2, v.color('steel'));
  }
  v.box(5, 1, 17, 2, 30, 1, v.color('oak'));
  for (const y of [0, 15, 16, 31]) v.box(7, y, 7, 1, 1, 18, e);
  if (variant % 3 === 2) v.line(7, 3, 10, 7, 12, 22, v.color('glass')).line(7, 5, 20, 7, 12, 12, v.color('glass'));
  return v;
}
