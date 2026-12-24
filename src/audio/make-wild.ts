/** Those who live around the town and know before anybody else when to be quiet. */
import {
  band,
  curve,
  fade,
  grain,
  hiss,
  lerp,
  mix,
  modal,
  shape,
  silence,
  svf,
  TAU,
  type Recipe,
  type Wave,
} from './dsp.ts';
import type { Rng } from '../core/rng.ts';
import { voice } from './vocal.ts';

/** Three crickets at different distances, four strokes per chirp. */
export const crickets: Recipe = (sr, rng) => {
  const len = 4;
  const o = silence(sr, len);
  // prettier-ignore
  const singers = [[4700, 3, 1, 0.13], [4480, 2.5, 0.45, 0.41], [4930, 3.5, 0.28, 0.77]] as const;
  const strokes = [0.45, 0.75, 1, 0.95] as const;
  const n = Math.round(0.021 * sr);
  for (const [f, rate, amp, off] of singers)
    for (let c = 0; c < Math.round(rate * len); c++) {
      if (rng.chance(0.07)) continue;
      const t0 = (c + off) / rate + rng.range(-0.012, 0.012);
      for (let s = 0; s < 4; s++) {
        const start = Math.round((t0 + s * 0.037) * sr);
        for (let i = 0; i < n; i++) {
          const u = i / n;
          const w = (TAU * f * (1 + 0.012 * (0.5 - u)) * i) / sr;
          const e = Math.sin(u * Math.PI) ** 0.8;
          o[(start + i + o.length) % o.length] += amp * strokes[s] * e * (Math.sin(w) + 0.16 * Math.sin(2 * w));
        }
      }
    }
  return o;
};

/** Harsh and dry, two or three calls. */
export const crow: Recipe = (sr, rng, v) => {
  const f = rng.range(0.9, 1.12);
  const one = voice(
    sr,
    {
      dur: rng.range(0.27, 0.36),
      pitch: u => 335 * f * (0.86 + 0.24 * Math.sin(Math.min(1, u * 1.25) * Math.PI) - 0.12 * u),
      mouth: [
        [0, [760, 1350, 2500, 3600, 4600]],
        [0.35, [980, 1750, 2700, 3700, 4700]],
        [1, [700, 1300, 2400, 3500, 4500]],
      ],
      amps: [-5, 0, -5, -10, -16],
      widths: [150, 220, 300, 350, 400],
      buzz: 7,
      breath: 0.36,
      drift: 0.05,
      uneven: 0.45,
      rattle: { rate: 72, depth: 0.55 },
      env: curve([
        [0, 0],
        [0.07, 1],
        [0.6, 0.85],
        [1, 0],
      ]),
      drive: 2.4,
    },
    rng,
  );
  const calls = 2 + (v % 2);
  const o = silence(sr, 0.44 * calls + 0.1);
  for (let c = 0; c < calls; c++) mix(o, one, sr, c * 0.44 * rng.range(0.97, 1.05), 1 - c * 0.13);
  return o;
};

/** One soft note of an owl: nearly a pure tone with a breath on it. */
function hoot(o: Wave, sr: number, t: number, len: number, hz: number, amp: number, rng: Rng, shake = 0): void {
  const from = Math.round(t * sr);
  const n = Math.round(len * sr);
  let ph = 0;
  for (let i = 0; i < n && from + i < o.length; i++) {
    const u = i / n;
    ph += (TAU * hz * (1 + 0.05 * Math.sin(u * Math.PI) - 0.04 * u)) / sr;
    const e = Math.sin(u * Math.PI) ** 0.7 * (1 - shake * (0.5 + 0.5 * Math.sin((TAU * 13 * i) / sr)));
    o[from + i] += amp * e * (Math.sin(ph) + 0.22 * Math.sin(2 * ph) + 0.09 * Math.sin(3 * ph));
  }
  mix(
    o,
    shape(svf(hiss(sr, len, rng), sr, 'bp', hz * 1.4, 3), sr, x => Math.sin((x / len) * Math.PI)),
    sr,
    t,
    amp * 0.16,
  );
}

export const owl: Recipe = (sr, rng, v) => {
  const o = silence(sr, 3.2);
  const f = (v % 2 ? 372 : 418) * rng.range(0.97, 1.03);
  hoot(o, sr, 0.02, 0.62, f, 0.8, rng);
  const t = rng.range(1.15, 1.45);
  hoot(o, sr, t, 0.11, f * 0.96, 0.5, rng);
  hoot(o, sr, t + 0.19, 0.12, f * 0.97, 0.6, rng);
  hoot(o, sr, t + 0.4, 1.05, f, 0.8, rng, 0.5);
  return fade(o, sr, 0.01, 0.1);
};

