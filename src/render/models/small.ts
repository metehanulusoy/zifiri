import type { Color } from '../../data/palette.ts';
import { Vox } from '../vox.ts';

/** Little things: what lies on the ground, what flies, and what comes from the sky. */

/** A knotted sack; the band shows what kind of thing is inside. */
export function sack(band: Color): Vox {
  const v = new Vox(11, 11, 10);
  const c = v.color('sand');
  v.ball(5, 5, 3, 4.4, 4.4, 3.6, c);
  v.box(4, 4, 6, 3, 3, 2, c).box(3, 3, 6, 5, 5, 1, v.color(band));
  v.put(5, 5, 8, v.color('bark')).put(4, 6, 8, c).put(6, 4, 8, c);
  return v.speckle(c, v.color('felt'), 0.16, 4);
}

export function box(color: Color, mark: Color): Vox {
  const v = new Vox(10, 13, 7);
  v.box(1, 1, 0, 8, 11, 5, v.color(color)).box(1, 1, 5, 8, 11, 1, v.color(color));
  v.box(0, 5, 0, 10, 3, 6, v.color(mark));
  return v;
}

export function bottle(liquid: Color, burning: boolean): Vox {
  const v = new Vox(5, 5, 10);
  v.pill(1, 1, 0, 3, 3, 5, v.color(liquid)).box(2, 2, 5, 1, 1, 2, v.color('mint'));
  if (burning) v.box(2, 2, 7, 1, 1, 2, v.color('gold', true));
  return v;
}

export function arrow(): Vox {
  const v = new Vox(15, 3, 3);
  v.box(1, 1, 0, 11, 1, 1, v.color('oak')).box(12, 1, 0, 2, 1, 1, v.color('ash'));
  v.box(1, 0, 0, 3, 3, 1, v.color('bone'));
  return v;
}

/** A gob in flight: dark below, wet on top, with a tail of slime behind it. */
export function spittle(): Vox {
  const v = new Vox(12, 7, 7);
  v.ball(8, 3, 3, 2.7, 2.7, 2.6, v.color('acid', true)).ball(8, 3, 1.4, 2.2, 2.2, 1.2, v.color('leaf', true));
  v.ball(4, 3, 3, 1.5, 1.4, 1.4, v.color('acid', true)).box(0, 3, 3, 3, 1, 1, v.color('lime', true));
  return v.box(7, 2, 5, 2, 1, 1, v.color('cream', true));
}

export function pipe(lit: boolean): Vox {
  const v = new Vox(9, 5, 5);
  v.box(1, 1, 0, 6, 3, 3, v.color('steel'))
    .box(1, 1, 0, 1, 3, 3, v.color('iron'))
    .box(6, 1, 0, 1, 3, 3, v.color('iron'));
  v.put(7, 2, 2, lit ? v.color('red', true) : v.color('red')).put(7, 2, 3, v.color('sand'));
  return v;
}

export function alarmClock(): Vox {
  const v = new Vox(7, 9, 10);
  for (let y = -3; y <= 3; y++)
    for (let z = -3; z <= 3; z++)
      if (y * y + z * z < 12) v.box(2, y + 4, z + 4, 3, 1, 1, v.color(y * y + z * z < 5 ? 'bone' : 'red'));
  v.put(4, 4, 5, v.color('ink')).put(4, 4, 6, v.color('ink')).put(4, 5, 4, v.color('ink'));
  v.ball(3, 2, 8, 1.2, 1.2, 1, v.color('mustard')).ball(3, 6, 8, 1.2, 1.2, 1, v.color('mustard'));
  v.put(3, 2, 0, v.color('iron')).put(3, 6, 0, v.color('iron'));
  return v;
}

export function flareStick(lit: boolean): Vox {
  const v = new Vox(9, 3, 3);
  v.box(1, 1, 0, 5, 1, 2, v.color('red'));
  v.box(6, 1, 0, 2, 1, 2, lit ? v.color('lamp', true) : v.color('bone'));
  return v;
}

export function candle(lit: boolean): Vox {
  const v = new Vox(5, 5, 8);
  v.pill(0, 0, 0, 5, 5, 1, v.color('iron')).box(1, 1, 1, 3, 3, 3, v.color('cream'));
  if (lit) v.put(2, 2, 4, v.color('orange', true)).put(2, 2, 5, v.color('gold', true));
  return v;
}

export function paper(): Vox {
  const v = new Vox(9, 8, 2);
  v.box(1, 1, 0, 7, 6, 1, v.color('bone'));
  for (let y = 2; y < 6; y += 2) v.box(2, y, 0, 5, 1, 1, v.color('ash'));
  return v;
}

