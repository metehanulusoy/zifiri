import { hash2f } from '../../core/rng.ts';
import type { Camera } from '../camera.ts';
import { FLAG } from '../color.ts';
import { BAYER } from '../composite.ts';
import type { Frame } from '../frame.ts';
import type { Sky } from '../mood.ts';
import { Bit, type Particles } from './particles.ts';

const INDOOR = (FLAG.INDOOR << 24) >>> 0;
const GROUND = (FLAG.GROUND << 24) >>> 0;
const STREAKS = 230;
const FLAKES = 260;

const mod = (a: number, n: number): number => ((a % n) + n) % n;

/** Mixes one pixel of the finished picture with a colour; `a` is 0..256. */
function mix(out: Uint32Array, i: number, r: number, g: number, b: number, a: number): void {
  const c = out[i];
  const cr = c & 255;
  const cg = (c >>> 8) & 255;
  const cb = (c >>> 16) & 255;
  out[i] =
    (0xff000000 |
      ((cb + (((b - cb) * a) >> 8)) << 16) |
      ((cg + (((g - cg) * a) >> 8)) << 8) |
      (cr + (((r - cr) * a) >> 8))) >>>
    0;
}

/** Drops and flakes live in the picture, not in the world: they only follow the camera so that they do not stick. */
export class Weather {
  /** 0..1 how many drops the machine may draw. */
  share = 1;
  private drip = 0;

  /** Water that hits the ground, as particles before the light is worked out. */
  splashes(f: Frame, cam: Camera, sky: Sky, parts: Particles, dt: number): void {
    if (sky.rain <= 0.05) return;
    this.drip += dt * sky.rain * 150 * this.share;
    while (this.drip >= 1) {
      this.drip--;
      const sx = Math.floor(Math.random() * f.w);
      const sy = Math.floor(Math.random() * f.h);
      const c = f.C[f.origin + sy * f.stride + sx];
      if ((c & GROUND) === 0 || (c & INDOOR) !== 0) continue;
      const at = cam.toWorld(sx, sy);
      parts.add(Bit.Splash, at.x, at.y, 0, 0, 0, 0, 0.16);
    }
  }

  /** Falls in front of everything outside; rooms with their roof off stay dry. */
  draw(f: Frame, cam: Camera, sky: Sky, out: Uint32Array, time: number): void {
    if (sky.rain > 0.05) this.rain(f, cam, sky.rain, out, time, sky.mood.sky);
    if (sky.flakes > 0.05) this.snow(f, cam, sky.flakes, out, time, sky.mood.sky);
  }

  private rain(f: Frame, cam: Camera, hard: number, out: Uint32Array, time: number, sky: readonly number[]): void {
    const { w, h, C, origin, stride } = f;
    const n = Math.floor(((STREAKS * w * h) / (480 * 270)) * hard * this.share);
    // Rain is lit by the sky, but never quite black at night.
    const r = 90 + sky[0] * 0.55;
    const g = 100 + sky[1] * 0.55;
    const b = 125 + sky[2] * 0.5;
    const span = h + 40;
    for (let k = 0; k < n; k++) {
      const speed = 430 + hash2f(k, 1, 5) * 170;
      const fall = time * speed + hash2f(k, 2, 5) * 4096;
      const round = Math.floor(fall / span);
      const y = mod(fall, span) - 20;
      const x = mod((hash2f(k, round, 7) * (w + 60) - cam.u0 * 0.9 - y * 0.22) | 0, w + 60) - 30;
      const len = 5 + Math.floor(hash2f(k, 3, 5) * 6 * hard);
      const a = 46 + Math.floor(hash2f(k, 4, 5) * 52);
      for (let j = 0; j < len; j++) {
        const px = Math.floor(x + (len - j) * 0.22);
        const py = Math.floor(y) + j;
        if (px < 0 || py < 0 || px >= w || py >= h) continue;
        if ((C[origin + py * stride + px] & INDOOR) !== 0) continue;
        mix(out, py * w + px, r, g, b, a);
      }
    }
  }

  private snow(f: Frame, cam: Camera, hard: number, out: Uint32Array, time: number, sky: readonly number[]): void {
    const { w, h, C, origin, stride } = f;
    const n = Math.floor(((FLAKES * w * h) / (480 * 270)) * hard * this.share);
    const v = 120 + (sky[0] + sky[1] + sky[2]) * 0.18;
    const c = Math.min(255, v);
    const span = h + 20;
    for (let k = 0; k < n; k++) {
      const speed = 22 + hash2f(k, 1, 9) * 34;
      const y = mod(time * speed + hash2f(k, 2, 9) * 2048 - cam.v0 * 0.9, span) - 10;
      const sway = Math.sin(time * (0.7 + hash2f(k, 5, 9)) + k) * 9;
      const x = mod(hash2f(k, 3, 9) * (w + 40) + sway + time * 9 - cam.u0 * 0.9, w + 40) - 20;
      const px = Math.floor(x);
      const py = Math.floor(y);
      const size = hash2f(k, 4, 9) < 0.22 ? 2 : 1;
      for (let j = 0; j < size; j++)
        for (let i = 0; i < size; i++) {
          const ax = px + i;
          const ay = py + j;
          if (ax < 0 || ay < 0 || ax >= w || ay >= h) continue;
          if ((C[origin + ay * stride + ax] & INDOOR) !== 0) continue;
          mix(out, ay * w + ax, c, c, Math.min(255, c + 8), size === 2 ? 210 : 165);
        }
    }
  }
}

/** Closes the picture in from its borders with dithered steps: pain, exhaustion, the red night. */
export class Vignette {
  private map = new Uint8Array(0);
  private w = 0;

  private prepare(w: number, h: number): void {
    if (this.map.length === w * h && this.w === w) return;
    this.w = w;
    this.map = new Uint8Array(w * h);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const dx = (x + 0.5) / w - 0.5;
        const dy = (y + 0.5) / h - 0.5;
        const d = Math.min(1, Math.max(0, (Math.sqrt(dx * dx * 1.05 + dy * dy * 1.25) - 0.3) / 0.36));
        this.map[y * w + x] = Math.round(d * d * 255);
      }
  }

  /** `power` 0..1; colour as three parts 0..255. */
  draw(out: Uint32Array, w: number, h: number, power: number, r: number, g: number, b: number): void {
    if (power <= 0.01) return;
    this.prepare(w, h);
    const { map } = this;
    for (let y = 0, i = 0; y < h; y++)
      for (let x = 0; x < w; x++, i++) {
        if (map[i] < 8) continue;
        const a = (((map[i] * power + BAYER[((y & 3) << 2) | (x & 3)] * 2 - 14) | 0) >> 4) << 4;
        if (a > 0) mix(out, i, r, g, b, Math.min(236, a));
      }
  }
}

export { mix };
