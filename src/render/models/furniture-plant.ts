import { hash2f } from '../../core/rng.ts';
import type { Color } from '../../data/palette.ts';
import { Vox } from '../vox.ts';
import { BACK, doors, edgeOf, legs, pick } from './furniture-kit.ts';

/** Tea roller: a round table with ribs, the pressure pot above it and leaf still inside. */
export function teaRoller(variant: number): Vox {
  const v = new Vox(32, 32, 29);
  const iron = v.color('iron');
  const c = v.color(variant % 2 ? 'signblue' : 'signgreen');
  for (const [x, y] of [
    [5, 5],
    [24, 5],
    [5, 24],
    [24, 24],
  ])
    v.box(x, y, 0, 3, 3, 9, iron);
  v.disc(15, 15, 8, 14.6, v.color('wood'))
    .disc(15, 15, 9, 14.6, v.color('gold'))
    .disc(15, 15, 10, 14.6, v.color('mustard'))
    .disc(15, 15, 10, 13, v.color('moss'));
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    v.line(
      15 + Math.cos(a) * 8,
      15 + Math.sin(a) * 8,
      10,
      15 + Math.cos(a + 0.35) * 12.6,
      15 + Math.sin(a + 0.35) * 12.6,
      10,
      v.color('gold'),
    );
  }
  v.cone(15, 15, 11, 9, 7.2, 7.2, v.color('ash'))
    .disc(15, 15, 13, 7.2, v.color('steel'))
    .disc(15, 15, 18, 7.2, v.color('steel'))
    .disc(15, 15, 19, 6, v.color('pine2'))
    .disc(15, 15, 19, 2, v.color('leaf'));
  v.box(14, 14, 20, 3, 3, 7, v.color('ash'))
    .box(3, 14, 25, 25, 3, 2, c)
    .box(3, 14, 10, 2, 3, 16, c)
    .box(26, 14, 10, 2, 3, 16, c)
    .box(13, 13, 27, 5, 5, 1, v.color('red'));
  v.box(27, 2, 0, 4, 6, 7, c).box(30, 3, 4, 1, 2, 2, v.color('red')).box(30, 6, 4, 1, 1, 2, v.color('leaf'));
  return v;
}

/** Long drying oven: steel panels, small doors, a chimney, a tray of black tea at the mouth. */
export function teaDryer(variant: number): Vox {
  const v = new Vox(32, 64, 33);
  const s = v.color('ash');
  const e = v.color('steel');
  v.box(BACK, 0, 0, 24, 64, 3, v.color('soot')).box(BACK, 0, 3, 23, 64, 21, s).box(BACK, 0, 24, 24, 64, 1, e);
  for (let y = 0; y < 64; y += 8) v.box(25, y, 3, 1, 1, 21, e);
  for (let i = 0; i < 4; i++) {
    const y = 9 + i * 12;
    v.box(26, y, 6, 1, 7, 6, v.color('steel'))
      .box(27, y + 2, 9, 1, 3, 1, v.color('soot'))
      .box(26, y, 15, 1, 7, 5, v.color('glassd'))
      .box(26, y, 14, 1, 7, 1, v.color('soot'));
  }
  v.box(8, 26, 25, 9, 9, 7, e)
    .box(10, 28, 32, 5, 5, 1, v.color('coal'))
    .box(6, 6, 25, 12, 12, 3, v.color('signgreen'))
    .box(8, 46, 25, 10, 9, 4, v.color('signgreen'));
  v.box(25, 57, 4, 7, 7, 7, v.color('mustard')).box(26, 58, 10, 5, 5, 1, v.color('umber'));
  v.box(26, 1, 12, 2, 5, 8, v.color('signblue'))
    .box(28, 2, 17, 1, 1, 1, v.color('red'))
    .box(28, 4, 17, 1, 1, 1, v.color('leaf'))
    .box(28, 2, 14, 1, 3, 1, v.color('snow'));
  if (variant % 2) v.box(26, 21, 6, 5, 7, 1, e).box(24, 22, 7, 2, 5, 4, v.color('coal'));
  return v;
}