/** Glass tube in a little rack, with something in it that glows. */
export function sampleTube(): Vox {
  const v = new Vox(9, 7, 10);
  v.box(0, 1, 0, 9, 5, 1, v.color('steel')).box(0, 1, 4, 9, 1, 1, v.color('steel'));
  const g = v.color('led', true);
  for (const x of [1, 4, 7]) v.box(x, 3, 1, 1, 1, 5, g).put(x, 3, 6, v.color('bone'));
  return v;
}

/** Peg with a yellow flag, stuck beside whatever somebody has asked for. */
export function flagPeg(wave: number): Vox {
  const v = new Vox(14, 5, 26);
  v.box(1, 2, 0, 1, 1, 26, v.color('wood'));
  const c = v.color('gold');
  for (let x = 0; x < 9; x++) {
    const y = 2 + Math.round(Math.sin(x * 0.7 + wave * 1.6) * (x / 9) * 1.4);
    v.box(2 + x, y, 18 + (x >> 2), 1, 1, 7 - (x >> 2) * 2, c);
  }
  return v;
}

/** Relief parcel: wooden case with a white cross on green. */
export function aidBox(): Vox {
  const v = new Vox(18, 18, 14);
  v.box(1, 1, 0, 16, 16, 11, v.color('wood')).box(1, 1, 11, 16, 16, 1, v.color('oak'));
  for (const y of [1, 8, 16]) v.box(0, y, 0, 18, 1, 12, v.color('bark'));
  const g = v.color('signgreen');
  const w = v.color('snow');
  v.box(4, 4, 12, 10, 10, 1, g).box(8, 5, 12, 2, 8, 1, w).box(5, 8, 12, 8, 2, 1, w);
  return v;
}

export function parachute(): Vox {
  const v = new Vox(35, 35, 44);
  const a = v.color('bone');
  const b = v.color('orange');
  for (let y = 0; y < 35; y++)
    for (let x = 0; x < 35; x++) {
      const d = Math.hypot(x - 17, y - 17);
      if (d > 16.5) continue;
      const z = 28 + Math.round(Math.sqrt(16.8 * 16.8 - d * d) * 0.85);
      const slice = Math.floor(((Math.atan2(y - 17, x - 17) + Math.PI) / Math.PI) * 4);
      v.box(x, y, z - 1, 1, 1, 2, slice & 1 ? a : b);
    }
  const s = v.color('ash');
  for (const [x, y] of [
    [3, 17],
    [31, 17],
    [17, 3],
    [17, 31],
  ])
    v.line(17, 17, 12, x, y, 30, s);
  return v;
}

/** Rescue helicopter; the blades are two crossing bars that change place every picture. */
export function helicopter(turn: number): Vox {
  const v = new Vox(75, 61, 30);
  const c = v.color('orange');
  const y0 = 30;
  v.pill(30, y0 - 7, 5, 26, 15, 13, c);
  v.ball(55, y0, 11, 7, 7, 6.5, v.color('glassd'));
  v.pill(33, y0 - 6, 17, 16, 13, 3, c);
  v.box(6, y0 - 1, 12, 26, 3, 4, c).box(4, y0, 13, 4, 1, 11, v.color('bone'));
  v.box(30, y0 - 8, 9, 26, 1, 3, v.color('bone')).box(30, y0 + 8, 9, 26, 1, 3, v.color('bone'));
  for (const s of [-8, 8])
    v.box(28, y0 + s, 0, 30, 1, 1, v.color('iron'))
      .box(34, y0 + s, 1, 1, 1, 5, v.color('iron'))
      .box(50, y0 + s, 1, 1, 1, 5, v.color('iron'));
  v.box(40, y0 - 1, 20, 3, 3, 4, v.color('iron'));
  const blade = v.color('soot');
  const a = (turn / 6) * Math.PI;
  for (const t of [a, a + Math.PI / 2])
    v.line(
      41 + Math.cos(t) * 29,
      y0 + Math.sin(t) * 29,
      24,
      41 - Math.cos(t) * 29,
      y0 - Math.sin(t) * 29,
      24,
      blade,
    );
  v.put(4, y0, 24, v.color('red', true)).put(56, y0, 4, v.color('snow', true));
  return v;
}

/** Three split logs with a cord around them. */
export function firewood(): Vox {
  const v = new Vox(13, 9, 7);
  const bark = v.color('bark');
  for (const [y, z] of [
    [1, 0],
    [5, 0],
    [3, 3],
  ]) {
    v.pill(0, y, z, 13, 3, 3, bark);
    v.box(0, y, z + 1, 1, 3, 1, v.color('oak')).box(12, y, z + 1, 1, 3, 1, v.color('oak'));
    v.box(1, y + 1, z + 2, 11, 1, 1, v.color('wood'));
  }
  return v.box(4, 3, 6, 1, 3, 1, v.color('sand')).box(8, 3, 6, 1, 3, 1, v.color('sand'));
}
