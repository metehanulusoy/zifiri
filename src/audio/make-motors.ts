/** Motors, seamless: every loop holds a whole number of strokes, so its end meets its beginning. */
import type { Rng } from '../core/rng.ts';
import {
  band,
  curve,
  decay,
  drive,
  fade,
  grain,
  hiss,
  hump,
  mix,
  modal,
  normalize,
  removeDc,
  shape,
  silence,
  slowWave,
  stickSlip,
  svf,
  sweep,
  TAU,
  white,
  type Modes,
  type Recipe,
  type Wave,
} from './dsp.ts';
import { glassBreak, hitMetal } from './make-hits.ts';

interface EngineDef {
  /** Loop length in seconds, firings per second, sharpness of the exhaust pulse. */
  len: number;
  fire: number;
  sharp: number;
  /** Exhaust pipe: delays in seconds with their share. */
  pipes: readonly (readonly [number, number])[];
  bands: Modes;
  noise: number;
  noiseHz: number;
  cylinders?: number;
  /** Valves ticking, the part small speakers can play. */
  valves?: number;
}

function engine(sr: number, p: EngineDef, rng: Rng): Wave {
  const n = Math.round(sr * p.len);
  const cycles = Math.round(p.fire * p.len);
  const x: Wave = new Float32Array(n);
  const sway = slowWave(rng, p.len, [1, 2, 3]);
  const strong = Array.from({ length: p.cylinders ?? 1 }, () => rng.range(0.72, 1));
  for (let i = 0; i < n; i++) {
    const ph = (cycles * i) / n;
    const c = Math.cos(Math.PI * (ph % 1)) * (p.sharp + 3 * sway(i / sr));
    x[i] = strong[Math.floor(ph) % strong.length] / (1 + c * c);
  }
  removeDc(x);
  const pipe = silence(sr, p.len);
  for (const [d, g] of p.pipes) mix(pipe, x, sr, d, g, true);
  const o = silence(sr, p.len);
  for (const [f, q, g] of p.bands) mix(o, svf(pipe, sr, 'bp', f, q, true), sr, 0, g);
  const air = svf(white(n, rng), sr, 'bp', p.noiseHz, 0.7, true);
  for (let i = 0; i < n; i++) o[i] += air[i] * p.noise * (0.3 + 1.4 * Math.max(0, x[i]));
  if (p.valves) {
    const ticks = cycles * 2;
    for (let c = 0; c < ticks; c++) {
      const t = (((c + rng.range(-0.06, 0.06) + ticks) / ticks) % 1) * p.len;
      grain(o, sr, t, 0.007, rng.range(1500, 2700), 2.5, p.valves * rng.range(0.4, 1), rng, true);
    }
  }
  return o;
}

const HOME: EngineDef = {
  len: 2,
  fire: 25,
  sharp: 6,
  // prettier-ignore
  pipes: [[0, 1], [0.005, 0.6], [0.0112, 0.45]],
  // prettier-ignore
  bands: [[92, 1.4, 0.8], [210, 2, 1], [470, 3, 1.5], [1020, 3.5, 1.6], [1850, 3, 0.9]],
  noise: 0.5,
  noiseHz: 1900,
  valves: 0.55,
};

function hum(o: Wave, sr: number, parts: Modes): Wave {
  for (const [f, , a] of parts) for (let i = 0; i < o.length; i++) o[i] += a * Math.sin((TAU * f * i) / sr + f);
  return o;
}

/** One cylinder at 3000 rpm, with the hum of the coil on top. */
export const generatorRun: Recipe = (sr, rng) => {
  const o = normalize(engine(sr, HOME, rng), -3);
  // prettier-ignore
  return drive(hum(o, sr, [[100, 0, 0.1], [200, 0, 0.06], [300, 0, 0.05], [600, 0, 0.025]]), 1.4);
};

/** The same machine working hard: lower, rougher, louder in the pipe. Cross-faded by load. */
export const generatorLoad: Recipe = (sr, rng) => {
  const o = engine(
    sr,
    {
      ...HOME,
      fire: 23,
      sharp: 4.5,
      noise: 0.8,
      noiseHz: 1400,
      // prettier-ignore
      bands: [[86, 1.4, 1], [180, 2, 1.4], [390, 2.6, 1.7], [820, 3, 1.7], [1600, 2.6, 0.8]],
      valves: 0.4,
    },
    rng,
  );
  // prettier-ignore
  return drive(hum(normalize(o, -3), sr, [[100, 0, 0.14], [200, 0, 0.1], [300, 0, 0.09], [500, 0, 0.05]]), 2);
};

