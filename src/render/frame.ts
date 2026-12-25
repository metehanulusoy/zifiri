import type { Mask, Sprite } from './bake.ts';
import { FLAG } from './color.ts';
import type { Box } from './hud/edges.ts';

/** Hidden border around the visible picture, so moving sprites never need clipping. */
export const GUARD = 72;

const GROUND_BIT = FLAG.GROUND << 24;
const SHADE_BIT = FLAG.SHADE << 24;

/** The player, on a little picture of his own that glides between the pixels of the big one. */
export interface Hero {
  px: Uint32Array;
  w: number;
  h: number;
  /** Place on the visible picture in fractions of a pixel. */
  x: number;
  y: number;
  shown: boolean;
  /** What the figure covers of the picture. Null while he drives or is not shown. */
  body: Box | null;
}

/** Colour plus height per pixel. Higher always means nearer, so drawing order does not matter. */
export class Frame {
  w = 0;
  h = 0;
  stride = 0;
  origin = 0;
  C = new Uint32Array(0);
  Z = new Uint8Array(0);
  /** The same colours seen as signed numbers, which the engine handles faster. */
  I = new Int32Array(0);

  resize(w: number, h: number): void {
    if (w === this.w && h === this.h) return;
    this.w = w;
    this.h = h;
    this.stride = w + GUARD * 2;
    this.origin = GUARD * this.stride + GUARD;
    const n = this.stride * (h + GUARD * 2);
    this.C = new Uint32Array(n);
    this.I = new Int32Array(this.C.buffer);
    this.Z = new Uint8Array(n);
  }

  fits(s: { w: number; h: number }, left: number, top: number): boolean {
    return left >= -GUARD && top >= -GUARD && left + s.w <= this.w + GUARD && top + s.h <= this.h + GUARD;
  }

  /** Draws a baked sprite with its anchor at (x, y), lifted by `lift` pixels. */
  blit(s: Sprite, pal: Uint32Array, x: number, y: number, lift = 0, flags = 0): void {
    const left = x + s.ox;
    const top = y + s.oy - lift;
    if (!this.fits(s, left, top)) return;
    const { C, Z, stride } = this;
    const { idx, z: sz, from, to, w } = s;
    const fl = (flags << 24) >>> 0;
    let row = this.origin + top * stride + left;
    for (let py = 0, q0 = 0; py < s.h; py++, q0 += w, row += stride) {
      const end = to[py];
      for (let px = from[py]; px < end; px++) {
        const c = idx[q0 + px];
        if (c === 0) continue;
        const z = sz[q0 + px] + lift;
        const i = row + px;
        if (z >= Z[i]) {
          Z[i] = z;
          C[i] = pal[c] | fl;
        }
      }
    }
  }

  /** Darkens open ground once under a shadow mask. */
  shadow(m: Mask, x: number, y: number): void {
    const left = x + m.ox;
    const top = y + m.oy;
    if (!this.fits(m, left, top)) return;
    const { C, stride } = this;
    let row = this.origin + top * stride + left;
    for (let py = 0, q = 0; py < m.h; py++, row += stride)
      for (let px = 0; px < m.w; px++, q++) {
        if (m.m[q] === 0) continue;
        const c = C[row + px];
        if ((c & GROUND_BIT) !== 0 && (c & SHADE_BIT) === 0) C[row + px] = darken(c);
      }
  }

  /** Single pixel with a height test. */
  /** Lets `share` (0..256) of a colour show over whatever is there already; the light still falls on both. */
  haze(x: number, y: number, z: number, color: number, share: number): void {
    const sy = y - z;
    if (x < 0 || sy < 0 || x >= this.w || sy >= this.h) return;
    const i = this.origin + sy * this.stride + x;
    if (z < this.Z[i]) return;
    const c = this.C[i];
    const keep = 256 - share;
    const rb = (((c & 0xff00ff) * keep + (color & 0xff00ff) * share) >>> 8) & 0xff00ff;
    const g = (((c & 0x00ff00) * keep + (color & 0x00ff00) * share) >>> 8) & 0x00ff00;
    this.C[i] = ((c & 0xff000000) | rb | g) >>> 0;
  }

  dot(x: number, y: number, z: number, color: number): void {
    const sy = y - z;
    if (x < 0 || sy < 0 || x >= this.w || sy >= this.h) return;
    const i = this.origin + sy * this.stride + x;
    if (z >= this.Z[i]) {
      this.C[i] = color;
      this.Z[i] = z;
    }
  }
}

/** 65 % brightness, keeps the flag byte and marks the pixel as shaded. */
export function darken(c: number): number {
  const rb = (((c & 0xff00ff) * 166) >>> 8) & 0xff00ff;
  const g = (((c & 0x00ff00) * 166) >>> 8) & 0x00ff00;
  return ((c & 0xff000000) | rb | g | SHADE_BIT) >>> 0;
}
