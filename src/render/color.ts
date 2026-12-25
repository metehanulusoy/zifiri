import { BASE, type Color } from '../data/palette.ts';

/**
 * Pixels are 32-bit little-endian ABGR, ready for ImageData. The top byte carries flags while a
 * frame is being built and is replaced by opaque alpha in the lighting pass.
 */
export const FLAG = {
  FACE: 7, // bits 0-2: which way the surface looks, see FACE below; on ground: how soon it floods
  SHADE: 8, // ground: already darkened by a shadow; elsewhere: a moving thing that no snow settles on
  HIGH: 16, // roof or other high surface that ground lights do not reach; on ground: pressed down where snow lies
  INDOOR: 32, // lit by the indoor ambient colour
  GROUND: 64, // flat ground: takes shadows, snow and wetness
  GLOW: 128, // gives its own light, ignores darkness
} as const;

/** Marks people and the dead among the things that move, which are never as high as a roof: they hide each other. */
export const ALIVE = FLAG.SHADE | FLAG.HIGH;

/** Face codes stored in sprites: 0 is the top, 1..5 run from screen left over down to screen right. */
export const FACE = { TOP: 0, W: 1, SW: 2, S: 3, SE: 4, E: 5, TOP_DARK: 6, LINE: 7 } as const;

/** Side faces sit at 72 % and swing 16 % with their direction; light comes from the upper left. */
export const FACE_LIGHT = [1, 0.88, 0.835, 0.72, 0.605, 0.56, 0.84, 1];

export function rgb(r: number, g: number, b: number): number {
  return (r | (g << 8) | (b << 16)) >>> 0;
}

export function hex(h: number): number {
  return rgb((h >> 16) & 255, (h >> 8) & 255, h & 255);
}

/** Darkens a 0xRRGGBB colour and leans it towards indigo, so shadows never turn grey. */
export function shade(h: number, f: number): number {
  const k = f < 1 ? (1 - f) * 0.28 : 0;
  const ch = (shift: number, cool: number): number => {
    const v = ((h >> shift) & 255) * f;
    return Math.max(0, Math.min(255, Math.round(v + (cool - v) * k)));
  };
  return (ch(16, 0x1e) << 16) | (ch(8, 0x1c) << 8) | ch(0, 0x38);
}

export interface Slot {
  name: string;
  color: Color;
  glow: boolean;
}

export type Recolor = Partial<Record<string, Color>>;

/** Expands colour slots to a 256-entry table indexed by slot * 8 + face. */
export function buildPalette(slots: readonly Slot[], recolor?: Recolor): Uint32Array {
  const pal = new Uint32Array(256);
  pal[1] = hex(BASE.ink) | 0x03000000;
  slots.forEach((s, i) => {
    const base = BASE[recolor?.[s.name] ?? s.color];
    for (let f = 0; f < 8; f++) {
      const c = s.glow ? hex(base) : hex(shade(base, FACE_LIGHT[f]));
      const face = f === FACE.TOP_DARK || f === FACE.LINE ? 0 : f;
      pal[(i + 1) * 8 + f] = (c | (face << 24) | (s.glow ? FLAG.GLOW << 24 : 0)) >>> 0;
    }
  });
  return pal;
}

/** A copy of a palette pushed towards one colour: hit flash, burning, freezing. */
export function tintPalette(pal: Uint32Array, tint: number, amount: number): Uint32Array {
  const out = new Uint32Array(pal.length);
  const t = hex(tint);
  for (let i = 0; i < pal.length; i++) {
    if (pal[i] === 0) continue;
    let v = pal[i] & 0xff000000;
    for (let s = 0; s < 24; s += 8) {
      const a = (pal[i] >>> s) & 255;
      const b = (t >>> s) & 255;
      v |= Math.round(a + (b - a) * amount) << s;
    }
    out[i] = v >>> 0;
  }
  return out;
}

const RIMS = new Map<number, WeakMap<Uint32Array, Uint32Array>>();

/** The same colours with a border that glows in the given 0xRRGGBB, for figures the eye must not lose. */
export function rimmed(pal: Uint32Array, color: number): Uint32Array {
  let known = RIMS.get(color);
  if (!known) RIMS.set(color, (known = new WeakMap()));
  let out = known.get(pal);
  if (!out) {
    out = pal.slice();
    out[1] = (hex(color) | ((FLAG.GLOW | FACE.S) << 24)) >>> 0;
    known.set(pal, out);
  }
  return out;
}
