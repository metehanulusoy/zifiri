/** Blows: air, flesh, wood, metal, stone and glass. */
import {
  band,
  curve,
  decay,
  drive,
  grain,
  hiss,
  hump,
  mix,
  modal,
  resonate,
  shape,
  silence,
  stickSlip,
  svf,
  sweep,
  type Recipe,
  type Wave,
} from './dsp.ts';
import type { Rng } from '../core/rng.ts';

/** Air torn by something long. */
const whoosh =
  (len: number, lo: number, hi: number, peak: number, q: number): Recipe =>
  (sr, rng) => {
    const f = rng.range(0.9, 1.12);
    const path = curve([
      [0, lo * f],
      [peak, hi * f],
      [len, lo * 1.4 * f],
    ]);
    const y = svf(hiss(sr, len, rng), sr, 'bp', path, q);
    mix(
      y,
      svf(hiss(sr, len, rng), sr, 'bp', t => path(t) * 2.3, 2),
      sr,
      0,
      0.35,
    );
    return shape(
      y,
      sr,
      curve([
        [0, 0],
        [peak, 1],
        [peak * 1.45, 0.7],
        [len, 0],
      ]),
    );
  };

export const swingHeavy = whoosh(0.26, 280, 1150, 0.115, 1.6);
export const swing = whoosh(0.22, 350, 1500, 0.09, 1.7);
export const swingBlade = whoosh(0.18, 700, 2700, 0.07, 2.4);
export const throwing = whoosh(0.34, 300, 1250, 0.1, 1.4);

/** Iron on something soft with a bone in it. */
export const hitFlesh: Recipe = (sr, rng) => {
  const o = silence(sr, 0.24);
  const f = rng.range(0.9, 1.1);
  sweep(o, sr, 0, 0.12, 210 * f, 62, 0.045, 1);
  const slap = svf(
    hiss(sr, 0.24, rng),
    sr,
    'lp',
    curve([
      [0, 2600 * f],
      [0.05, 700],
      [0.2, 300],
    ]),
    0.7,
  );
  mix(o, decay(slap, sr, 0.03), sr, 0, 1.5);
  for (let i = 0; i < 9; i++)
    grain(o, sr, rng.range(0.002, 0.05), rng.range(0.005, 0.012), rng.range(900, 2400), 2, 1.25, rng);
  modal(o, sr, 0, [
    [1180 * f, 0.05, 0.05],
    [2890 * f, 0.04, 0.035],
  ]);
  return drive(o, 1.8);
};

/** An edge: shorter, brighter, with a wet end. */
export const hitBlade: Recipe = (sr, rng) => {
  const o = silence(sr, 0.24);
  const f = rng.range(0.92, 1.1);
  sweep(o, sr, 0.004, 0.09, 185 * f, 70, 0.032, 0.8);
  const cut = svf(
    hiss(sr, 0.12, rng),
    sr,
    'bp',
    curve([
      [0, 5200 * f],
      [0.05, 1500],
      [0.12, 700],
    ]),
    1.1,
  );
  mix(o, decay(cut, sr, 0.03), sr, 0, 1.9);
  for (let i = 0; i < 7; i++) {
    const hz = rng.range(380, 900);
    sweep(o, sr, rng.range(0.03, 0.16), 0.025, hz, hz * 1.5, 0.009, 0.16);
  }
  modal(o, sr, 0, [
    [3140 * f, 0.12, 0.07],
    [5290 * f, 0.09, 0.04],
  ]);
  return drive(o, 1.7);
};

/** A bullet arriving: a dry smack. */
export const hitBullet: Recipe = (sr, rng) => {
  const o = silence(sr, 0.14);
  const f = rng.range(0.88, 1.14);
  sweep(o, sr, 0, 0.05, 260 * f, 82, 0.022, 0.9);
  mix(o, decay(band(sr, 0.12, 500, 3400 * f, rng), sr, 0.016), sr, 0, 1.6);
  for (let i = 0; i < 4; i++) grain(o, sr, rng.range(0.004, 0.05), 0.007, rng.range(800, 2200), 2, 0.7, rng);
  return drive(o, 1.7);
};

/** Arrow or nail going in and staying there. */
export const hitArrow: Recipe = (sr, rng) => {
  const o = silence(sr, 0.26);
  const f = rng.range(0.94, 1.08);
  grain(o, sr, 0, 0.012, 1500 * f, 0.8, 1.2, rng);
  sweep(o, sr, 0, 0.05, 240 * f, 110, 0.025, 0.8);
  // The shaft goes on trembling.
  for (let i = 0; i < 8; i++) modal(o, sr, 0.012 + i * 0.017, [[430 * f, 0.03, 0.3 * 0.72 ** i]]);
  return o;
};

