/** Instruments: a small fiddle with a hoarse bow, a bagpipe reed, a plucked long-neck, and a big drum. */
import type { Rng } from '../core/rng.ts';
import { blep, drive, grain, mix, modal, silence, svf, sweep, TAU, type Modes, type Wave } from './dsp.ts';

export interface Touch {
  /** Slides in from this pitch. */
  from?: number;
  /** Very short note before it, from above. */
  grace?: number;
  /** The bow takes a second string along: its pitch as a share of the first. */
  second?: number;
  attack?: number;
}

/** One bowed note, without the wooden body. */
export function bow(
  o: Wave,
  sr: number,
  t0: number,
  dur: number,
  f: number,
  amp: number,
  rng: Rng,
  k: Touch = {},
): void {
  const n = Math.round((dur + 0.06) * sr);
  const off = Math.round(t0 * sr);
  const from = k.from ?? f;
  const attack = k.attack ?? 0.04;
  // A slow bow sings, a hurried one scratches.
  const scratch = attack > 0.06 ? 0.22 : 0.42;
  let p1 = rng.float();
  let p2 = rng.float();
  let hair = 0;
  for (let i = 0; i < n && off + i < o.length; i++) {
    const t = i / sr;
    const shake = t > 0.22 ? Math.min(1, (t - 0.22) / 0.3) * 0.0052 * Math.sin(TAU * 5.4 * t) : 0;
    const base = k.grace && t < 0.055 ? k.grace : from + (f - from) * Math.min(1, t / 0.045);
    const d1 = (base * (1 + shake)) / sr;
    p1 += d1;
    if (p1 >= 1) p1 -= 1;
    let s = 2 * p1 - 1 - blep(p1, d1);
    if (k.second) {
      const d2 = d1 * k.second;
      p2 += d2;
      if (p2 >= 1) p2 -= 1;
      s += 0.6 * (2 * p2 - 1 - blep(p2, d2));
    }
    hair = hair * 0.72 + (rng.float() * 2 - 1) * 0.28;
    const edge = Math.min(1, t / attack) * Math.min(1, Math.max(0, (dur + 0.06 - t) / 0.07));
    const swell = 0.82 + 0.18 * Math.sin(Math.min(1, t / Math.max(0.2, dur)) * Math.PI);
    o[off + i] += (s + hair * scratch) * edge * swell * amp;
  }
}

function body(x: Wave, sr: number, bands: Modes, dry: number, top: number): Wave {
  const o: Wave = new Float32Array(x.length);
  for (const [f, q, g] of bands) mix(o, svf(x, sr, 'bp', f, q), sr, 0, g);
  if (dry) mix(o, x, sr, 0, dry);
  return svf(o, sr, 'lp', top, 0.6);
}

/** A narrow box of plum wood. 867 Hz is a measured resonance of such a fiddle. */
export const fiddleBody = (x: Wave, sr: number): Wave =>
  // prettier-ignore
  body(x, sr, [[290, 2.5, 0.5], [520, 3, 0.8], [867, 4, 1], [1650, 2.5, 0.7], [2900, 2.2, 0.42]], 0.1, 5200);

/** Two reeds that never agree completely. The bag presses evenly, so a note has no swell. */
export function reed(o: Wave, sr: number, t0: number, dur: number, f: number, amp: number, k: Touch = {}): void {
  const n = Math.round(dur * sr);
  const off = Math.round(t0 * sr);
  for (const twin of [1, 1.0036]) {
    let p = 0.13;
    for (let i = 0; i < n && off + i < o.length; i++) {
      const t = i / sr;
      const d = ((k.grace && t < 0.05 ? k.grace : f) * twin) / sr;
      p += d;
      if (p >= 1) p -= 1;
      let q = p + 0.36;
      if (q >= 1) q -= 1;
      const s = 2 * p - 1 - blep(p, d) - (2 * q - 1 - blep(q, d));
      o[off + i] += s * Math.min(1, t / 0.008, (dur - t) / 0.012) * amp * 0.5;
    }
  }
}

// prettier-ignore
export const reedBody = (x: Wave, sr: number): Wave => body(x, sr, [[480, 1.6, 0.6], [1150, 2, 1], [2300, 2.2, 0.75], [3600, 2, 0.3]], 0, 5600);

/**
 * A pair of thin strings struck with a cherry-bark pick: noise goes round in a delay line one period
 * long and loses its edge with each round.
 */
export function pluck(o: Wave, sr: number, t0: number, f: number, amp: number, rng: Rng, ring = 2.4): void {
  const off = Math.round(t0 * sr);
  for (const twin of [0.9985, 1.0017]) {
    const period = sr / (f * twin);
    // The averaging filter below holds the wave back by 0.38 of a sample, an all-pass does the rest.
    const size = Math.floor(period - 0.48);
    const rest = period - 0.38 - size;
    const all = (1 - rest) / (1 + rest);
    const line = new Float32Array(size);
    let soft = 0;
    for (let i = 0; i < size; i++) {
      soft = soft * 0.35 + (rng.float() * 2 - 1) * 0.65;
      line[i] = soft;
    }
    // Struck near the bridge: the pick takes out every seventh partial.
    const at = Math.max(1, Math.round(size / 7));
    const start = line.slice();
    for (let i = 0; i < size; i++) line[i] = start[i] - 0.8 * start[(i + size - at) % size];
    const hold = 0.001 ** (period / sr / ring);
    const n = Math.min(o.length - off, Math.round(ring * 1.1 * sr));
    let j = 0;
    let last = 0;
    let ax = 0;
    let ay = 0;
    for (let i = 0; i < n; i++) {
      const x = line[j];
      const avg = (0.62 * x + 0.38 * last) * hold;
      last = x;
      const y = all * avg + ax - all * ay;
      ax = avg;
      ay = y;
      line[j] = y;
      if (++j === size) j = 0;
      const out = Math.min(1, (n - i) / (0.05 * sr));
      if (off + i >= 0) o[off + i] += x * amp * 0.5 * out;
    }
  }
  grain(o, sr, t0, 0.005, 3200, 1.2, amp * 0.24, rng);
}

/** A shallow bowl under a long neck. */
export const luteBody = (x: Wave, sr: number): Wave =>
  // prettier-ignore
  body(x, sr, [[205, 1.8, 0.55], [430, 2.2, 0.75], [980, 1.6, 0.6], [2100, 1.4, 0.4]], 0.42, 6200);

/** Heavy beater on the one skin. */
export function drumHeavy(sr: number, rng: Rng): Wave {
  const o = silence(sr, 0.75);
  const f = rng.range(0.97, 1.03);
  sweep(o, sr, 0, 0.18, 118 * f, 66, 0.14, 0.8);
  sweep(o, sr, 0, 0.09, 262 * f, 150, 0.06, 0.75);
  sweep(o, sr, 0, 0.05, 640 * f, 400, 0.035, 0.8);
  grain(o, sr, 0, 0.02, 1100, 0.7, 1.3, rng);
  return drive(o, 1.4);
}

/** Thin stick on the other. */
export function drumThin(sr: number, rng: Rng): Wave {
  const o = silence(sr, 0.16);
  const f = rng.range(0.97, 1.03);
  modal(o, sr, 0, [
    [342 * f, 0.08, 0.35],
    [611 * f, 0.06, 0.28],
    [983 * f, 0.045, 0.2],
  ]);
  grain(o, sr, 0, 0.03, 3100, 0.9, 0.7, rng);
  return o;
}
