import type { Color } from '../data/palette.ts';
import { hash2f } from '../core/rng.ts';
import type { Slot } from './color.ts';

/**
 * A small voxel model written in code. x runs forward (a model faces +x), y to its right, z up.
 * Cells hold a colour slot number; 0 is empty. A model can use up to 31 slots.
 */
export class Vox {
  readonly w: number;
  readonly l: number;
  readonly h: number;
  readonly d: Uint8Array;
  readonly slots: Slot[] = [];

  constructor(w: number, l: number, h: number) {
    this.w = w;
    this.l = l;
    this.h = h;
    this.d = new Uint8Array(w * l * h);
  }

  /** Registers a colour (or finds it) and returns its slot. Named slots can be recoloured later. */
  color(color: Color, glow = false, name: string = glow ? color + '*' : color): number {
    const at = this.slots.findIndex(s => s.name === name);
    if (at >= 0) return at + 1;
    if (this.slots.length >= 31) throw new Error('A voxel model can use 31 colours at most');
    this.slots.push({ name, color, glow });
    return this.slots.length;
  }

  slot(name: string, color: Color): number {
    return this.color(color, false, name);
  }

  get(x: number, y: number, z: number): number {
    if (x < 0 || y < 0 || z < 0 || x >= this.w || y >= this.l || z >= this.h) return 0;
    return this.d[(z * this.l + y) * this.w + x];
  }

  put(x: number, y: number, z: number, c: number): this {
    x |= 0;
    y |= 0;
    z |= 0;
    if (x >= 0 && y >= 0 && z >= 0 && x < this.w && y < this.l && z < this.h)
      this.d[(z * this.l + y) * this.w + x] = c;
    return this;
  }

  /** Solid box from a corner with a size. Colour 0 carves. */
  box(x: number, y: number, z: number, w: number, l: number, h: number, c: number): this {
    for (let k = z; k < z + h; k++)
      for (let j = y; j < y + l; j++) for (let i = x; i < x + w; i++) this.put(i, j, k, c);
    return this;
  }

  /** Box with its vertical edges cut by one voxel, which reads as rounded at this size. */
  pill(x: number, y: number, z: number, w: number, l: number, h: number, c: number): this {
    for (let k = z; k < z + h; k++)
      for (let j = 0; j < l; j++)
        for (let i = 0; i < w; i++) {
          if ((i === 0 || i === w - 1) && (j === 0 || j === l - 1)) continue;
          this.put(x + i, y + j, k, c);
        }
    return this;
  }

  /** Vertical cylinder or cone: radius r0 at the bottom, r1 at the top. */
  cone(cx: number, cy: number, z: number, h: number, r0: number, r1: number, c: number): this {
    for (let k = 0; k < h; k++) {
      const r = r0 + ((r1 - r0) * k) / Math.max(1, h - 1);
      this.disc(cx, cy, z + k, r, c);
    }
    return this;
  }

  disc(cx: number, cy: number, z: number, r: number, c: number): this {
    const n = Math.ceil(r);
    for (let j = -n; j <= n; j++)
      for (let i = -n; i <= n; i++)
        if (i * i + j * j <= r * r + 0.3) this.put(Math.round(cx + i), Math.round(cy + j), z, c);
    return this;
  }

  ball(cx: number, cy: number, cz: number, rx: number, ry: number, rz: number, c: number): this {
    for (let k = Math.floor(cz - rz); k <= cz + rz; k++)
      for (let j = Math.floor(cy - ry); j <= cy + ry; j++)
        for (let i = Math.floor(cx - rx); i <= cx + rx; i++) {
          const a = (i - cx) / rx;
          const b = (j - cy) / ry;
          const e = (k - cz) / rz;
          if (a * a + b * b + e * e <= 1) this.put(i, j, k, c);
        }
    return this;
  }

  line(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, c: number): this {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0), 1);
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      this.put(Math.round(x0 + (x1 - x0) * t), Math.round(y0 + (y1 - y0) * t), Math.round(z0 + (z1 - z0) * t), c);
    }
    return this;
  }

  /** Replaces some cells of one colour by another; the pattern is fixed by the seed. */
  speckle(from: number, to: number, amount: number, seed: number): this {
    for (let i = 0; i < this.d.length; i++) if (this.d[i] === from && hash2f(i, seed, 77) < amount) this.d[i] = to;
    return this;
  }

  /** Visits every filled cell; the callback returns the new slot. */
  paint(fn: (c: number, x: number, y: number, z: number) => number): this {
    let i = 0;
    for (let z = 0; z < this.h; z++)
      for (let y = 0; y < this.l; y++)
        for (let x = 0; x < this.w; x++, i++) if (this.d[i]) this.d[i] = fn(this.d[i], x, y, z);
    return this;
  }

  /** Stamps another model in; its colours are registered here by name. */
  stamp(src: Vox, ox: number, oy: number, oz: number): this {
    const map = [0, ...src.slots.map(s => this.color(s.color, s.glow, s.name))];
    let i = 0;
    for (let z = 0; z < src.h; z++)
      for (let y = 0; y < src.l; y++)
        for (let x = 0; x < src.w; x++, i++) if (src.d[i]) this.put(ox + x, oy + y, oz + z, map[src.d[i]]);
    return this;
  }

  /**
   * Tips the model over by quarter turns: 1 falls on its face, 2 stands on its head, 3 lies on its back.
   * The result rests on the ground and is centred again.
   */
  pitched(quarters: number): Vox {
    const q = ((quarters % 4) + 4) % 4;
    if (q === 0) return this;
    const cells: [number, number, number, number][] = [];
    let i = 0;
    for (let z = 0; z < this.h; z++)
      for (let y = 0; y < this.l; y++)
        for (let x = 0; x < this.w; x++, i++) {
          if (!this.d[i]) continue;
          if (q === 1) cells.push([z, y, -x, this.d[i]]);
          else if (q === 2) cells.push([-x, y, -z, this.d[i]]);
          else cells.push([-z, y, x, this.d[i]]);
        }
    const low = (k: 0 | 2): number => cells.reduce((m, c) => Math.min(m, c[k]), Infinity);
    const high = (k: 0 | 2): number => cells.reduce((m, c) => Math.max(m, c[k]), -Infinity);
    const [x0, z0] = [low(0), low(2)];
    const out = new Vox(high(0) - x0 + 1, this.l, high(2) - z0 + 1);
    out.slots.push(...this.slots);
    for (const [x, y, z, c] of cells) out.put(x - x0, y, z - z0, c);
    return out;
  }

  /** Same model turned by quarter turns around its middle. */
  turned(quarters: number): Vox {
    const q = ((quarters % 4) + 4) % 4;
    if (q === 0) return this;
    const out = q === 2 ? new Vox(this.w, this.l, this.h) : new Vox(this.l, this.w, this.h);
    out.slots.push(...this.slots);
    let i = 0;
    for (let z = 0; z < this.h; z++)
      for (let y = 0; y < this.l; y++)
        for (let x = 0; x < this.w; x++, i++) {
          if (!this.d[i]) continue;
          if (q === 1) out.put(this.l - 1 - y, x, z, this.d[i]);
          else if (q === 2) out.put(this.w - 1 - x, this.l - 1 - y, z, this.d[i]);
          else out.put(y, this.w - 1 - x, z, this.d[i]);
        }
    return out;
  }
}
