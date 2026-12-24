/**
 * Sound as plain numbers. No page and no audio nodes in here, so the same code runs in a worker,
 * in Node and in the tests.
 */
import type { Rng } from '../core/rng.ts';

export type Wave = Float32Array<ArrayBuffer>;
/** Value over time in seconds. */
export type Curve = (t: number) => number;
/** Decaying sines: frequency, seconds to fall by 60 dB, loudness. */
export type Modes = readonly (readonly [number, number, number])[];
export type FilterKind = 'lp' | 'hp' | 'bp';
/** Makes one take of a sound; `v` is the number of the take. */
export type Recipe = (sr: number, rng: Rng, v: number) => Wave;

export const TAU = Math.PI * 2;

export function db(d: number): number {
  return 10 ** (d / 20);
}

export function clamp(x: number, lo: number, hi: number): number {
  return x < lo ? lo : x > hi ? hi : x;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function silence(sr: number, seconds: number): Wave {
  return new Float32Array(Math.max(1, Math.round(sr * seconds)));
}

export function white(n: number, rng: Rng): Wave {
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = rng.float() * 2 - 1;
  return out;
}

/** White noise of a given length in seconds. */
export function hiss(sr: number, seconds: number, rng: Rng): Wave {
  return white(Math.max(1, Math.round(sr * seconds)), rng);
}

/**
 * State variable filter; the band-pass peaks at 0 dB. A moving frequency is read every 16 samples.
 * With `loop` the end of the sound runs through first, so a seamless input stays seamless.
 */
export function svf(x: Wave, sr: number, kind: FilterKind, freq: number | Curve, q = 0.707, loop = false): Wave {
  const n = x.length;
  const out = new Float32Array(n);
  const path = typeof freq === 'function' ? freq : null;
  const k = 1 / q;
  const mode = kind === 'lp' ? 0 : kind === 'bp' ? 1 : 2;
  const top = sr * 0.47;
  let g = Math.tan((Math.PI * clamp(path ? path(0) : (freq as number), 5, top)) / sr);
  let a1 = 1 / (1 + g * (g + k));
  let a2 = g * a1;
  let a3 = g * a2;
  let s1 = 0;
  let s2 = 0;
  const warm = loop ? Math.min(n, Math.round(sr * 0.5)) : 0;
  for (let i = -warm; i < n; i++) {
    const j = i < 0 ? n + i : i;
    if (path && (i & 15) === 0) {
      g = Math.tan((Math.PI * clamp(path(j / sr), 5, top)) / sr);
      a1 = 1 / (1 + g * (g + k));
      a2 = g * a1;
      a3 = g * a2;
    }
    const v0 = x[j];
    const v3 = v0 - s2;
    const v1 = a1 * s1 + a2 * v3;
    const v2 = s2 + a2 * s1 + a3 * v3;
    s1 = 2 * v1 - s1;
    s2 = 2 * v2 - s2;
    if (i >= 0) out[i] = mode === 0 ? v2 : mode === 1 ? k * v1 : v0 - k * v1 - v2;
  }
  return out;
}

/** Noise between two frequencies, the raw material of cloth, breath, rain and wind. */
export function band(sr: number, seconds: number, lo: number, hi: number, rng: Rng, q = 0.65): Wave {
  return svf(svf(hiss(sr, seconds, rng), sr, 'hp', lo, q), sr, 'lp', hi, q);
}

/** Falls with time constant `tau` after a short straight attack, both in seconds. */
export function decay(x: Wave, sr: number, tau: number, attack = 0.0005): Wave {
  const m = Math.exp(-1 / (tau * sr));
  const na = Math.max(1, attack * sr);
  let e = 1;
  for (let i = 0; i < x.length; i++) {
    x[i] *= e * (i < na ? i / na : 1);
    e *= m;
  }
  return x;
}

export function shape(x: Wave, sr: number, env: Curve): Wave {
  for (let i = 0; i < x.length; i++) x[i] *= env(i / sr);
  return x;
}

/** Straight lines through [time, value] points. */
export function curve(points: readonly (readonly [number, number])[]): Curve {
  const last = points[points.length - 1];
  return t => {
    if (t <= points[0][0]) return points[0][1];
    for (let i = 1; i < points.length; i++) {
      const [t1, v1] = points[i];
      if (t > t1) continue;
      const [t0, v0] = points[i - 1];
      return v0 + ((v1 - v0) * (t - t0)) / (t1 - t0 || 1);
    }
    return last[1];
  };
}

/** Half a sine from 0 to 0 over `len` seconds. */
export function hump(len: number, power = 1): Curve {
  return t => (t <= 0 || t >= len ? 0 : Math.sin((t / len) * Math.PI) ** power);
}

/** Soft clipping that glues layers together; full scale stays full scale. */
export function drive(x: Wave, amount: number): Wave {
  const norm = 1 / Math.tanh(amount);
  for (let i = 0; i < x.length; i++) x[i] = Math.tanh(x[i] * amount) * norm;
  return x;
}

/** Adds `src` into `dst` at a time. With `wrap` it runs over the end into the beginning, for loops. */
export function mix(dst: Wave, src: Wave, sr: number, at = 0, gain = 1, wrap = false): Wave {
  const n = dst.length;
  const off = Math.round(at * sr);
  if (!wrap) {
    const from = Math.max(0, -off);
    const to = Math.min(src.length, n - off);
    for (let i = from; i < to; i++) dst[off + i] += src[i] * gain;
    return dst;
  }
  let j = ((off % n) + n) % n;
  for (let i = 0; i < src.length; i++) {
    dst[j] += src[i] * gain;
    if (++j === n) j = 0;
  }
  return dst;
}

/** Struck body: a sum of decaying sines, two multiplications per mode and sample. */
export function modal(dst: Wave, sr: number, at: number, modes: Modes, gain = 1, wrap = false): Wave {
  const n = dst.length;
  const off = Math.round(at * sr);
  for (const [f, t60, amp] of modes) {
    if (f >= sr * 0.46) continue;
    const w = (TAU * f) / sr;
    const r = 0.001 ** (1 / (t60 * sr));
    const c = 2 * r * Math.cos(w);
    const r2 = r * r;
    let y1 = (-Math.sin(w) / r) * amp * gain;
    let y2 = (-Math.sin(2 * w) / r2) * amp * gain;
    const len = Math.round(t60 * sr * 1.15);
    const end = wrap ? len : Math.min(len, n - off);
    for (let i = 0; i < end; i++) {
      const y = c * y1 - r2 * y2;
      y2 = y1;
      y1 = y;
      const j = off + i;
      dst[wrap ? j % n : j] += y;
    }
  }
  return dst;
}

/** Sine gliding from f0 to f1 within `dur`, falling with `tau` until it is gone. */
export function sweep(
  dst: Wave,
  sr: number,
  at: number,
  dur: number,
  f0: number,
  f1: number,
  tau: number,
  amp: number,
  wrap = false,
): Wave {
  const n = dst.length;
  const off = Math.round(at * sr);
  const len = Math.round(tau * 6 * sr);
  const ratio = Math.log(f1 / f0);
  const rise = 0.001 * sr;
  const fall = 0.004 * sr;
  const slide = dur * sr;
  let ph = 0;
  for (let i = 0; i < len; i++) {
    let j = off + i;
    if (wrap) j %= n;
    else if (j >= n) break;
    ph += (TAU * f0 * Math.exp(ratio * Math.min(1, i / slide))) / sr;
    const a = Math.min(1, i / rise, (len - i) / fall) * Math.exp(-i / (tau * sr));
    dst[j] += Math.sin(ph) * a * amp;
  }
  return dst;
}

/** Very short filtered noise with a squared fall: clicks, crackles, drops, splinters. */
export function grain(
  dst: Wave,
  sr: number,
  at: number,
  dur: number,
  f: number,
  q: number,
  amp: number,
  rng: Rng,
  wrap = false,
): Wave {
  const n = dst.length;
  const len = Math.max(4, Math.round(dur * sr));
  const off = Math.round(at * sr);
  const g = Math.tan((Math.PI * clamp(f, 20, sr * 0.46)) / sr);
  const k = 1 / q;
  const a1 = 1 / (1 + g * (g + k));
  const a2 = g * a1;
  const a3 = g * a2;
  let s1 = 0;
  let s2 = 0;
  for (let i = 0; i < len; i++) {
    const v3 = rng.float() * 2 - 1 - s2;
    const v1 = a1 * s1 + a2 * v3;
    const v2 = s2 + a2 * s1 + a3 * v3;
    s1 = 2 * v1 - s1;
    s2 = 2 * v2 - s2;
    const e = 1 - i / len;
    let j = off + i;
    if (wrap) j %= n;
    else if (j >= n) break;
    if (j >= 0) dst[j] += k * v1 * e * e * amp * 2;
  }
  return dst;
}

export function fade(x: Wave, sr: number, inS = 0.001, outS = 0.01): Wave {
  const n = x.length;
  const a = Math.min(n, Math.round(inS * sr));
  const b = Math.min(n, Math.round(outS * sr));
  for (let i = 0; i < a; i++) x[i] *= i / a;
  for (let i = 0; i < b; i++) x[n - 1 - i] *= i / b;
  return x;
}

export function removeDc(x: Wave): Wave {
  let m = 0;
  for (let i = 0; i < x.length; i++) m += x[i];
  m /= x.length;
  for (let i = 0; i < x.length; i++) x[i] -= m;
  return x;
}

export function peakOf(x: Wave): number {
  let p = 0;
  for (let i = 0; i < x.length; i++) {
    const a = x[i] < 0 ? -x[i] : x[i];
    if (a > p) p = a;
  }
  return p;
}

export function normalize(x: Wave, toDb = -1): Wave {
  const g = db(toDb) / Math.max(1e-9, peakOf(x));
  for (let i = 0; i < x.length; i++) x[i] *= g;
  return x;
}

export function gain(x: Wave, g: number): Wave {
  for (let i = 0; i < x.length; i++) x[i] *= g;
  return x;
}

/** Slow random curve 0..1 that repeats after `len` seconds: whole numbers of cycles only. */
export function slowWave(rng: Rng, len: number, cycles: readonly number[]): Curve {
  const parts = cycles.map(c => [(TAU * c) / len, rng.float() * TAU, 0.5 + rng.float() * 0.5] as const);
  const sum = parts.reduce((s, p) => s + p[2], 0);
  return t => {
    let v = 0;
    for (const [w, ph, a] of parts) v += a * Math.sin(w * t + ph);
    return 0.5 + (0.5 * v) / sum;
  };
}

/** Plays a finished wave faster or slower. Much cheaper than making a new one. */
export function resample(x: Wave, ratio: number): Wave {
  const n = Math.max(1, Math.floor((x.length - 1) / ratio));
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const p = i * ratio;
    const k = p | 0;
    out[i] = x[k] + (x[k + 1] - x[k]) * (p - k);
  }
  return out;
}

