import { hex } from '../color.ts';
import { fill, type Surface } from '../font.ts';

/** Opaque pixel of a 0xRRGGBB colour. */
export const paint = (h: number): number => (hex(h) | 0xff000000) >>> 0;

/** Colours of the display, the same as in the cover picture. */
export const INK = {
  dark: paint(0x0c0b14),
  text: paint(0xf4ead0),
  clock: paint(0xc9c3ea),
  wave: paint(0xff9a6a),
  red: paint(0xff6a55),
  hp: paint(0xd8453e),
  hpTop: paint(0xf0776a),
  stamina: paint(0xe0b13a),
  staminaTop: paint(0xf4d470),
  empty: paint(0x2a2636),
  slot: paint(0x181622),
  line: paint(0x4a4660),
  good: paint(0x8dbb66),
  cold: paint(0x7fc4e8),
  dim: paint(0x8a83a0),
  gold: paint(0xffd866),
  yes: paint(0x5cd6ff),
  no: paint(0xff9a3c),
  acid: paint(0xb8f03c),
} as const;

/** Mixes a box of a finished picture with a colour; `a` is 0..256. */
export function veil(s: Surface, x: number, y: number, w: number, h: number, color: number, a: number): void {
  const x0 = Math.max(0, x);
  const x1 = Math.min(s.w, x + w);
  const y1 = Math.min(s.h, y + h);
  for (let j = Math.max(0, y); j < y1; j++)
    for (let i = j * s.w + x0, end = j * s.w + x1; i < end; i++) s.px[i] = blend(s.px[i], color, a);
}

/** One pixel over another. Works on empty pixels too: those take the colour and the strength as alpha. */
export function blend(under: number, over: number, a: number): number {
  if (under >>> 24 === 0) return ((over & 0xffffff) | (Math.min(255, a) << 24)) >>> 0;
  const rb = under & 0xff00ff;
  const g = under & 0x00ff00;
  const orb = over & 0xff00ff;
  const og = over & 0x00ff00;
  const nrb = (rb + (((orb - rb) * a) >> 8)) & 0xff00ff;
  const ng = (g + (((og - g) * a) >> 8)) & 0x00ff00;
  return ((under & 0xff000000) | nrb | ng) >>> 0;
}

/** A gauge as in the cover picture: one bright line on top, a dark rim, notches at the quarters. */
export function gauge(
  s: Surface,
  x: number,
  y: number,
  w: number,
  h: number,
  share: number,
  color: number,
  top: number,
): void {
  fill(s, x - 1, y - 1, w + 2, h + 2, INK.dark);
  fill(s, x, y, w, h, INK.empty);
  const n = Math.max(share > 0 ? 1 : 0, Math.round(w * Math.min(1, share)));
  fill(s, x, y, n, h, color);
  fill(s, x, y, n, 1, top);
}

/** Copies a small picture with transparent pixels. */
export function stick(
  s: Surface,
  px: Uint32Array,
  pw: number,
  ph: number,
  x: number,
  y: number,
  scale = 1,
  dim = 256,
): void {
  for (let j = 0; j < ph; j++)
    for (let i = 0; i < pw; i++) {
      const c = px[j * pw + i];
      if (c === 0) continue;
      if (scale === 1 && dim === 256) {
        const ax = x + i;
        const ay = y + j;
        if (ax >= 0 && ay >= 0 && ax < s.w && ay < s.h) s.px[ay * s.w + ax] = c;
      } else if (dim === 256) fill(s, x + i * scale, y + j * scale, scale, scale, c);
      else veil(s, x + i * scale, y + j * scale, scale, scale, c, dim);
    }
}