/** Welded plates: the ring is there, but a body behind it swallows it. */
export const hitArmor: Recipe = (sr, rng) => {
  const o = silence(sr, 0.42);
  const f = rng.range(0.92, 1.1);
  modal(o, sr, 0, [
    [412 * f, 0.2, 0.5],
    [689 * f, 0.24, 0.5],
    [1123 * f, 0.2, 0.42],
    [1739 * f, 0.16, 0.34],
    [2618 * f, 0.11, 0.26],
    [3920 * f, 0.07, 0.16],
  ]);
  modal(o, sr, 0, [
    [697 * f, 0.18, 0.2],
    [1141 * f, 0.15, 0.2],
  ]);
  sweep(o, sr, 0, 0.08, 180, 74, 0.04, 0.7);
  grain(o, sr, 0, 0.007, 3700 * f, 0.8, 1, rng);
  for (let i = 0; i < 3; i++) modal(o, sr, rng.range(0.05, 0.16), [[rng.range(1500, 3200), 0.06, 0.09]]);
  return drive(o, 1.5);
};

export const hitWood: Recipe = (sr, rng) => {
  const o = silence(sr, 0.3);
  const f = rng.range(0.9, 1.12);
  modal(
    o,
    sr,
    0,
    [
      [168 * f, 0.13, 0.9],
      [297 * f, 0.1, 0.6],
      [506 * f, 0.07, 0.42],
      [811 * f, 0.045, 0.24],
      [1390 * f, 0.025, 0.14],
    ],
    0.7,
  );
  grain(o, sr, 0, 0.018, 1900 * f, 0.7, 0.8, rng);
  for (let i = 0; i < 4; i++) grain(o, sr, rng.range(0.01, 0.07), 0.005, rng.range(1500, 3800), 2, 0.22, rng);
  return drive(o, 1.4);
};

/** Free bar: partials at 1, 2.756, 5.404 and 8.933, each with a twin a hair off. */
export const hitMetal: Recipe = (sr, rng) => {
  const o = silence(sr, 0.75);
  const f = 372 * rng.range(0.92, 1.1);
  modal(
    o,
    sr,
    0,
    [
      [1, 0.55, 0.6],
      [2.756, 0.42, 0.55],
      [5.404, 0.26, 0.35],
      [8.933, 0.15, 0.2],
    ].flatMap(([k, t, a]) => [[f * k, t, a] as const, [f * k * rng.range(1.006, 1.02), t * 0.8, a * 0.5] as const]),
    0.5,
  );
  grain(o, sr, 0, 0.008, 3600, 0.7, 0.9, rng);
  return drive(o, 1.3);
};

/** Stone and plaster: a click and some dust trickling down. */
export const hitStone: Recipe = (sr, rng) => {
  const o = silence(sr, 0.34);
  const f = rng.range(0.9, 1.12);
  grain(o, sr, 0, 0.014, 2300 * f, 0.7, 1.3, rng);
  mix(o, decay(band(sr, 0.1, 900, 5200, rng), sr, 0.015), sr, 0, 0.9);
  sweep(o, sr, 0, 0.05, 210 * f, 105, 0.024, 0.6);
  let t = 0.03;
  while (t < 0.3) {
    grain(o, sr, t, 0.004, rng.range(1700, 5200), 2, 0.3 * Math.exp(-t * 9), rng);
    t += rng.range(0.004, 0.022) * (1 + t * 5);
  }
  return o;
};

/** The bullet flies on, tumbling. */
export const ricochet: Recipe = (sr, rng) => {
  const len = rng.range(0.34, 0.5);
  const o = silence(sr, len);
  const f = rng.range(0.85, 1.2);
  const from = 3300 * f;
  const to = rng.range(900, 1500) * f;
  let ph = 0;
  for (let i = 0; i < o.length; i++) {
    const u = i / o.length;
    const hz = from * (to / from) ** (u ** 0.7) * (1 + 0.035 * Math.sin(u * len * 210));
    ph += (Math.PI * 2 * hz) / sr;
    o[i] = (Math.sin(ph) + 0.35 * Math.sin(ph * 2.01)) * Math.min(1, u * 40) * (1 - u) ** 2.2 * 0.7;
  }
  const air = svf(hiss(sr, len, rng), sr, 'bp', t => from * (to / from) ** ((t / len) ** 0.7), 5);
  mix(
    o,
    shape(air, sr, t => (1 - t / len) ** 2),
    sr,
    0,
    1.1,
  );
  grain(o, sr, 0, 0.006, 3800, 0.8, 0.9, rng);
  return o;
};

/** A window hit but still in its frame. */
export const glassCrack: Recipe = (sr, rng) => {
  const o = silence(sr, 0.34);
  modal(o, sr, 0, [
    [338, 0.08, 0.6],
    [702, 0.07, 0.4],
    [1290, 0.05, 0.3],
  ]);
  let t = 0.002;
  while (t < 0.2) {
    const hz = rng.range(2600, 6800);
    modal(o, sr, t, [[hz, rng.range(0.02, 0.05), 0.24 * Math.exp(-t * 9)]]);
    grain(o, sr, t, 0.003, hz * 0.8, 1.4, 0.5 * Math.exp(-t * 10), rng);
    t += rng.range(0.004, 0.024);
  }
  return o;
};

