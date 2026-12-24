/** Electricity and signals: switches, coils, fuses, sparks, the radio and the ringing clock. */
import {
  curve,
  decay,
  drive,
  fade,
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
  TAU,
  white,
  type Recipe,
} from './dsp.ts';
import { click, LATCH, SNAP } from './make-clicks.ts';

/** Pocket torch or room light. */
export const switchClick: Recipe = (sr, rng, v) => {
  const o = silence(sr, 0.09);
  const f = v % 2 ? 0.86 : 1.08;
  // prettier-ignore
  click(o, sr, 0, [[2300 * f, 9, 9], [4900 * f, 12, 12], [820 * f, 5, 18]], 0.7, rng);
  // prettier-ignore
  click(o, sr, 0.022, [[3100 * f, 9, 7], [6100 * f, 12, 9]], 0.45, rng);
  return o;
};

/** Contactor of a projector: iron falls on iron, the lamp takes a breath, the case ticks. */
export const lampOn: Recipe = (sr, rng) => {
  const o = silence(sr, 0.75);
  const f = rng.range(0.94, 1.06);
  sweep(o, sr, 0, 0.09, 178 * f, 58, 0.05, 0.8);
  modal(o, sr, 0, [
    [318 * f, 0.16, 0.45],
    [742 * f, 0.13, 0.6],
    [1630 * f, 0.08, 0.42],
    [2920 * f, 0.05, 0.24],
  ]);
  click(o, sr, 0, LATCH, 1.2, rng);
  click(o, sr, 0.006, SNAP, 0.8, rng);
  const swell = curve([
    [0, 0],
    [0.05, 1],
    [0.7, 0],
  ]);
  for (let i = 0; i < o.length; i++) {
    const t = i / sr;
    o[i] +=
      0.1 * swell(t) * (Math.sin(TAU * 100 * t) + 0.7 * Math.sin(TAU * 300 * t) + 0.45 * Math.sin(TAU * 700 * t));
  }
  modal(o, sr, 0.34, [[2450 * f, 0.03, 0.05]]);
  modal(o, sr, 0.55, [[2390 * f, 0.03, 0.035]]);
  return drive(o, 1.4);
};

export const lampOff: Recipe = (sr, rng) => {
  const o = silence(sr, 0.5);
  sweep(o, sr, 0, 0.08, 150, 60, 0.04, 0.6);
  click(o, sr, 0, LATCH, 1.1, rng);
  modal(o, sr, 0, [
    [286, 0.13, 0.35],
    [655, 0.11, 0.5],
    [1480, 0.06, 0.26],
  ]);
  // The hot glass goes on ticking.
  let t = 0.14;
  for (let k = 0; k < 4; k++) {
    modal(o, sr, t, [[rng.range(2300, 3300), 0.02, 0.1 * 0.8 ** k]]);
    t += rng.range(0.06, 0.1);
  }
  return o;
};

/** Transformer: even partials of the mains, breathing a little. */
export const lampHum: Recipe = (sr, rng) => {
  const o = silence(sr, 2);
  const sway = slowWave(rng, 2, [1, 3]);
  for (let i = 0; i < o.length; i++) {
    const t = i / sr;
    const s = 0.8 + 0.4 * sway(t);
    o[i] =
      Math.sin(TAU * 100 * t) * 0.8 +
      Math.sin(TAU * 200 * t + 1) * 0.42 * s +
      Math.sin(TAU * 300 * t + 2) * 0.36 +
      Math.sin(TAU * 500 * t + 0.4) * 0.2 * s +
      Math.sin(TAU * 700 * t) * 0.13 * s +
      Math.sin(TAU * 1100 * t) * 0.06;
  }
  mix(o, svf(white(o.length, rng), sr, 'bp', 2600, 1.2, true), sr, 0, 0.05);
  return o;
};

/** The fuse goes: a flash, then every coil in the house runs down. */
export const fuseBlow: Recipe = (sr, rng) => {
  const o = silence(sr, 1.4);
  mix(o, decay(svf(hiss(sr, 0.2, rng), sr, 'hp', 700), sr, 0.022, 0.0004), sr, 0, 1.6);
  sweep(o, sr, 0, 0.12, 260, 54, 0.06, 1.1);
  for (let i = 0; i < 26; i++)
    grain(o, sr, 0.02 + rng.float() ** 2 * 0.5, 0.005, rng.range(2200, 6800), 1.4, rng.range(0.3, 0.9), rng);
  let ph = 0;
  for (let i = 0; i < o.length; i++) {
    const t = i / sr;
    ph += (TAU * (24 + 76 * Math.exp(-t * 2.4))) / sr;
    o[i] +=
      0.32 *
      Math.exp(-t * 2.2) *
      (Math.sin(ph) + 0.6 * Math.sin(3 * ph) + 0.4 * Math.sin(5 * ph) + 0.2 * Math.sin(9 * ph));
  }
  return drive(o, 1.7);
};

