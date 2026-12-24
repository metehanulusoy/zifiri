import { hash2f } from '../../core/rng.ts';
import { BASE, type Color } from '../../data/palette.ts';
import { hex, shade } from '../../render/color.ts';
import { drawText } from '../../render/font.ts';

const OPAQUE = 0xff000000;

/** 4 x 4 ordered dither, 0..1. The ground of the town uses the same pattern. */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + 0.5) / 16);

/** Threshold of the dither pattern at a pixel, 0..1. */
export function bayer(x: number, y: number): number {
  return BAYER[(y & 3) * 4 + (x & 3)];
}

/** A palette colour as a pixel, darker or lighter by `f`. */
export function ink(c: Color, f = 1): number {
  return (hex(f === 1 ? BASE[c] : shade(BASE[c], f)) | OPAQUE) >>> 0;
}

/** Four neighbouring tones of one colour, dark to light. */
export function tones(c: Color, lo = 0.84, hi = 1.06): number[] {
  return [0, 1, 2, 3].map(i => ink(c, lo + ((hi - lo) * i) / 3));
}

/** Soft value noise, 0..1. */
export function cloud(x: number, y: number, seed: number): number {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  const a = hash2f(x0, y0, seed);
  const b = hash2f(x0 + 1, y0, seed);
  const c = hash2f(x0, y0 + 1, seed);
  const d = hash2f(x0 + 1, y0 + 1, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

/** A small picture in interface pixels. Everything behind the texts is drawn with these few strokes. */
export class Paint {
  readonly w: number;
  readonly h: number;
  readonly px: Uint32Array;

  constructor(w: number, h: number) {
    this.w = Math.max(1, Math.round(w));
    this.h = Math.max(1, Math.round(h));
    this.px = new Uint32Array(this.w * this.h);
  }

  dot(x: number, y: number, c: number): void {
    if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.px[y * this.w + x] = c;
  }

  at(x: number, y: number): number {
    return x >= 0 && y >= 0 && x < this.w && y < this.h ? this.px[y * this.w + x] : 0;
  }

  /** Solid box; colour 0 erases. */
  rect(x: number, y: number, w: number, h: number, c: number): void {
    const x0 = Math.max(0, x);
    const x1 = Math.min(this.w, x + w);
    if (x1 <= x0) return;
    for (let j = Math.max(0, y); j < Math.min(this.h, y + h); j++)
      this.px.fill(c, j * this.w + x0, j * this.w + x1);
  }

  frame(x: number, y: number, w: number, h: number, c: number, t = 1): void {
    this.rect(x, y, w, t, c);
    this.rect(x, y + h - t, w, t, c);
    this.rect(x, y + t, t, h - t * 2, c);
    this.rect(x + w - t, y + t, t, h - t * 2, c);
  }

  /** Fills a box with tones picked by `value` (0..1), dithered where two of them meet. */
  tone(
    x: number,
    y: number,
    w: number,
    h: number,
    list: readonly number[],
    value: (x: number, y: number) => number,
  ): void {
    const n = list.length;
    for (let j = Math.max(0, y); j < Math.min(this.h, y + h); j++)
      for (let i = Math.max(0, x); i < Math.min(this.w, x + w); i++) {
        const v = value(i, j) * (n - 1) + BAYER[(j & 3) * 4 + (i & 3)];
        this.px[j * this.w + i] = list[Math.max(0, Math.min(n - 1, Math.floor(v)))];
      }
  }

  /** Scatters a colour over a share of the pixels in the dither pattern. Leaves empty pixels alone. */
  veil(x: number, y: number, w: number, h: number, c: number, share: number, onEmpty = false): void {
    for (let j = Math.max(0, y); j < Math.min(this.h, y + h); j++)
      for (let i = Math.max(0, x); i < Math.min(this.w, x + w); i++) {
        const o = j * this.w + i;
        if ((onEmpty || this.px[o] !== 0) && BAYER[(j & 3) * 4 + (i & 3)] < share) this.px[o] = c;
      }
  }

  /** Random single pixels, for grain and dirt. */
  speck(x: number, y: number, w: number, h: number, c: number, share: number, seed: number): void {
    for (let j = Math.max(0, y); j < Math.min(this.h, y + h); j++)
      for (let i = Math.max(0, x); i < Math.min(this.w, x + w); i++) {
        const o = j * this.w + i;
        if (this.px[o] !== 0 && hash2f(i, j, seed) < share) this.px[o] = c;
      }
  }

  line(x0: number, y0: number, x1: number, y1: number, c: number): void {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let i = 0; i <= n; i++)
      this.dot(Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n), c);
  }

  dash(x0: number, y0: number, x1: number, y1: number, c: number, on = 3, off = 2): void {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let i = 0; i <= n; i++)
      if (i % (on + off) < on)
        this.dot(Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n), c);
  }

  /** A seam: light thread with its own shadow on the lower right. */
  seam(x: number, y: number, w: number, h: number, thread: number, under: number): void {
    const sides = [
      [x, y, x + w - 1, y],
      [x, y + h - 1, x + w - 1, y + h - 1],
      [x, y, x, y + h - 1],
      [x + w - 1, y, x + w - 1, y + h - 1],
    ];
    for (const [a, b, c, d] of sides) this.dash(a + 1, b + 1, c + 1, d + 1, under);
    for (const [a, b, c, d] of sides) this.dash(a, b, c, d, thread);
  }

  disc(cx: number, cy: number, r: number, c: number): void {
    const n = Math.ceil(r);
    for (let j = -n; j <= n; j++)
      for (let i = -n; i <= n; i++) if (i * i + j * j <= r * r + 0.4) this.dot(cx + i, cy + j, c);
  }

  ring(cx: number, cy: number, r: number, c: number, t = 1): void {
    const n = Math.ceil(r + 1);
    for (let j = -n; j <= n; j++)
      for (let i = -n; i <= n; i++) {
        const d = Math.sqrt(i * i + j * j);
        if (d <= r + 0.5 && d > r + 0.5 - t) this.dot(cx + i, cy + j, c);
      }
  }

  /** Cuts the four corners into steps, the way every edge in this world is rounded. */
  steps(x: number, y: number, w: number, h: number, n: number): void {
    for (let i = 0; i < n; i++) {
      const k = n - i - (i > 0 && n > 2 ? 1 : 0);
      if (k <= 0) break;
      for (const yy of [y + i, y + h - 1 - i]) {
        this.rect(x, yy, k, 1, 0);
        this.rect(x + w - k, yy, k, 1, 0);
      }
    }
  }

  /** Ragged border on one side: pixels are missing where something was torn off. */
  tear(side: 'top' | 'bottom', x: number, w: number, y: number, depth: number, seed: number): void {
    for (let i = 0; i < w; i++) {
      const n = cloud(i / 5, 3, seed) * 0.7 + hash2f(i, 1, seed) * 0.3;
      const d = Math.round(n * depth);
      if (side === 'top') this.rect(x + i, y, 1, d, 0);
      else this.rect(x + i, y - d, 1, d, 0);
    }
  }

  /** One-pixel border in `c` around everything drawn so far. */
  outline(c: number): void {
    const src = this.px.slice();
    const { w, h } = this;
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const o = y * w + x;
        if (src[o] !== 0) continue;
        if (
          (x > 0 && src[o - 1]) ||
          (x < w - 1 && src[o + 1]) ||
          (y > 0 && src[o - w]) ||
          (y < h - 1 && src[o + w])
        )
          this.px[o] = c;
      }
  }

  /** Hard shadow to the lower right on empty pixels, half of them left open. */
  cast(dx: number, dy: number, c: number): void {
    const { w, h } = this;
    const src = this.px.slice();
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const o = y * w + x;
        if (src[o] !== 0) continue;
        const from = x - dx >= 0 && y - dy >= 0 ? src[(y - dy) * w + x - dx] : 0;
        if (from !== 0 && ((x + y) & 1) === 0) this.px[o] = c;
      }
  }

  write(text: string, x: number, y: number, c: number, scale = 1): void {
    drawText(this, text, x, y, c, scale);
  }

  stamp(src: Paint, x: number, y: number): void {
    for (let j = 0; j < src.h; j++)
      for (let i = 0; i < src.w; i++) {
        const c = src.px[j * src.w + i];
        if (c !== 0) this.dot(x + i, y + j, c);
      }
  }

  /** Puts the picture on a canvas of exactly its size. */
  show(canvas: HTMLCanvasElement): void {
    if (canvas.width !== this.w) canvas.width = this.w;
    if (canvas.height !== this.h) canvas.height = this.h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const img = ctx.createImageData(this.w, this.h);
    new Uint32Array(img.data.buffer).set(this.px);
    ctx.putImageData(img, 0, 0);
  }
}
