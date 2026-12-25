import { faceFromAngle, TILT, type Sprite } from './bake.ts';

/** Drawing target for static geometry: colour, height and owner per pixel, under one camera angle. */
export class Plot {
  readonly size: number;
  readonly C: Uint32Array;
  readonly Z: Uint8Array;
  /** Who drew the pixel. Lines are drawn where the owner changes; 0 is nobody. */
  readonly O: Uint16Array;
  u0 = 0;
  v0 = 0;
  cos = 1;
  sin = 0;
  angle = 0;
  used = false;

  constructor(size: number) {
    this.size = size;
    this.C = new Uint32Array(size * size);
    this.Z = new Uint8Array(size * size);
    this.O = new Uint16Array(size * size);
  }

  begin(u0: number, v0: number, angle: number): void {
    this.u0 = u0;
    this.v0 = v0;
    this.angle = angle;
    this.cos = Math.cos(angle);
    this.sin = Math.sin(angle);
    if (this.used) {
      this.C.fill(0);
      this.Z.fill(0);
      this.O.fill(0);
    }
    this.used = false;
  }

  /**
   * Upright rectangle from ground point A to B, drawn only when its outer side faces the camera.
   * Seen from outside, A is on the left. `shade(s, z)` gets world pixels along the wall.
   */
  face(
    ax: number,
    ay: number,
    bx: number,
    by: number,
    z0: number,
    z1: number,
    owner: number,
    shade: (s: number, z: number, face: number) => number,
    slope: ((s: number) => number) | null = null,
  ): void {
    const { cos, sin, size, C, Z, O } = this;
    const dx = bx - ax;
    const dy = by - ay;
    const len = Math.sqrt(dx * dx + dy * dy);
    // Outward normal, turned into the view.
    const nx = -dy / len;
    const ny = dx / len;
    if (nx * sin + ny * cos <= 0.02) return;
    const ua = ax * cos - ay * sin - this.u0;
    const ub = bx * cos - by * sin - this.u0;
    const va = (ax * sin + ay * cos) * TILT - this.v0;
    const vb = (bx * sin + by * cos) * TILT - this.v0;
    if (Math.abs(ub - ua) < 0.3) return;
    const face = faceFromAngle(Math.atan2(ny, nx) + this.angle);
    const from = Math.max(0, Math.ceil(Math.min(ua, ub) - 0.5));
    const to = Math.min(size - 1, Math.floor(Math.max(ua, ub) - 0.5));
    for (let u = from; u <= to; u++) {
      const t = (u + 0.5 - ua) / (ub - ua);
      const s = t * len;
      const ground = Math.floor(va + (vb - va) * t);
      const top = slope === null ? z1 : Math.min(z1, slope(s));
      for (let z = Math.max(z0, ground - size + 1); z < top; z++) {
        const v = ground - z;
        if (v < 0) break;
        const i = v * size + u;
        if (z < Z[i]) continue;
        const c = shade(s, z, face);
        if (c === 0) continue;
        C[i] = c;
        Z[i] = z;
        O[i] = owner;
        this.used = true;
      }
    }
  }

  /** Flat axis-aligned rectangle at height z. */
  top(
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    z: number,
    owner: number,
    shade: (x: number, y: number) => number,
  ): void {
    const { cos, sin, size, C, Z, O } = this;
    let lo = Infinity;
    let hi = -Infinity;
    for (const [x, y] of [
      [x0, y0],
      [x1, y0],
      [x0, y1],
      [x1, y1],
    ]) {
      const v = (x * sin + y * cos) * TILT - this.v0 - z;
      lo = Math.min(lo, v);
      hi = Math.max(hi, v);
    }
    const from = Math.max(0, Math.floor(lo));
    const to = Math.min(size - 1, Math.ceil(hi));
    for (let v = from; v <= to; v++) {
      const w = (v + 0.5 + this.v0 + z) / TILT;
      // x = u*cos + w*sin and y = -u*sin + w*cos: clip u against both slabs.
      let a = -Infinity;
      let b = Infinity;
      const px = w * sin;
      const py = w * cos;
      if (Math.abs(cos) > 1e-6) {
        const p = (x0 - px) / cos;
        const q = (x1 - px) / cos;
        a = Math.max(a, Math.min(p, q));
        b = Math.min(b, Math.max(p, q));
      } else if (px < x0 || px >= x1) continue;
      if (Math.abs(sin) > 1e-6) {
        const p = (py - y0) / sin;
        const q = (py - y1) / sin;
        a = Math.max(a, Math.min(p, q));
        b = Math.min(b, Math.max(p, q));
      } else if (py < y0 || py >= y1) continue;
      const ua = Math.max(0, Math.ceil(a - this.u0 - 0.5));
      const ub = Math.min(size - 1, Math.ceil(b - this.u0 - 0.5) - 1);
      for (let u = ua; u <= ub; u++) {
        const i = v * size + u;
        if (z < Z[i]) continue;
        const uu = u + 0.5 + this.u0;
        const c = shade(uu * cos + px, -uu * sin + py);
        if (c === 0) continue;
        C[i] = c;
        Z[i] = z;
        O[i] = owner;
        this.used = true;
      }
    }
  }