/** Too many lamps on one machine: the hum sags and flutters. */
export const powerWeak: Recipe = (sr, rng) => {
  const o = silence(sr, 0.9);
  let ph = 0;
  const flutter = rng.range(17, 21);
  for (let i = 0; i < o.length; i++) {
    const t = i / sr;
    ph += (TAU * (100 - 34 * Math.min(1, t * 1.6))) / sr;
    const a = Math.exp(-t * 1.6) * (0.55 + 0.45 * Math.sign(Math.sin(TAU * flutter * t)));
    o[i] =
      a * (0.6 * Math.sin(ph) + 0.6 * Math.sin(3 * ph) + 0.75 * Math.sin(7 * ph) + 0.5 * Math.sin(11 * ph)) * 0.4;
  }
  for (let k = 0; k < 6; k++)
    grain(o, sr, k * 0.11 + rng.range(0, 0.04), 0.005, rng.range(1800, 4200), 1.4, 0.8, rng);
  return fade(drive(svf(o, sr, 'lp', 3600), 1.5), sr, 0.004, 0.1);
};

/** Fence under current: a hard buzz with sparks jumping now and then. */
export const fenceHum: Recipe = (sr, rng) => {
  const o = silence(sr, 2);
  for (let i = 0; i < o.length; i++) {
    const t = i / sr;
    const s = ((t * 100) % 1) * 2 - 1 + ((t * 100.5) % 1) * 2 - 1;
    o[i] = Math.max(-0.5, Math.min(0.5, s)) * 0.35;
  }
  const y = svf(o, sr, 'hp', 240, 0.7, true);
  for (let i = 0; i < 22; i++) {
    const t = rng.float() * 2;
    for (let k = 0; k < 4; k++)
      grain(y, sr, (t + k * 0.01) % 2, 0.004, rng.range(2200, 6200), 1, rng.range(0.3, 1.1), rng, true);
  }
  return y;
};

/** Somebody touches the fence. */
export const zap: Recipe = (sr, rng) => {
  const o = silence(sr, 0.5);
  for (let k = 0; k < 24; k++) {
    const t = k * 0.01 * rng.range(0.9, 1.1);
    grain(o, sr, t, 0.007, rng.range(1600, 6400), 0.9, 1.1 * Math.exp(-t * 5) * rng.range(0.4, 1), rng);
  }
  for (let i = 0; i < o.length; i++) {
    const t = i / sr;
    o[i] += Math.tanh(4 * Math.sin(TAU * 100 * t)) * Math.sin(TAU * 1300 * t) * 0.24 * Math.exp(-t * 9);
  }
  mix(o, decay(svf(hiss(sr, 0.05, rng), sr, 'hp', 1800), sr, 0.01), sr, 0, 1.2);
  return drive(o, 1.6);
};

/** Wind-up clock with two bells, fourteen strokes a second. */
export const clockRing: Recipe = (sr, rng) => {
  const o = silence(sr, 1);
  for (let i = 0; i < 14; i++) {
    const b = i % 2 ? 1490 : 1580;
    const a = rng.range(0.75, 1);
    modal(
      o,
      sr,
      i / 14,
      // prettier-ignore
      [[b * 0.501, 0.35, 0.12], [b, 0.5, 0.5], [b * 2.002, 0.35, 0.34], [b * 2.571, 0.3, 0.22], [b * 3.05, 0.25, 0.2], [b * 4.4, 0.12, 0.12]],
      a * 0.5,
      true,
    );
    grain(o, sr, i / 14, 0.004, 4200, 1, 0.5 * a, rng, true);
  }
  return o;
};