/** One whistled note gliding from f to g, soft at both ends. */
function whistle(o: Wave, sr: number, t: number, len: number, f: number, g: number, amp: number): void {
  const from = Math.round(t * sr);
  const n = Math.round(len * sr);
  let ph = 0;
  for (let i = 0; i < n && from + i < o.length; i++) {
    const u = i / n;
    ph += (TAU * f * (g / f) ** (u * u * (3 - 2 * u))) / sr;
    const e = Math.min(1, u * 7) * (1 - u) ** 0.8;
    o[from + i] += amp * e * (Math.sin(ph) + 0.1 * Math.sin(2 * ph));
  }
}

/** Short whistles, no two takes alike. When they stop, something is wrong. */
export const songbird: Recipe = (sr, rng, v) => {
  const o = silence(sr, 1.1);
  const base = [2900, 3500, 4100, 3200, 2600][v % 5];
  let t = 0.01;
  const notes = 3 + (v % 3);
  for (let k = 0; k < notes; k++) {
    const f = base * rng.range(0.9, 1.15);
    const len = rng.range(0.07, 0.14);
    if (v % 3 === 2 && k === notes - 1)
      // A trill to finish.
      for (let i = 0; i < 8; i++) whistle(o, sr, t + i * 0.036, 0.031, f * 1.14, f * 0.92, 0.5);
    else whistle(o, sr, t, len, f, f * rng.range(0.76, 1.34), 0.6);
    t += len + rng.range(0.03, 0.08);
  }
  return o;
};

/** Seven birds leaving a roof at once. */
export const wings: Recipe = (sr, rng) => {
  const o = silence(sr, 1.5);
  for (let b = 0; b < 7; b++) {
    const rate = rng.range(9, 13);
    const t0 = rng.range(0, 0.35);
    for (let k = 0; k < 11; k++) {
      const flap = svf(hiss(sr, 0.05, rng), sr, 'bp', rng.range(700, 1700), 1.2);
      shape(flap, sr, t => Math.sin(Math.min(1, t / 0.05) * Math.PI));
      mix(o, flap, sr, t0 + k / rate, 0.6 * Math.exp(-k * 0.16) * rng.range(0.5, 1));
    }
  }
  return o;
};

const DOG = {
  open: [650, 1250, 2500, 3500, 4700],
  wide: [950, 1500, 2700, 3700, 4800],
  shut: [520, 1000, 2400, 3400, 4600],
  amps: [0, -3, -8, -13, -18],
  widths: [140, 180, 260, 320, 380],
} as const;

/** One or two barks, takes from 3 on end in a howl. */
export const dog: Recipe = (sr, rng, v) => {
  const j = rng.range(0.92, 1.1);
  const bark = (): Wave =>
    voice(
      sr,
      {
        dur: 0.23,
        pitch: u => 410 * j * (1 + 0.42 * Math.sin(Math.min(1, u * 1.5) * Math.PI) - 0.25 * u),
        mouth: [
          [0, DOG.open],
          [0.3, DOG.wide],
          [1, DOG.shut],
        ],
        amps: DOG.amps,
        widths: DOG.widths,
        buzz: 5,
        breath: 0.34,
        drift: 0.05,
        uneven: 0.35,
        rattle: { rate: 58, depth: 0.35 },
        env: curve([
          [0, 0],
          [0.09, 1],
          [0.45, 0.6],
          [1, 0],
        ]),
        drive: 2.8,
      },
      rng,
    );
  if (v < 3) {
    const o = silence(sr, 0.62);
    mix(o, bark(), sr, 0);
    if (v !== 1) mix(o, bark(), sr, rng.range(0.29, 0.35), 0.85);
    return o;
  }
  return howl(sr, rng, 430 * j, 1.7, 0.3);
};