/** The pane bursts, then the pieces come down, fewer and fewer. */
export const glassBreak: Recipe = (sr, rng) => {
  const o = silence(sr, 1.15);
  mix(o, decay(svf(hiss(sr, 0.09, rng), sr, 'hp', 1900), sr, 0.018), sr, 0, 1.1);
  modal(o, sr, 0, [
    [310, 0.09, 0.7],
    [640, 0.08, 0.5],
    [1180, 0.06, 0.4],
  ]);
  let t = 0.004;
  while (t < 0.95) {
    const hz = 1700 + 4300 * rng.float() ** 1.5;
    const a = 0.3 * Math.exp(-t * 3.1) * rng.range(0.4, 1);
    modal(o, sr, t, [
      [hz, rng.range(0.04, 0.16), a],
      [hz * rng.range(1.37, 1.62), rng.range(0.03, 0.09), a * 0.6],
    ]);
    if (rng.chance(0.4)) grain(o, sr, t, 0.003, hz * 0.8, 1.5, a * 1.3, rng);
    t += rng.range(0.003, 0.016) * (1 + t * 6);
  }
  return o;
};

/** Cracks packed at the start, thinning out: splinters. */
function splinters(o: Wave, sr: number, from: number, to: number, amp: number, rng: Rng): void {
  let t = from;
  while (t < to) {
    const u = t - from;
    grain(o, sr, t, rng.range(0.003, 0.012), rng.range(700, 3600), 2.4, amp * Math.exp(-u * 4), rng);
    t += rng.range(0.004, 0.02) * (1 + u * 7);
  }
}

export const breakWood: Recipe = (sr, rng, v) => {
  const o = silence(sr, 0.8);
  mix(o, hitWood(sr, rng, v), sr, 0, 1.1);
  splinters(o, sr, 0.005, 0.55, 0.8, rng);
  mix(o, hitWood(sr, rng, v), sr, rng.range(0.12, 0.2), 0.5);
  mix(o, hitWood(sr, rng, v), sr, rng.range(0.28, 0.42), 0.32);
  sweep(o, sr, 0, 0.12, 120, 52, 0.07, 0.7);
  return drive(o, 1.3);
};

/** A steel wall giving way: scream of the seam, then the plate goes down. */
export const breakMetal: Recipe = (sr, rng, v) => {
  const o = silence(sr, 1.3);
  const tear = stickSlip(sr, 0.5, t => 0.0028 + 0.004 * t, hump(0.5, 0.7), rng, 0.25);
  mix(
    o,
    resonate(tear, sr, [
      [840, 9, 5],
      [1370, 11, 5],
      [2260, 12, 4],
      [3410, 12, 2.4],
    ]),
    sr,
  );
  mix(o, hitMetal(sr, rng, v), sr, 0, 0.8);
  const plate = hitMetal(sr, rng, v);
  mix(o, plate, sr, 0.42, 1.1);
  mix(o, hitMetal(sr, rng, v), sr, rng.range(0.6, 0.68), 0.55);
  mix(o, hitMetal(sr, rng, v), sr, rng.range(0.78, 0.9), 0.3);
  sweep(o, sr, 0.42, 0.16, 110, 44, 0.1, 1);
  mix(o, decay(band(sr, 0.5, 400, 3200, rng), sr, 0.12), sr, 0.42, 0.7);
  return drive(o, 1.5);
};

/** Barbed wire: two strings plucked, cloth and skin tearing. */
export const hitWire: Recipe = (sr, rng) => {
  const o = silence(sr, 0.5);
  for (let k = 0; k < 3; k++) {
    const hz = rng.range(520, 940);
    const t = k * rng.range(0.03, 0.08);
    modal(o, sr, t, [
      [hz, 0.3, 0.22],
      [hz * 2.02, 0.24, 0.2],
      [hz * 3.07, 0.18, 0.16],
      [hz * 4.16, 0.12, 0.12],
    ]);
    grain(o, sr, t, 0.005, 4100, 1.2, 0.5, rng);
  }
  const rip = stickSlip(sr, 0.24, () => 0.0042, hump(0.24), rng, 0.35);
  mix(o, svf(rip, sr, 'bp', 2700, 1.4), sr, 0.05, 3.2);
  return o;
};

/** Stakes, traps: a short stab with wood behind it. */
export const hitSpike: Recipe = (sr, rng, v) => {
  const o = silence(sr, 0.3);
  mix(o, hitFlesh(sr, rng, v), sr, 0.01, 0.8);
  mix(o, hitWood(sr, rng, v), sr, 0, 0.55);
  return o;
};

/** Truck against a body. */
export const hitCar: Recipe = (sr, rng, v) => {
  const o = silence(sr, 0.45);
  sweep(o, sr, 0, 0.14, 150, 46, 0.08, 1.1);
  mix(o, hitFlesh(sr, rng, v), sr, 0, 0.7);
  modal(o, sr, 0.002, [
    [287, 0.18, 0.4],
    [463, 0.15, 0.32],
    [748, 0.1, 0.22],
    [1310, 0.06, 0.14],
  ]);
  grain(o, sr, 0.05, 0.04, 1400, 0.8, 0.5, rng);
  return drive(o, 1.8);
};
