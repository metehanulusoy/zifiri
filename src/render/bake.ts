import type { Vox } from './vox.ts';
import { FACE } from './color.ts';

/** Vertical squash of the tilted view: one world pixel to the south is 0.72 screen pixels down. */
export const TILT = 0.72;

/** Shadow on the ground per pixel of height, in screen space (light from the upper left). */
export const SHADOW_X = 0.5;
export const SHADOW_Y = 0.16;

export interface Mask {
  w: number;
  h: number;
  ox: number;
  oy: number;
  m: Uint8Array;
}

/** One baked view of a model: palette index and height per pixel, plus row bounds for fast drawing. */
export interface Sprite {
  w: number;
  h: number;
  /** Offset of the top-left pixel from the anchor (the model's middle on the ground). */
  ox: number;
  oy: number;
  idx: Uint8Array;
  z: Uint8Array;
  from: Uint16Array;
  to: Uint16Array;
  shadow: Mask | null;
}

export interface BakeOptions {
  outline?: boolean;
  shadow?: boolean;
}

/** The filled part of a model, in cells. */
interface Extent {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  top: number;
}

/** A model does not change any more once it is baked, so it is measured only once for all its views. */
const EXTENTS = new WeakMap<Vox, Extent>();

function extentOf(vox: Vox): Extent {
  const known = EXTENTS.get(vox);
  if (known) return known;
  const e = { x0: vox.w, x1: 0, y0: vox.l, y1: 0, top: 1 };
  for (let z = 0, i = 0; z < vox.h; z++)
    for (let y = 0; y < vox.l; y++)
      for (let x = 0; x < vox.w; x++, i++) {
        if (vox.d[i] === 0) continue;
        if (x < e.x0) e.x0 = x;
        if (x >= e.x1) e.x1 = x + 1;
        if (y < e.y0) e.y0 = y;
        if (y >= e.y1) e.y1 = y + 1;
        e.top = z + 1;
      }
  EXTENTS.set(vox, e);
  return e;
}

/** The steps of a ray that can meet the model. Most rays pass beside it for more than half of their way. */
const span = { from: 0, to: 0 };

/** Cuts the span down to where a coordinate, `at` first and `step` more every time, lies between two borders. */
function clip(at: number, step: number, lo: number, hi: number): void {
  if (Math.abs(step) < 1e-6) {
    if (at < lo || at > hi) span.to = -1;
    return;
  }
  const p = (lo - at) / step;
  const q = (hi - at) / step;
  span.from = Math.max(span.from, Math.floor(p < q ? p : q));
  span.to = Math.min(span.to, Math.ceil(p < q ? q : p));
}

/**
 * Renders a voxel model seen under an angle. For every pixel a ray walks down through the slices:
 * the first filled voxel is the visible one, because along a view ray higher always means nearer.
 */
export function bake(vox: Vox, angle: number, opts: BakeOptions = {}): Sprite {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const hw = vox.w / 2;
  const hl = vox.l / 2;
  const e = extentOf(vox);
  const box = screenBox(vox, e, c, s);
  const x0 = Math.floor(box.u0) - 1;
  const x1 = Math.ceil(box.u1) + 1;
  const y0 = Math.floor(box.v0 - e.top) - 1;
  const y1 = Math.ceil(box.v1) + 1;
  const w = x1 - x0;
  const h = y1 - y0;
  const idx = new Uint8Array(w * h);
  const zb = new Uint8Array(w * h);
  const { d, w: vw, l: vl } = vox;
  const layer = vw * vl;
  const stepX = s / TILT;
  const stepY = c / TILT;
  const zTop = e.top - 1;
  for (let py = 0; py < h; py++) {
    for (let px = 0; px < w; px++) {
      const u = px + x0 + 0.5;
      const v = (py + y0 + 0.5 + zTop) / TILT;
      const lx = u * c + v * s + hw;
      const ly = -u * s + v * c + hl;
      span.from = 0;
      span.to = zTop;
      clip(lx, -stepX, e.x0 - 1, e.x1 + 1);
      clip(ly, -stepY, e.y0 - 1, e.y1 + 1);
      for (let k = span.from; k <= span.to; k++) {
        const z = zTop - k;
        // Two samples per slice: one step of the ray is 1.39 voxels long and would skip thin parts.
        let gx = Math.floor(lx - stepX * (k - 0.5));
        let gy = Math.floor(ly - stepY * (k - 0.5));
        let slot = gx < 0 || gy < 0 || gx >= vw || gy >= vl ? 0 : d[z * layer + gy * vw + gx];
        if (slot === 0) {
          gx = Math.floor(lx - stepX * k);
          gy = Math.floor(ly - stepY * k);
          if (gx < 0 || gy < 0 || gx >= vw || gy >= vl) continue;
          slot = d[z * layer + gy * vw + gx];
          if (slot === 0) continue;
        }
        const o = py * w + px;
        idx[o] = slot * 8 + faceOf(vox, gx, gy, z, angle);
        zb[o] = z;
        break;
      }
    }
  }
  if (opts.outline !== false) outline(idx, zb, w, h);
  const from = new Uint16Array(h);
  const to = new Uint16Array(h);
  for (let y = 0; y < h; y++) {
    let a = 0;
    let b = w;
    while (a < w && idx[y * w + a] === 0) a++;
    while (b > a && idx[y * w + b - 1] === 0) b--;
    from[y] = a;
    to[y] = b;
  }
  return {
    w,
    h,
    ox: x0,
    oy: y0,
    idx,
    z: zb,
    from,
    to,
    shadow: opts.shadow === false ? null : castShadow(vox, e, c, s),
  };
}