  /**
   * Slanted rectangle: starts on the line A to B at height z0 and drops by `fall` per pixel while it
   * runs `depth` pixels outwards (to the side a wall from A to B faces). `shade(s, t, z)`.
   */
  slope(
    ax: number,
    ay: number,
    bx: number,
    by: number,
    depth: number,
    z0: number,
    fall: number,
    owner: number,
    shade: (s: number, t: number) => number,
  ): void {
    const { cos, sin, size, C, Z, O } = this;
    const len = Math.sqrt((bx - ax) ** 2 + (by - ay) ** 2);
    const dx = (bx - ax) / len;
    const dy = (by - ay) / len;
    const nx = -dy;
    const ny = dx;
    // One unit of height moves the ray by this much along and across the slope.
    const stepS = (sin * dx + cos * dy) / TILT;
    const stepT = (sin * nx + cos * ny) / TILT;
    const k = 1 + fall * stepT;
    if (k <= 0.02) return;
    const z1 = z0 - fall * depth;
    let lo = Infinity;
    let hi = -Infinity;
    let ul = Infinity;
    let ur = -Infinity;
    for (const s of [0, len])
      for (const t of [0, depth]) {
        const x = ax + dx * s + nx * t;
        const y = ay + dy * s + ny * t;
        const v = (x * sin + y * cos) * TILT - this.v0 - (z0 - fall * t);
        const u = x * cos - y * sin - this.u0;
        lo = Math.min(lo, v);
        hi = Math.max(hi, v);
        ul = Math.min(ul, u);
        ur = Math.max(ur, u);
      }
    for (let v = Math.max(0, Math.floor(lo)); v <= Math.min(size - 1, Math.ceil(hi)); v++)
      for (let u = Math.max(0, Math.floor(ul)); u <= Math.min(size - 1, Math.ceil(ur)); u++) {
        const uu = u + 0.5 + this.u0;
        const ww = (v + 0.5 + this.v0) / TILT;
        const px = uu * cos + ww * sin - ax;
        const py = -uu * sin + ww * cos - ay;
        const t0 = px * nx + py * ny;
        const z = (z0 - fall * t0) / k;
        const t = t0 + z * stepT;
        if (t < 0 || t >= depth || z < Math.min(z0, z1) - 0.5) continue;
        const s = px * dx + py * dy + z * stepS;
        if (s < 0 || s >= len) continue;
        const i = v * size + u;
        const h = Math.max(1, Math.floor(z));
        if (h < Z[i]) continue;
        const c = shade(s, t);
        if (c === 0) continue;
        C[i] = c;
        Z[i] = h;
        O[i] = owner;
        this.used = true;
      }
  }

  /** Box made of its visible sides and its top. */
  box(
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    z0: number,
    z1: number,
    owner: number,
    side: (s: number, z: number, face: number) => number,
    top: (x: number, y: number) => number,
  ): void {
    this.face(x0, y1, x1, y1, z0, z1, owner, side);
    this.face(x1, y0, x0, y0, z0, z1, owner, side);
    this.face(x1, y1, x1, y0, z0, z1, owner, side);
    this.face(x0, y0, x0, y1, z0, z1, owner, side);
    this.top(x0, y0, x1, y1, z1 - 1, owner, top);
  }

  /** Copies a baked model in. Models bring their own outline, so they own no line here. */
  stamp(sp: Sprite, pal: Uint32Array, x: number, y: number, lift: number, flags: number, owner = NO_LINE): void {
    const { size, C, Z, O } = this;
    const left = Math.floor(x * this.cos - y * this.sin) - this.u0 + sp.ox;
    const top = Math.floor((x * this.sin + y * this.cos) * TILT) - this.v0 + sp.oy - lift;
    if (left >= size || top >= size || left + sp.w <= 0 || top + sp.h <= 0) return;
    const fl = (flags << 24) >>> 0;
    for (let py = Math.max(0, -top); py < sp.h && top + py < size; py++) {
      const a = Math.max(sp.from[py], -left);
      const b = Math.min(sp.to[py], size - left);
      let q = py * sp.w + a;
      let i = (top + py) * size + left + a;
      for (let px = a; px < b; px++, q++, i++) {
        const c = sp.idx[q];
        if (c === 0) continue;
        const z = sp.z[q] + lift;
        if (z < Z[i]) continue;
        Z[i] = z;
        C[i] = (pal[c] | fl) >>> 0;
        O[i] = owner;
        this.used = true;
      }
    }
  }
}

/** Owner of pixels that never get a line around them. */
export const NO_LINE = 0xffff;
/** Owner of rock: blocks that touch are one mountain, and there is a line only where it drops away. */
export const ROCK = 0xfffe;