/** Withering trough, fresh leaf spread on a net. */
export function teaTrough(variant: number): Vox {
  const v = new Vox(16, 64, 16);
  legs(v, 1, 1, 14, 62, 7, v.color('steel'));
  v.box(1, 30, 0, 2, 2, 7, v.color('steel')).box(13, 30, 0, 2, 2, 7, v.color('steel'));
  v.box(0, 0, 7, 16, 64, 5, v.color('mint')).box(1, 1, 8, 14, 62, 4, 0).box(1, 1, 8, 14, 62, 2, v.color('pine2'));
  for (let y = 1; y < 63; y++)
    for (let x = 1; x < 15; x++) {
      const q = hash2f(x, y, variant + 3);
      if (y > 44 && variant % 2) {
        v.box(x, y, 8, 1, 1, 2, q < 0.3 ? v.color('leaf') : v.color('ash'));
        continue;
      }
      v.put(x, y, 10, q < 0.3 ? v.color('leaf') : q < 0.75 ? v.color('pine3') : 0);
      if (q > 0.93) v.put(x, y, 10, v.color('lime'));
    }
  v.box(0, 0, 11, 16, 1, 1, v.color('leaf'))
    .box(0, 20, 7, 16, 1, 5, v.color('leaf'))
    .box(0, 42, 7, 16, 1, 5, v.color('leaf'));
  return v;
}

/** Conveyor belt with leaf left on it. */
export function conveyor(variant: number): Vox {
  const v = new Vox(16, 48, 14);
  const m = v.color('mustard');
  for (const y of [2, 22, 43]) v.box(2, y, 0, 1, 2, 7, m).box(13, y, 0, 1, 2, 7, m).box(2, y, 3, 12, 1, 1, m);
  v.box(1, 0, 7, 14, 48, 3, v.color('steel'))
    .box(3, 0, 9, 10, 48, 1, v.color('soot'))
    .box(1, 0, 10, 1, 48, 1, m)
    .box(14, 0, 10, 1, 48, 1, m);
  for (let y = 0; y < 48; y += 4) v.box(3, y, 9, 10, 1, 1, v.color('iron'));
  for (let y = 0; y < 48; y++)
    for (let x = 4; x < 12; x++)
      if (hash2f(x, y, variant + 9) < (y > 26 ? 0.55 : 0.2))
        v.put(x, y, 10, v.color(hash2f(y, x, 2) < 0.3 ? 'leaf' : 'pine2'));
  v.box(14, 34, 3, 2, 5, 5, v.color('signgreen')).box(15, 35, 5, 1, 1, 1, v.color('red'));
  return v;
}

/** Big sacks of dry tea with a stencil leaf, one with its mouth open. */
export function teaSacks(variant: number): Vox {
  const v = new Vox(16, 32, 21);
  const c = v.color('sand');
  const e = v.color('oak');
  const sack = (x: number, y: number, z: number, h: number, open: boolean): void => {
    v.pill(x, y, z, 11, 10, h, c)
      .pill(x + 1, y + 1, z + h, 9, 8, 1, c)
      .box(x + 10, y + 3, z + 3, 1, 4, 4, v.color('pine3'))
      .put(x + 10, y + 4, z + 7, v.color('pine3'));
    if (open)
      v.pill(x + 1, y + 1, z + h, 9, 8, 1, v.color('umber'))
        .pill(x, y, z + h - 1, 11, 10, 1, e)
        .pill(x + 1, y + 1, z + h - 1, 9, 8, 1, v.color('umber'));
    else v.box(x + 4, y + 3, z + h + 1, 3, 4, 2, e);
  };
  sack(2, 0, 0, 10, false);
  sack(3, 11, 0, 11, variant % 2 === 0);
  sack(2, 22, 0, 10, variant % 2 === 1);
  if (variant % 3 !== 2) {
    v.pill(3, 5, 12, 9, 13, 6, c).box(11, 9, 14, 1, 4, 3, v.color('pine3')).box(4, 7, 18, 7, 9, 1, c);
  }
  return v;
}

