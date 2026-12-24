/** Weather of a wet mountain: rain on leaves and on tin, wind in the pines, thunder in the valley. */
import type { Rng } from '../core/rng.ts';
import {
  curve,
  decay,
  drive,
  fade,
  gain,
  grain,
  hiss,
  mix,
  modal,
  normalize,
  shape,
  silence,
  slowWave,
  svf,
  sweep,
  white,
  type Recipe,
  type Wave,
} from './dsp.ts';

function drops(
  o: Wave,
  sr: number,
  len: number,
  perSecond: number,
  lo: number,
  hi: number,
  amp: number,
  rng: Rng,
): void {
  const count = Math.round(perSecond * len);
  for (let i = 0; i < count; i++)
    grain(
      o,
      sr,
      rng.float() * len,
      rng.range(0.001, 0.0045),
      rng.range(lo, hi),
      rng.range(1, 3),
      amp * rng.float() ** 2.6,
      rng,
      true,
    );
}

function curtain(sr: number, len: number, hp: number, lp: number, low: number, rng: Rng): Wave {
  const n = Math.round(sr * len);
  const x = svf(svf(white(n, rng), sr, 'hp', hp, 0.6, true), sr, 'lp', lp, 0.6, true);
  if (low) mix(x, svf(white(n, rng), sr, 'bp', 420, 0.5, true), sr, 0, low);
  const sway = slowWave(rng, len, [1, 2, 3, 5]);
  return shape(x, sr, t => 0.8 + 0.4 * sway(t));
}

export const rainLight: Recipe = (sr, rng) => {
  const o = gain(curtain(sr, 4, 1800, 7000, 0, rng), 0.1);
  drops(o, sr, 4, 190, 1400, 6800, 0.75, rng);
  return o;
};

export const rainHeavy: Recipe = (sr, rng) => {
  const o = gain(curtain(sr, 4, 500, 6200, 0.55, rng), 0.42);
  drops(o, sr, 4, 700, 900, 5200, 0.6, rng);
  return o;
};

/** Heard from below: each drop rings one of a few fixed notes of the tin roof. */
export const rainRoof: Recipe = (sr, rng) => {
  const len = 4;
  const o = gain(curtain(sr, len, 180, 1700, 0.8, rng), 0.24);
  const plate = [254, 443, 551, 669, 1330, 1986] as const;
  for (let i = 0; i < 260 * len; i++) {
    const a = 0.32 * rng.float() ** 2.2;
    const t = rng.float() * len;
    modal(o, sr, t, [[rng.pick(plate) * rng.range(0.97, 1.03), 0.035, a]], 1, true);
    grain(o, sr, t, 0.003, rng.range(1500, 3200), 1.2, a * 0.9, rng, true);
  }
  return o;
};

/** Swells of low noise laid over each other, close together at first. */
function rumble(
  o: Wave,
  sr: number,
  rng: Rng,
  from: number,
  len: number,
  lp: number,
  tau: number,
  amp: number,
): void {
  let t = from;
  while (t < len - 0.5) {
    const d = rng.range(0.22, 0.75);
    const n = svf(hiss(sr, d * 2, rng), sr, 'lp', lp * rng.range(0.45, 1), 0.9);
    shape(n, sr, x => Math.sin(Math.min(1, x / (d * 2)) * Math.PI) ** 2);
    mix(o, n, sr, t, amp * 2.6 * Math.exp((-(t - from) / tau) * 0.55) * rng.range(0.45, 1));
    t += rng.range(0.08, 0.3);
  }
}

/** The sky tears first, then the boom, then the valley passes it on. */
export const thunderNear: Recipe = (sr, rng) => {
  const len = 4.6;
  const o = silence(sr, len);
  let t = 0;
  for (let k = 0; k < 5; k++) {
    const f = rng.range(700, 2300);
    const d = rng.range(0.05, 0.16);
    const tear = svf(
      hiss(sr, d * 4, rng),
      sr,
      'bp',
      curve([
        [0, f * 1.6],
        [d * 3, f * 0.4],
      ]),
      0.8,
    );
    mix(o, decay(tear, sr, d, 0.001), sr, t, 1.5 * rng.range(0.55, 1));
    t += rng.range(0.03, 0.12);
  }
  sweep(o, sr, 0.05, 1.1, 120, 38, 0.38, 1);
  rumble(o, sr, rng, 0.12, len, 420, 1.1, 0.95);
  return fade(drive(o, 1.9), sr, 0, 0.5);
};

export const thunderFar: Recipe = (sr, rng) => {
  const len = 6;
  const o = silence(sr, len);
  rumble(o, sr, rng, 0, len, 230, 2.6, 1);
  rumble(o, sr, rng, 0.05, len, 950, 2.2, 0.32);
  // Bending the wave adds higher partials, so a phone does not lose all of it.
  const y = drive(normalize(svf(o, sr, 'hp', 45, 0.7), 0), 3);
  return fade(y, sr, 0.25, 1);
};

/** Out of a clear sky before a red night: one hard crack, no rain, almost no echo. */
export const thunderDry: Recipe = (sr, rng) => {
  const o = silence(sr, 2.2);
  for (let k = 0; k < 3; k++) {
    const crack = svf(
      hiss(sr, 0.3, rng),
      sr,
      'bp',
      curve([
        [0, 2600],
        [0.25, 420],
      ]),
      0.7,
    );
    mix(o, decay(crack, sr, 0.05 + k * 0.02, 0.0008), sr, k * 0.045, 1.8);
  }
  sweep(o, sr, 0.03, 0.8, 130, 41, 0.25, 1.1);
  const tail = svf(hiss(sr, 2.2, rng), sr, 'lp', 340, 0.8);
  mix(
    o,
    shape(tail, sr, t => Math.min(1, t / 0.08) * Math.exp(-t / 0.42)),
    sr,
    0,
    1.6,
  );
  return fade(drive(o, 2.2), sr, 0, 0.4);
};

/** Gusts through needles: a low push, two soft whistles, and the hiss of the crowns behind them. */
export const wind: Recipe = (sr, rng, v) => {
  const len = 8;
  const n = Math.round(sr * len);
  const speed = slowWave(rng, len, [1, 2, 3, 5]);
  const base = white(n, rng);
  const low = svf(base, sr, 'lp', t => 260 + 520 * speed(t), 0.6, true);
  const howl = svf(base, sr, 'bp', t => (v ? 330 : 390) + (v ? 170 : 240) * speed(t), 14, true);
  const howl2 = svf(base, sr, 'bp', t => (v ? 640 : 560) + 260 * speed(t), 18, true);
  const pines = svf(white(n, rng), sr, 'bp', t => 2100 + 1700 * speed(t), 0.8, true);
  const o: Wave = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const s = speed(i / sr);
    o[i] = low[i] * (0.35 + 0.75 * s) + howl[i] * s * s * 2.1 + howl2[i] * s ** 3 * 1.5 + pines[i] * s * s * 0.5;
  }
  return o;
};

/** Water over stones: many small bubbles, each a tone that rises as it closes. */
export const stream: Recipe = (sr, rng) => {
  const len = 5;
  const o = gain(svf(white(Math.round(sr * len), rng), sr, 'bp', 900, 0.5, true), 0.16);
  for (let i = 0; i < 90 * len; i++) {
    const f = 380 * 2 ** (rng.float() * 2.4);
    sweep(
      o,
      sr,
      rng.float() * len,
      0.05,
      f,
      f * rng.range(1.1, 1.5),
      rng.range(0.008, 0.026),
      0.3 * rng.float() ** 1.7,
      true,
    );
  }
  return o;
};