/** Two pulls on the cord, the second one catches. */
export const generatorStart: Recipe = (sr, rng) => {
  const o = silence(sr, 1.9);
  for (const t0 of [0, 0.62]) {
    for (let k = 0; k < 16; k++) grain(o, sr, t0 + k * 0.016, 0.006, 2100 + k * 70, 2.2, 0.5, rng);
    mix(o, shape(band(sr, 0.3, 400, 2200, rng), sr, hump(0.3)), sr, t0, 0.5);
    sweep(o, sr, t0 + 0.1, 0.1, 120, 70, 0.05, 0.6);
  }
  let t = 0.95;
  let gap = 0.12;
  while (t < 1.85) {
    sweep(o, sr, t, 0.05, 170, 72, 0.022, 0.9);
    grain(o, sr, t, 0.024, 900, 1, 1.3, rng);
    grain(o, sr, t + 0.01, 0.007, 2100, 2.4, 0.6, rng);
    t += gap;
    gap = Math.max(0.04, gap * 0.82);
  }
  return fade(drive(o, 1.6), sr, 0.002, 0.08);
};

/** Fuel or patience ran out: strokes further and further apart. */
export const generatorStop: Recipe = (sr, rng) => {
  const o = silence(sr, 1.5);
  let t = 0;
  let gap = 0.042;
  while (t < 1.3) {
    const a = Math.exp(-t * 1.5);
    sweep(o, sr, t, 0.05, 160 - t * 50, 66, 0.022, 0.85 * a);
    grain(o, sr, t, 0.022, 920 - t * 260, 1, 1.35 * a, rng);
    t += gap;
    gap *= 1.17;
  }
  modal(o, sr, 1.3, [
    [180, 0.14, 0.4],
    [410, 0.1, 0.24],
  ]);
  return drive(o, 1.5);
};

const TRUCK_PIPES = [
  [0, 1],
  [0.0083, 0.7],
  [0.0157, 0.5],
  [0.0231, 0.3],
] as const;

/** Four tired cylinders standing still. */
export const truckIdle: Recipe = (sr, rng) =>
  drive(
    normalize(
      engine(
        sr,
        {
          len: 2,
          fire: 26,
          sharp: 4,
          pipes: TRUCK_PIPES,
          // prettier-ignore
          bands: [[64, 1, 0.8], [128, 1.5, 0.9], [310, 2, 1.5], [780, 2.4, 2], [1450, 2.5, 1.3]],
          noise: 0.4,
          noiseHz: 1300,
          cylinders: 4,
          valves: 0.7,
        },
        rng,
      ),
      -2,
    ),
    1.6,
  );

/** The same engine at 2100 rpm. Faded over the first one and pitched by the speed. */
export const truckHigh: Recipe = (sr, rng) =>
  drive(
    normalize(
      engine(
        sr,
        {
          len: 2,
          fire: 70,
          sharp: 5,
          pipes: TRUCK_PIPES.slice(0, 3),
          // prettier-ignore
          bands: [[140, 1, 0.7], [290, 1.6, 1.1], [610, 2, 1.6], [1350, 2.4, 1.6]],
          noise: 0.45,
          noiseHz: 1900,
          cylinders: 4,
          valves: 0.4,
        },
        rng,
      ),
      -2,
    ),
    2,
  );

function crank(o: Wave, sr: number, from: number, turns: number, gap: number, tired: number, rng: Rng): number {
  let t = from;
  for (let i = 0; i < turns; i++) {
    const slow = 1 + tired * i;
    const len = 0.15 * slow;
    const whine = svf(
      hiss(sr, len, rng),
      sr,
      'bp',
      curve([
        [0, 480 / slow],
        [len / 2, 980 / slow],
        [len, 620 / slow],
      ]),
      3,
    );
    mix(o, shape(whine, sr, hump(len)), sr, t, 2);
    sweep(o, sr, t, 0.14, 118 / slow, 92 / slow, 0.08, 0.3);
    t += gap * slow;
  }
  return t;
}

export const truckStart: Recipe = (sr, rng) => {
  const o = silence(sr, 1.5);
  crank(o, sr, 0.02, 6, 0.165, 0, rng);
  let t = 1;
  while (t < 1.42) {
    sweep(o, sr, t, 0.05, 150, 60, 0.02, 0.8);
    grain(o, sr, t, 0.03, 820, 1, 1.5, rng);
    t += rng.range(0.03, 0.06);
  }
  return fade(o, sr, 0.005, 0.06);
};

/** The starter gives up. */
export const truckDead: Recipe = (sr, rng) => {
  const o = silence(sr, 1.9);
  const end = crank(o, sr, 0.02, 6, 0.17, 0.13, rng);
  grain(o, sr, end, 0.05, 700, 1.4, 0.9, rng);
  modal(o, sr, end + 0.08, [[1250, 0.04, 0.3]]);
  return fade(o, sr, 0.005, 0.06);
};

export const truckStop: Recipe = (sr, rng) => {
  const o = silence(sr, 1);
  let t = 0;
  let gap = 0.045;
  while (t < 0.62) {
    const a = Math.exp(-t * 2.2);
    sweep(o, sr, t, 0.05, 140, 56, 0.024, 0.9 * a);
    grain(o, sr, t, 0.026, 760, 1, 1.2 * a, rng);
    t += gap;
    gap *= 1.2;
  }
  mix(o, shape(svf(hiss(sr, 0.25, rng), sr, 'hp', 2600), sr, hump(0.25, 0.6)), sr, 0.66, 0.14);
  return o;
};