/** Pair of millstones in a wooden tub with the hopper above; flour everywhere. */
export function millStones(variant: number): Vox {
  const v = new Vox(32, 32, 31);
  const wood = v.color('wood');
  const oak = v.color('oak');
  v.box(1, 1, 0, 30, 30, 4, v.color('bark')).box(1, 1, 4, 30, 30, 1, wood);
  v.cone(15, 15, 5, 4, 12.4, 12.4, v.color('steel'))
    .cone(15, 15, 9, 1, 12.6, 12.6, v.color('snow'))
    .cone(15, 15, 10, 4, 12, 12, v.color('ash'))
    .disc(15, 15, 14, 3, v.color('coal'));
  for (let i = 0; i < 8; i++)
    v.line(
      15 + Math.cos(i * 0.785) * 4,
      15 + Math.sin(i * 0.785) * 4,
      13,
      15 + Math.cos(i * 0.785 + 0.3) * 11,
      15 + Math.sin(i * 0.785 + 0.3) * 11,
      13,
      v.color('steel'),
    );
  for (const [x, y] of [
    [6, 6],
    [23, 6],
    [6, 23],
    [23, 23],
  ])
    v.box(x, y, 5, 2, 2, 18, wood);
  for (let k = 0; k < 7; k++) v.box(10 - k + 1, 10 - k + 1, 20 + k, 10 + k * 2, 10 + k * 2, 1, oak);
  v.box(6, 6, 25, 19, 19, 2, 0)
    .box(6, 6, 24, 19, 19, 1, v.color(variant % 2 ? 'mustard' : 'sand'))
    .box(5, 5, 27, 21, 21, 1, wood)
    .box(6, 6, 27, 19, 19, 1, 0);
  v.box(13, 13, 14, 5, 5, 6, oak).box(26, 11, 3, 5, 9, 4, oak).box(27, 12, 6, 4, 7, 1, v.color('snow'));
  v.speckle(v.color('bark'), v.color('bone'), 0.12, 6);
  return v;
}

/** Two bunks, one above the other, with a ladder. */
export function bunk(variant: number): Vox {
  const v = new Vox(32, 16, 31);
  const s = v.color(variant % 2 ? 'steel' : 'wood');
  const e = v.color(variant % 2 ? 'iron' : 'bark');
  for (const x of [BACK, 30]) for (const y of [0, 14]) v.box(x, y, 0, 2, 2, 28, e);
  for (const z of [4, 18]) {
    v.box(BACK, 0, z, 29, 16, 2, s).box(4, 1, z + 2, 27, 14, 2, v.color('bone'));
    v.pill(5, 3, z + 4, 6, 10, 2, v.color('snow'));
  }
  const a = pick<Color>(['felt', 'olive', 'signblue', 'brick'], variant);
  // Below: turned back in a hurry. Above: folded tight.
  v.box(14, 1, 8, 16, 14, 1, v.color(a))
    .box(13, 1, 8, 2, 14, 2, v.color('snow'))
    .box(20, 0, 3, 8, 1, 6, v.color(a));
  v.box(24, 2, 22, 6, 12, 3, v.color(a)).box(24, 2, 23, 6, 12, 1, v.color(edgeOf(a)));
  v.box(BACK, 0, 27, 2, 16, 1, s).box(30, 0, 27, 2, 16, 1, s).box(8, 15, 24, 14, 1, 1, s);
  for (const x of [25, 29]) v.box(x, 15, 0, 1, 1, 24, s);
  for (let z = 3; z < 22; z += 4) v.box(25, 15, z, 5, 1, 1, s);
  return v;
}

export function footlocker(variant: number): Vox {
  const v = new Vox(9, 16, 11);
  const c = v.color(variant % 2 ? 'signblue' : 'olive');
  v.box(1, 0, 0, 7, 16, 7, c).box(1, 0, 7, 7, 16, 1, v.color('soot')).box(1, 0, 8, 7, 16, 2, c);
  for (const y of [3, 12]) v.box(8, y, 0, 1, 1, 10, v.color('steel'));
  v.box(8, 7, 5, 1, 2, 3, v.color('gold'))
    .box(3, 4, 10, 3, 6, 1, v.color('bone'))
    .box(8, 5, 2, 1, 6, 2, v.color('snow'));
  return v;
}