export function reverse(x: Wave): Wave {
  return x.slice().reverse();
}

/** Correction that rounds the corners of a sawtooth, so high notes do not whistle. */
export function blep(p: number, dp: number): number {
  if (p < dp) {
    p /= dp;
    return p + p - p * p - 1;
  }
  if (p > 1 - dp) {
    p = (p - 1) / dp;
    return p * p + p + p + 1;
  }
  return 0;
}

/**
 * Friction: something sticks and slips. Impulses whose spacing drifts with `period` (seconds)
 * and whose strength follows `force`; run them through resonances to get wood, metal or skin.
 */
export function stickSlip(sr: number, len: number, period: Curve, force: Curve, rng: Rng, rough = 0.14): Wave {
  const out = silence(sr, len);
  let t = 0.001;
  while (t < len - 0.002) {
    const i = Math.round(t * sr);
    const a = force(t) * rng.range(0.6, 1);
    out[i] += a;
    if (i + 1 < out.length) out[i + 1] -= a * 0.6;
    t += Math.max(0.0008, period(t) * rng.range(1 - rough, 1 + rough));
  }
  return out;
}

/** Runs one excitation through several resonances: [frequency, sharpness, loudness]. */
export function resonate(x: Wave, sr: number, bands: Modes, loop = false): Wave {
  const out = new Float32Array(x.length);
  for (const [f, q, g] of bands) if (f < sr * 0.46) mix(out, svf(x, sr, 'bp', f, q, loop), sr, 0, g);
  return out;
}