export const radioStatic: Recipe = (sr, rng) => {
  const len = 3;
  const n = Math.round(sr * len);
  const o = svf(svf(white(n, rng), sr, 'hp', 420, 0.7, true), sr, 'lp', 3100, 0.7, true);
  const sway = slowWave(rng, len, [2, 3, 7, 11]);
  shape(o, sr, t => 0.35 + 0.65 * sway(t));
  for (let i = 0; i < 26; i++)
    grain(o, sr, rng.float() * len, 0.004, rng.range(900, 2800), 1, rng.range(0.4, 1.4), rng, true);
  for (let i = 0; i < n; i++) o[i] += 0.05 * Math.sin((TAU * 1000 * i) / sr) * sway(i / sr);
  return drive(normalize(o, -2), 1.6);
};

/** Turning the dial: whistles slide past until something answers. */
export const radioTune: Recipe = (sr, rng) => {
  const len = 1.1;
  const o = silence(sr, len);
  click(o, sr, 0, SNAP, 0.6, rng);
  const noise = svf(svf(hiss(sr, len, rng), sr, 'hp', 500), sr, 'lp', 3000);
  const wander = slowWave(rng, len, [2, 5, 9]);
  mix(
    o,
    shape(noise, sr, t => 0.25 + 0.75 * wander(t)),
    sr,
    0,
    0.7,
  );
  let ph = 0;
  for (let i = 0; i < o.length; i++) {
    const t = i / sr;
    const hz = Math.abs(2400 - 5200 * t) + 90;
    ph += (TAU * hz) / sr;
    const near = Math.exp(-(((t - 0.46) / 0.24) ** 2));
    o[i] += Math.sin(ph) * 0.42 * near;
  }
  return fade(drive(o, 1.5), sr, 0.002, 0.12);
};

/** Hiss of a burning fuse or a signal torch. */
export const flareLoop: Recipe = (sr, rng) => {
  const len = 2;
  const o = svf(white(Math.round(sr * len), rng), sr, 'hp', 1500, 0.6, true);
  const sway = slowWave(rng, len, [3, 7, 13, 19]);
  shape(o, sr, t => 0.45 + 0.55 * sway(t));
  mix(o, svf(white(o.length, rng), sr, 'bp', 480, 0.8, true), sr, 0, 0.35);
  for (let i = 0; i < 60; i++)
    grain(o, sr, rng.float() * len, 0.004, rng.range(2500, 6500), 1, rng.range(0.4, 1.2), rng, true);
  return o;
};

/** Striking a flare: scratch, then the flame jumps. */
export const flareStart: Recipe = (sr, rng) => {
  const o = silence(sr, 0.8);
  for (let k = 0; k < 14; k++) grain(o, sr, k * 0.008, 0.007, rng.range(2400, 5200), 1.4, 0.7, rng);
  const jet = svf(
    hiss(sr, 0.7, rng),
    sr,
    'bp',
    curve([
      [0, 700],
      [0.12, 3600],
      [0.7, 2600],
    ]),
    0.7,
  );
  mix(
    o,
    shape(
      jet,
      sr,
      curve([
        [0, 0],
        [0.05, 1],
        [0.2, 0.6],
        [0.7, 0],
      ]),
    ),
    sr,
    0.1,
    1.1,
  );
  return o;
};

/** A match for the candle: scratch, flare, and a small steady flame. */
export const match: Recipe = (sr, rng) => {
  const o = silence(sr, 0.7);
  for (let k = 0; k < 9; k++) grain(o, sr, k * 0.007, 0.006, rng.range(3000, 6200), 1.4, 0.6, rng);
  const flare = svf(hiss(sr, 0.6, rng), sr, 'bp', t => 1500 + 2600 * Math.exp(-t * 7), 0.8);
  mix(
    o,
    shape(flare, sr, t => Math.min(1, t / 0.03) * Math.exp(-t / 0.14)),
    sr,
    0.07,
    1,
  );
  return o;
};

/** A thumb on the lever, twice: the ratchet spins a small bell under its cap. */
export const bikeBell: Recipe = (sr, rng) => {
  const o = silence(sr, 1.1);
  for (const from of [0, 0.23]) {
    for (let k = 0; k < 6; k++) {
      const t = from + k * 0.026 + rng.range(0, 0.003);
      const a = (1 - k * 0.09) * rng.range(0.85, 1);
      // prettier-ignore
      modal(o, sr, t, [[2310, 0.5, 0.42], [2324, 0.46, 0.3], [4730, 0.3, 0.3], [6120, 0.2, 0.2], [7650, 0.12, 0.12]], a);
      grain(o, sr, t, 0.003, 5200, 1.2, 0.35 * a, rng);
    }
  }
  return o;
};