/** Rifle rack on a green board. */
export function weaponRack(variant: number): Vox {
  const v = new Vox(8, 32, 27);
  v.box(BACK, 0, 0, 1, 32, 26, v.color('bin'))
    .box(BACK, 0, 0, 5, 32, 3, v.color('oak'))
    .box(BACK, 0, 15, 4, 32, 2, v.color('oak'));
  for (let i = 0; i < 6; i++) {
    const y = 2 + i * 5;
    v.box(6, y + 2, 15, 1, 1, 2, v.color('wood'));
    if (hash2f(i, variant, 8) < 0.45) continue;
    v.box(5, y, 3, 2, 2, 6, v.color('wood'))
      .box(5, y, 9, 1, 2, 5, v.color('soot'))
      .box(5, y, 14, 1, 1, 10, v.color('iron'))
      .box(6, y + 1, 9, 1, 1, 3, v.color('coal'));
  }
  v.box(4, 5, 20, 1, 22, 4, v.color('snow')).box(4, 7, 21, 1, 15, 1, v.color('soot'));
  return v;
}

/** Table with the big radio, headphones, a log book and a map on the wall behind it. */
export function radioDesk(variant: number): Vox {
  const v = new Vox(16, 32, 29);
  legs(v, 3, 1, 13, 30, 8, v.color('iron'));
  v.box(BACK, 0, 8, 12, 32, 2, v.color('oak')).box(BACK, 0, 8, 12, 32, 1, v.color('wood'));
  v.box(BACK, 2, 14, 1, 28, 13, v.color('sand'))
    .line(4, 4, 16, 4, 20, 25, v.color('blue'))
    .line(4, 9, 25, 4, 27, 17, v.color('red'))
    .box(4, 13, 20, 1, 2, 2, v.color('red'))
    .box(4, 22, 23, 1, 5, 2, v.color('leaf'));
  v.box(4, 3, 10, 7, 13, 8, v.color('olive'))
    .box(11, 4, 11, 1, 11, 6, v.color('soot'))
    .box(12, 5, 15, 1, 5, 1, v.color('mustard'));
  for (let y = 5; y < 14; y += 3) v.box(12, y, 12, 1, 1, 1, v.color('ash'));
  v.box(12, 12, 15, 1, 2, 2, v.color('snow')).box(5, 14, 18, 1, 1, 9, v.color('ash'));
  v.box(9, 18, 10, 3, 1, 3, v.color('soot'))
    .box(9, 22, 10, 3, 1, 3, v.color('soot'))
    .box(10, 18, 13, 1, 5, 1, v.color('ash'));
  v.box(8, 25, 10, 6, 5, 1, v.color('snow'))
    .box(9, 26, 10, 1, 3, 1, v.color('iron'))
    .box(11, 26, 10, 1, 2, 1, v.color('iron'));
  if (variant % 2) v.box(4, 25, 10, 2, 2, 4, v.color('red')).put(5, 26, 14, v.color('ink'));
  return v;
}

/** Laboratory bench with glassware under a hood lamp. */
export function labBench(variant: number): Vox {
  const v = new Vox(16, 32, 21);
  v.box(BACK, 0, 0, 10, 32, 9, v.color('bone')).box(BACK, 0, 9, 12, 32, 2, v.color('soot'));
  doors(v, 12, 0, 0, 32, 9, 4, v.color('ash'), v.color('steel'));
  v.box(BACK, 0, 11, 1, 32, 3, v.color('snow'));
  const drink = pick<Color>(['acid', 'sky', 'orange'], variant);
  v.cone(8, 5, 11, 5, 2.6, 1, v.color(drink)).box(8, 5, 16, 1, 1, 2, v.color('snow'));
  for (let i = 0; i < 4; i++) v.box(8, 10 + i * 2, 11, 1, 1, 5, v.color(i % 2 ? 'snow' : drink));
  v.box(7, 9, 13, 3, 9, 1, v.color('oak'))
    .box(7, 9, 11, 3, 1, 2, v.color('oak'))
    .box(7, 17, 11, 3, 1, 2, v.color('oak'));
  v.box(6, 21, 11, 5, 4, 2, v.color('ash'))
    .box(6, 22, 13, 2, 2, 5, v.color('snow'))
    .box(8, 22, 16, 3, 2, 2, v.color('iron'))
    .box(6, 22, 18, 1, 2, 2, v.color('soot'));
  v.box(5, 27, 11, 6, 4, 1, v.color('snow')).box(6, 28, 11, 1, 2, 1, v.color('blue'));
  return v;
}

