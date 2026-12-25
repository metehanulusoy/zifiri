import type { Building } from '../world/grid.ts';
import { TILT, type Sprite } from './bake.ts';
import { BASE } from '../data/palette.ts';
import { FLAG, hex } from './color.ts';
import { darken, type Frame } from './frame.ts';
import { CHUNK } from './ground.ts';
import { NO_LINE, ROCK, type Plot } from './raster.ts';

/** Chunks are drawn a little larger than they are, so outlines know their neighbours. */
export const PAD = 2;
export const WORK = CHUNK + PAD * 2;
const INK = (hex(BASE.ink) | 0x03000000) >>> 0;
const G = (FLAG.GROUND << 24) >>> 0;
/** Rock that is lower than the rock before it by more than this gets a line there. */
const DROP = 7;

export interface Chunk {
  C: Uint32Array;
  Z: Uint8Array;
  /** Roofs and near walls, shown unless somebody is inside. */
  upC: Uint32Array | null;
  upZ: Uint8Array | null;
  upId: Uint8Array | null;
  used: number;
  /** Painted to the end; and whether the world has changed since. */
  ready: boolean;
  stale: boolean;
}

export function blank(): Chunk {
  return {
    C: new Uint32Array(CHUNK * CHUNK),
    Z: new Uint8Array(CHUNK * CHUNK),
    upC: null,
    upZ: null,
    upId: null,
    used: 0,
    ready: false,
    stale: false,
  };
}

export interface Placed {
  sprite: Sprite;
  pal: Uint32Array;
  x: number;
  y: number;
  z: number;
  flags: number;
  owner: number;
}

/** A stain keeps what the ground knows about itself: puddles, shade, indoors. */
export function soak(C: Uint32Array, i: number, color: number): void {
  const c = C[i];
  if ((c & G) === 0) return;
  const flags = c & 0xff000000;
  C[i] = (flags & (FLAG.SHADE << 24)) !== 0 ? (darken(color) | flags) >>> 0 : (color | flags) >>> 0;
}

export function copy(f: Frame, c: Chunk, left: number, top: number): void {
  const a = Math.max(0, -left);
  const b = Math.min(CHUNK, f.w - left);
  if (a >= b) return;
  for (let y = Math.max(0, -top); y < CHUNK && top + y < f.h; y++) {
    const d = f.origin + (top + y) * f.stride + left + a;
    f.C.set(c.C.subarray(y * CHUNK + a, y * CHUNK + b), d);
    f.Z.set(c.Z.subarray(y * CHUNK + a, y * CHUNK + b), d);
  }
}

export function groundShadow(C: Uint32Array, s: Placed, u0: number, v0: number, cos: number, sin: number): void {
  const m = s.sprite.shadow!;
  const left = Math.floor(s.x * cos - s.y * sin) - u0 + m.ox;
  const top = Math.floor((s.x * sin + s.y * cos) * TILT) - v0 + m.oy;
  for (let y = Math.max(0, -top); y < m.h && top + y < CHUNK; y++)
    for (let x = Math.max(0, -left); x < m.w && left + x < CHUNK; x++) {
      if (m.m[y * m.w + x] === 0) continue;
      const i = (top + y) * CHUNK + left + x;
      if ((C[i] & (FLAG.SHADE << 24)) === 0) C[i] = darken(C[i]);
    }
}

/** Is q a nearer thing than p, so that its outline belongs on p? */
export function lineAt(P: Plot, i: number, y: number): number {
  const { O, Z, size } = P;
  const me = O[i];
  const depth = y + Z[i];
  let top = 0;
  for (let k = 0; k < 4; k++) {
    const j = k === 0 ? i - 1 : k === 1 ? i + 1 : k === 2 ? i - size : i + size;
    const o = O[j];
    if (o === 0 || o === NO_LINE || (o === me && o !== ROCK)) continue;
    const d = y + (k === 2 ? -1 : k === 3 ? 1 : 0) + Z[j];
    if (depth < d + (o === me ? -DROP : 3) && Z[j] >= top) top = Math.max(1, Z[j]);
  }
  return top;
}

export function merge(P: Plot, C: Uint32Array, Z: Uint8Array): void {
  if (!P.used) return;
  for (let y = 0, o = 0; y < CHUNK; y++) {
    let i = (y + PAD) * WORK + PAD;
    for (let x = 0; x < CHUNK; x++, o++, i++) {
      const line = lineAt(P, i, y);
      if (line > 0 && line >= P.Z[i]) {
        C[o] = P.C[i] === 0 ? ((C[o] & (FLAG.INDOOR << 24)) | INK) >>> 0 : INK;
        Z[o] = line;
      } else if (P.C[i] !== 0) {
        C[o] = P.C[i];
        Z[o] = P.Z[i];
      }
    }
  }
}

export function roofLayer(P: Plot, chunk: Chunk, buildings: Building[]): void {
  const C = chunk.upC ?? new Uint32Array(CHUNK * CHUNK);
  const Z = chunk.upZ ?? new Uint8Array(CHUNK * CHUNK);
  const I = chunk.upId ?? new Uint8Array(CHUNK * CHUNK);
  chunk.upC = chunk.upZ = chunk.upId = null;
  C.fill(0);
  let any = false;
  let last = 0;
  for (let y = 0, o = 0; y < CHUNK; y++) {
    let i = (y + PAD) * WORK + PAD;
    for (let x = 0; x < CHUNK; x++, o++, i++) {
      const line = lineAt(P, i, y);
      const own = P.O[i];
      if (own !== 0 && own !== NO_LINE) last = own >> 2;
      if (line > 0 && line >= P.Z[i]) {
        C[o] = INK | (FLAG.HIGH << 24);
        Z[o] = line;
        I[o] = neighbourId(P, i) || last;
        any = true;
      } else if (P.C[i] !== 0) {
        C[o] = P.C[i];
        Z[o] = P.Z[i];
        I[o] = own === NO_LINE ? last : own >> 2;
        any = true;
      }
    }
  }
  if (!any || buildings.length === 0) return;
  chunk.upC = C;
  chunk.upZ = Z;
  chunk.upId = I;
}

export function neighbourId(P: Plot, i: number): number {
  for (const j of [i - 1, i + 1, i - P.size, i + P.size])
    if (P.O[j] !== 0 && P.O[j] !== NO_LINE) return P.O[j] >> 2;
  return 0;
}