function howl(sr: number, rng: Rng, hz: number, dur: number, breath: number): Wave {
  const rise = rng.range(0.2, 0.3);
  return voice(
    sr,
    {
      dur,
      pitch: u => hz * (u < rise ? lerp(0.7, 1.12, u / rise) : lerp(1.12, 0.82, ((u - rise) / (1 - rise)) ** 1.6)),
      mouth: [
        [0, DOG.shut],
        [rise, DOG.wide],
        [1, DOG.shut],
      ],
      amps: [0, -6, -14, -20, -26],
      widths: DOG.widths,
      buzz: 3,
      breath,
      drift: 0.012,
      uneven: 0.1,
      env: curve([
        [0, 0],
        [0.12, 0.8],
        [rise + 0.1, 1],
        [0.8, 0.6],
        [1, 0],
      ]),
      drive: 1.5,
    },
    rng,
  );
}

/** Jackals on the ridge: one begins, two answer higher and break into yelps. */
export const jackals: Recipe = (sr, rng) => {
  const o = silence(sr, 4.2);
  mix(o, howl(sr, rng, rng.range(560, 620), 1.9, 0.2), sr, 0, 0.8);
  mix(o, howl(sr, rng, rng.range(700, 780), 1.5, 0.24), sr, rng.range(0.8, 1.1), 0.6);
  let t = rng.range(2, 2.3);
  while (t < 3.8) {
    mix(o, howl(sr, rng, rng.range(760, 1050), rng.range(0.16, 0.34), 0.3), sr, t, rng.range(0.35, 0.65));
    t += rng.range(0.15, 0.3);
  }
  return o;
};

/** Somebody's rooster survived. */
export const rooster: Recipe = (sr, rng) => {
  const o = silence(sr, 2);
  const j = rng.range(0.95, 1.06);
  const call = (dur: number, a: number, b: number, c: number, breath: number): Wave =>
    voice(
      sr,
      {
        dur,
        pitch: u => j * (u < 0.4 ? lerp(a, b, u / 0.4) : lerp(b, c, (u - 0.4) / 0.6)),
        mouth: [
          [0, [700, 1500, 2700, 3700, 4700]],
          [0.4, [1000, 1900, 2900, 3900, 4900]],
          [1, [650, 1300, 2500, 3500, 4500]],
        ],
        amps: [-3, 0, -5, -11, -18],
        widths: [160, 220, 300, 350, 400],
        buzz: 6,
        breath,
        drift: 0.02,
        uneven: 0.3,
        rattle: { rate: 64, depth: 0.3 },
        env: curve([
          [0, 0],
          [0.1, 1],
          [0.75, 0.85],
          [1, 0],
        ]),
        drive: 2.2,
      },
      rng,
    );
  mix(o, call(0.2, 480, 640, 600, 0.3), sr, 0, 0.7);
  mix(o, call(0.16, 640, 800, 760, 0.3), sr, 0.27, 0.8);
  mix(o, call(0.2, 700, 960, 900, 0.25), sr, 0.48, 0.95);
  mix(o, call(1, 820, 900, 420, 0.28), sr, 0.74, 0.9);
  return o;
};

/** Leaves and small feet: something ran off. */
export const rustle: Recipe = (sr, rng) => {
  const o = silence(sr, 0.7);
  for (let k = 0; k < 5; k++)
    mix(
      o,
      shape(band(sr, 0.14, 1300, 6500, rng), sr, t => Math.sin(Math.min(1, t / 0.14) * Math.PI)),
      sr,
      k * rng.range(0.09, 0.13),
      rng.range(0.4, 0.9) * (1 - k * 0.13),
    );
  return o;
};

/** A cat that has made up its mind: a soft rattle that goes out and in with the breath. */
export const purr: Recipe = (sr, rng) => {
  const len = 2.5;
  const o = silence(sr, len);
  const rate = rng.range(23, 27);
  const breath = curve([
    [0, 0],
    [0.14, 1],
    [0.8, 0.7],
    [0.92, 0.05],
    [1.06, 0.5],
    [1.5, 0.42],
    [1.62, 0.05],
    [1.78, 0.9],
    [2.2, 0.5],
    [len, 0],
  ]);
  for (let t = 0.03; t < len - 0.06;) {
    const inwards = t > 0.92 && t < 1.62;
    const a = breath(t) * rng.range(0.8, 1);
    modal(
      o,
      sr,
      t,
      [
        [92, 0.014, 1],
        [214, 0.01, 0.8],
        [430, 0.007, 0.6],
        [870, 0.004, 0.4],
        [1500, 0.003, 0.22],
      ],
      a,
    );
    grain(o, sr, t, 0.012, inwards ? 1500 : 1000, 0.8, 0.5 * a, rng);
    t += (inwards ? 0.92 : 1) / rate;
  }
  return svf(o, sr, 'lp', 1700);
};