/** The filled part of a model on the view plane, so empty margins cost nothing. */
function screenBox(vox: Vox, e: Extent, c: number, s: number): { u0: number; u1: number; v0: number; v1: number } {
  const out = { u0: Infinity, u1: -Infinity, v0: Infinity, v1: -Infinity };
  for (const x of [e.x0 - vox.w / 2, e.x1 - vox.w / 2])
    for (const y of [e.y0 - vox.l / 2, e.y1 - vox.l / 2]) {
      const u = x * c - y * s;
      const v = (x * s + y * c) * TILT;
      out.u0 = Math.min(out.u0, u);
      out.u1 = Math.max(out.u1, u);
      out.v0 = Math.min(out.v0, v);
      out.v1 = Math.max(out.v1, v);
    }
  return out;
}

function faceOf(vox: Vox, x: number, y: number, z: number, angle: number): number {
  if (vox.get(x, y, z + 1) === 0) {
    // A top surface next to something taller on the lit side sits in its shade.
    const a = -2.356 - angle;
    const dx = Math.round(Math.cos(a) * 1.4);
    const dy = Math.round(Math.sin(a) * 1.4);
    return vox.get(x + dx, y + dy, z + 1) !== 0 ? FACE.TOP_DARK : FACE.TOP;
  }
  let nx = 0;
  let ny = 0;
  for (let j = -1; j <= 1; j++)
    for (let i = -1; i <= 1; i++)
      if ((i !== 0 || j !== 0) && vox.get(x + i, y + j, z) === 0) {
        nx += i;
        ny += j;
      }
  if (nx === 0 && ny === 0) return FACE.S;
  return faceFromAngle(Math.atan2(ny, nx) + angle);
}

/** Maps a screen direction (0 = right, 90 degrees = down) to one of the five visible side faces. */
export function faceFromAngle(a: number): number {
  a -= Math.PI * 2 * Math.floor(a / (Math.PI * 2));
  if (a > Math.PI) a = a > Math.PI * 1.5 ? 0 : Math.PI;
  return FACE.W + Math.round((Math.PI - a) / (Math.PI / 4));
}

/** Adds the one-pixel dark line around the silhouette. */
function outline(idx: Uint8Array, z: Uint8Array, w: number, h: number): void {
  const src = idx.slice();
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const o = y * w + x;
      if (src[o] !== 0) continue;
      let best = -1;
      if (x > 0 && src[o - 1]) best = Math.max(best, z[o - 1]);
      if (x < w - 1 && src[o + 1]) best = Math.max(best, z[o + 1]);
      if (y > 0 && src[o - w]) best = Math.max(best, z[o - w]);
      if (y < h - 1 && src[o + w]) best = Math.max(best, z[o + w]);
      if (best >= 0) {
        idx[o] = 1;
        z[o] = best;
      }
    }
}

function castShadow(vox: Vox, e: Extent, c: number, s: number): Mask {
  const hw = vox.w / 2;
  const hl = vox.l / 2;
  const box = screenBox(vox, e, c, s);
  const x0 = Math.floor(box.u0);
  const y0 = Math.floor(box.v0);
  const w = Math.ceil(box.u1 + e.top * SHADOW_X) - x0 + 1;
  const h = Math.ceil(box.v1 + e.top * SHADOW_Y) - y0 + 1;
  const m = new Uint8Array(w * h);
  const { d, w: vw, l: vl } = vox;
  const stepX = -SHADOW_X * c - (SHADOW_Y / TILT) * s;
  const stepY = SHADOW_X * s - (SHADOW_Y / TILT) * c;
  for (let py = 0; py < h; py++)
    for (let px = 0; px < w; px++) {
      const u = px + x0 + 0.5;
      const v = (py + y0 + 0.5) / TILT;
      const lx = u * c + v * s + hw;
      const ly = -u * s + v * c + hl;
      span.from = 1;
      span.to = e.top - 1;
      clip(lx, stepX, e.x0, e.x1);
      clip(ly, stepY, e.y0, e.y1);
      for (let z = span.from; z <= span.to; z++) {
        const gx = Math.floor(lx + stepX * z);
        const gy = Math.floor(ly + stepY * z);
        if (gx < 0 || gy < 0 || gx >= vw || gy >= vl) continue;
        if (d[(z * vl + gy) * vw + gx] !== 0) {
          m[py * w + px] = 1;
          break;
        }
      }
    }
  return { w, h, ox: x0, oy: y0, m };
}