/** Cold cabinet with a glass door and rows of small tubes. */
export function labCabinet(variant: number): Vox {
  const v = new Vox(16, 16, 27);
  v.box(BACK, 0, 0, 11, 16, 26, v.color('snow'))
    .box(BACK, 0, 0, 11, 16, 2, v.color('soot'))
    .box(5, 1, 4, 9, 14, 17, 0)
    .box(4, 1, 4, 1, 14, 17, v.color('ash'));
  for (let i = 0; i < 4; i++) {
    v.box(5, 1, 4 + i * 4, 8, 14, 1, v.color('steel'));
    for (let y = 2; y < 14; y += 2)
      if (hash2f(y, i, variant + 12) < 0.72)
        v.box(10, y, 5 + i * 4, 1, 1, 2, v.color(i % 2 ? 'acid' : 'violet')).put(10, y, 7 + i * 4, v.color('snow'));
  }
  v.box(13, 0, 3, 1, 1, 19, v.color('ash'))
    .box(13, 15, 3, 1, 1, 19, v.color('ash'))
    .box(14, 13, 9, 1, 1, 6, v.color('steel'))
    .box(13, 4, 23, 1, 6, 2, v.color('coal'))
    .box(14, 5, 23, 1, 3, 1, v.color('led', true));
  return v;
}

/** Glass cylinder with something pale in it; 1 is broken and dry. */
export function labTank(variant: number): Vox {
  const v = new Vox(16, 16, 31);
  const s = v.color('steel');
  v.pill(1, 1, 0, 14, 14, 4, s)
    .pill(2, 2, 4, 12, 12, 1, v.color('ash'))
    .box(14, 5, 1, 1, 6, 2, v.color('soot'))
    .box(15, 6, 1, 1, 1, 1, v.color('acid', true))
    .box(15, 9, 1, 1, 1, 1, v.color('red'));
  if (variant % 2) {
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      v.box(
        Math.round(7.5 + Math.cos(a) * 5),
        Math.round(7.5 + Math.sin(a) * 5),
        5,
        1,
        1,
        2 + Math.floor(hash2f(i, variant, 3) * 9),
        v.color('glass'),
      );
    }
    v.disc(7, 7, 5, 4, v.color('moss'));
  } else {
    const glow = v.color('acid', true);
    v.cone(7, 7, 5, 18, 5.2, 5.2, v.color('teal'));
    for (let i = 0; i < 26; i++) {
      const a = hash2f(i, 1, 4) * 6.283;
      v.put(
        Math.round(7 + Math.cos(a) * 5.2),
        Math.round(7 + Math.sin(a) * 5.2),
        6 + Math.floor(hash2f(i, 2, 4) * 16),
        glow,
      );
    }
    v.box(12, 5, 9, 1, 4, 9, glow).box(12, 6, 10, 1, 2, 6, v.color('bin'));
  }
  v.pill(2, 2, 25, 12, 12, 3, s)
    .pill(4, 4, 28, 8, 8, 2, v.color('soot'))
    .box(2, 7, 5, 1, 1, 20, s)
    .box(7, 2, 5, 1, 1, 20, s)
    .box(7, 13, 5, 1, 1, 20, s);
  return v;
}

/** Control desk with dials, lamps and a dead screen. */
export function console(variant: number): Vox {
  const v = new Vox(16, 32, 24);
  const c = v.color('steel');
  v.box(BACK, 0, 0, 9, 32, 8, v.color('iron'))
    .box(BACK, 0, 8, 12, 32, 2, c)
    .box(BACK, 0, 10, 5, 32, 12, c)
    .box(BACK, 0, 22, 6, 32, 1, v.color('soot'));
  for (const y of [2, 12, 22]) v.box(8, y, 12, 1, 8, 7, v.color('coal'));
  v.line(9, 13, 14, 9, 18, 17, v.color(variant % 2 ? 'leaf' : 'acid', true))
    .box(9, 23, 13, 1, 3, 1, v.color('acid', true))
    .box(9, 23, 15, 1, 5, 1, v.color('leaf'));
  for (let y = 2; y < 30; y += 3)
    v.box(11, y, 10, 1, 1, 1, v.color(y % 4 ? 'bone' : 'red')).box(
      13,
      y,
      10,
      1,
      1,
      1,
      v.color(y % 5 ? 'mustard' : 'sky'),
    );
  v.box(12, 14, 10, 2, 2, 4, v.color('red'));
  return v;
}