export const crash: Recipe = (sr, rng, v) => {
  const o = silence(sr, 1.5);
  sweep(o, sr, 0, 0.2, 140, 40, 0.11, 1.4);
  mix(o, decay(band(sr, 0.7, 300, 4200, rng), sr, 0.11), sr, 0, 1.6);
  mix(o, hitMetal(sr, rng, v), sr, 0, 0.8);
  mix(o, hitMetal(sr, rng, v), sr, 0.05, 0.6);
  mix(o, glassBreak(sr, rng, v), sr, 0.07, 0.6);
  mix(o, hitMetal(sr, rng, v), sr, rng.range(0.4, 0.55), 0.28);
  const scrape = stickSlip(
    sr,
    0.45,
    () => 0.0036,
    t => Math.exp(-t * 5),
    rng,
    0.4,
  );
  mix(o, svf(scrape, sr, 'bp', 1900, 2.2), sr, 0.1, 3);
  return drive(o, 2);
};

/** Two horns a fourth apart, a little rusty. Whole cycles, so it holds as long as the thumb does. */
export const horn: Recipe = sr => {
  const o = silence(sr, 1);
  for (const [f, g] of [
    [392, 1],
    [494, 0.9],
  ])
    for (let h = 1; h * f < sr * 0.45 && h <= 14; h++) {
      const form = Math.exp(-(((Math.log2(h * f) - 11.3) / 1.25) ** 2));
      const a = (g / h) * (0.35 + 2.4 * form);
      for (let i = 0; i < o.length; i++) o[i] += a * Math.sin((TAU * f * h * i) / sr + h * 0.7);
    }
  return drive(normalize(o, -2), 1.8);
};

/** Tyres: a howl that slides down while the rubber lets go. */
export const skid: Recipe = (sr, rng) => {
  const len = rng.range(0.6, 0.85);
  const o = silence(sr, len);
  const f = rng.range(780, 960);
  let a = 0;
  let b = 0;
  const wobble = slowWave(rng, len, [3, 7, 11]);
  for (let i = 0; i < o.length; i++) {
    const u = i / o.length;
    const hz = f * (1.06 - 0.22 * u) * (1 + 0.05 * (wobble(i / sr) - 0.5));
    a += (TAU * hz) / sr;
    b += (TAU * hz * 1.274) / sr;
    o[i] = (Math.sin(a) + 0.7 * Math.sin(b) + 0.3 * Math.sin(2 * a)) * 0.34;
  }
  const grit = svf(hiss(sr, len, rng), sr, 'bp', t => f * (2.2 - t), 1.4);
  mix(o, grit, sr, 0, 0.8);
  return shape(
    drive(o, 1.7),
    sr,
    curve([
      [0, 0],
      [0.04, 1],
      [len * 0.6, 0.75],
      [len, 0],
    ]),
  );
};

/** Freewheel and chain. Played faster when the bicycle is. */
export const bikeLoop: Recipe = (sr, rng) => {
  const o = silence(sr, 1);
  for (let k = 0; k < 14; k++) {
    // prettier-ignore
    modal(o, sr, k / 14, [[3300, 0.012, 0.36], [5100, 0.008, 0.2]], rng.range(0.7, 1), true);
    grain(o, sr, k / 14, 0.003, 4200, 1.5, 0.35, rng, true);
  }
  for (let k = 0; k < 2; k++) grain(o, sr, k / 2 + 0.03, 0.035, 900, 2, 0.4, rng, true);
  mix(o, svf(white(o.length, rng), sr, 'bp', 1500, 0.7, true), sr, 0, 0.09);
  return o;
};

/** Two blades, eleven beats a second, a turbine behind them. */
export const helicopter: Recipe = (sr, rng) => {
  const len = 2;
  const o = silence(sr, len);
  const n = o.length;
  const beats = 22;
  const sway = slowWave(rng, len, [1, 2]);
  const wash = svf(white(n, rng), sr, 'lp', 1150, 0.7, true);
  const air = svf(white(n, rng), sr, 'bp', 2300, 0.8, true);
  for (let i = 0; i < n; i++) {
    const p = ((beats * i) / n) % 1;
    const e = Math.exp(-p * 7) * (1 - Math.exp(-p * 60));
    o[i] = wash[i] * (0.25 + 2.6 * e) + air[i] * (0.08 + 0.6 * e) * (0.7 + 0.5 * sway(i / sr));
  }
  for (let k = 0; k < beats; k++) sweep(o, sr, (k * len) / beats, 0.055, 190, 48, 0.02, k % 2 ? 0.76 : 0.9, true);
  // prettier-ignore
  hum(o, sr, [[62, 0, 0.03], [124, 0, 0.035], [1180, 0, 0.016], [2360, 0, 0.01]]);
  return drive(normalize(o, -2), 1.5);
};
