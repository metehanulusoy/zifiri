/** Feet on every ground of the town, and bodies that roll, climb and fall. */
import {
  band,
  curve,
  drive,
  grain,
  hiss,
  hump,
  mix,
  modal,
  shape,
  silence,
  svf,
  sweep,
  type Recipe,
} from './dsp.ts';

/** Weight of a foot while it rolls off: heel, ball, toes. */
const bump = (x: number): number => (x <= 0 || x >= 1 ? 0 : 0.87 * (1 - x) * (3 * x - 3 * x * x * x));
const gait = (u: number): number =>
  bump(u / 0.33) + 0.75 * bump((u - 0.125) / 0.75) + 0.55 * bump((u - 0.66) / 0.34);

/** Asphalt, paving, tiles, concrete. */
export const stepHard: Recipe = (sr, rng) => {
  const o = silence(sr, 0.17);
  const f = rng.range(0.92, 1.09);
  modal(o, sr, 0, [
    [190 * f, 0.05, 0.55],
    [410 * f, 0.035, 0.3],
    [1650 * f, 0.012, 0.16],
  ]);
  mix(
    o,
    shape(band(sr, 0.17, 700, 5200 * f, rng), sr, t => gait(t / 0.13) * 0.42),
    sr,
  );
  grain(o, sr, 0, 0.012, 2400 * f, 0.8, 0.5, rng);
  grain(o, sr, 0.075 * f, 0.02, 3100 * f, 0.8, 0.16, rng);
  return o;
};

/** Floorboards answer with a few low notes, and one in three creaks. */
export const stepWood: Recipe = (sr, rng) => {
  const o = silence(sr, 0.3);
  const f = rng.range(0.93, 1.08);
  const board = [
    [95, 0.16, 0.9],
    [134, 0.14, 0.8],
    [154, 0.12, 0.55],
    [201, 0.1, 0.45],
    [388, 0.05, 0.4],
    [720, 0.035, 0.42],
    [1240, 0.02, 0.24],
  ].map(([hz, t60, a]) => [hz * f, t60, a * rng.range(0.7, 1.1)] as const);
  modal(o, sr, 0, board, 0.6);
  modal(o, sr, 0.085 * f, board, 0.3);
  grain(o, sr, 0, 0.022, 1300 * f, 0.9, 1.1, rng);
  grain(o, sr, 0.085 * f, 0.018, 1500 * f, 0.9, 0.45, rng);
  if (rng.chance(0.3)) {
    const hz = rng.range(470, 620);
    for (let i = 0; i < 9; i++)
      modal(o, sr, 0.1 + i * rng.range(0.009, 0.014), [[hz * (1 + i * 0.03), 0.02, 0.09]]);
  }
  return o;
};

export const stepDirt: Recipe = (sr, rng) => {
  const o = silence(sr, 0.2);
  const f = rng.range(0.9, 1.12);
  sweep(o, sr, 0, 0.09, 170 * f, 70, 0.035, 0.75);
  mix(
    o,
    shape(band(sr, 0.2, 170, 1500 * f, rng), sr, t => gait(t / 0.17) * 1.3),
    sr,
  );
  for (let i = 0; i < 9; i++) grain(o, sr, rng.range(0.01, 0.15), 0.006, rng.range(1800, 4200), 1.4, 0.13, rng);
  return o;
};

/** Blades and wet leaves brushing past the boot. */
export const stepGrass: Recipe = (sr, rng) => {
  const o = silence(sr, 0.26);
  const f = rng.range(0.9, 1.12);
  sweep(o, sr, 0.01, 0.08, 140 * f, 66, 0.03, 0.42);
  const swish = band(sr, 0.26, 1500 * f, 6800, rng);
  mix(
    o,
    shape(swish, sr, t => gait(t / 0.24) * 0.62 + 0.1 * hump(0.1)(t - 0.13)),
    sr,
  );
  mix(
    o,
    shape(band(sr, 0.2, 260, 1100, rng), sr, t => gait(t / 0.19) * 0.5),
    sr,
  );
  for (let i = 0; i < 7; i++) grain(o, sr, rng.range(0.005, 0.2), 0.004, rng.range(2600, 6200), 2, 0.2, rng);
  return o;
};

export const stepGravel: Recipe = (sr, rng) => {
  const o = silence(sr, 0.27);
  for (let t = 0; t < 0.23; t += 0.0021) {
    const w = gait(t / 0.23);
    if (rng.chance(w * 0.8))
      grain(o, sr, t, rng.range(0.003, 0.009), rng.range(900, 5600), 2.2, rng.range(0.2, 0.62) * w, rng);
  }
  for (let i = 0; i < 6; i++) modal(o, sr, rng.range(0.01, 0.22), [[rng.range(2300, 5000), 0.012, 0.16]]);
  sweep(o, sr, 0, 0.08, 150, 72, 0.03, 0.3);
  return o;
};

/** The boot sinks in, then the mud lets go with a kiss. */
export const stepMud: Recipe = (sr, rng) => {
  const o = silence(sr, 0.3);
  const f = rng.range(0.9, 1.12);
  const squelch = svf(
    hiss(sr, 0.3, rng),
    sr,
    'bp',
    curve([
      [0, 420 * f],
      [0.06, 260 * f],
      [0.13, 340 * f],
      [0.24, 1250 * f],
    ]),
    2.2,
  );
  const open = curve([
    [0, 0],
    [0.012, 1],
    [0.07, 0.35],
    [0.13, 0.25],
    [0.2, 0.75],
    [0.27, 0],
  ]);
  mix(o, shape(squelch, sr, open), sr, 0, 1.5);
  for (let i = 0; i < 6; i++) {
    const hz = rng.range(260, 560) * f;
    sweep(o, sr, rng.range(0.1, 0.23), 0.035, hz, hz * 1.7, 0.014, 0.17);
  }
  sweep(o, sr, 0, 0.08, 130, 62, 0.04, 0.5);
  return o;
};

/** Thousands of tiny crystals breaking under the weight. */
export const stepSnow: Recipe = (sr, rng) => {
  const o = silence(sr, 0.28);
  for (let t = 0; t < 0.24; t += 0.0016) {
    const w = gait(t / 0.25);
    if (rng.chance(w * 0.85)) grain(o, sr, t, rng.range(0.002, 0.006), rng.range(900, 5200), 1.6, 0.5 * w, rng);
  }
  mix(
    o,
    shape(band(sr, 0.28, 300, 2600, rng), sr, t => gait(t / 0.25) * 0.22),
    sr,
  );
  return o;
};

/** Carpet and lino. */
export const stepSoft: Recipe = (sr, rng) => {
  const o = silence(sr, 0.17);
  const f = rng.range(0.92, 1.1);
  sweep(o, sr, 0, 0.07, 160 * f, 78, 0.028, 0.6);
  mix(
    o,
    shape(band(sr, 0.17, 240, 1300 * f, rng), sr, t => gait(t / 0.15) * 0.8),
    sr,
  );
  mix(
    o,
    shape(band(sr, 0.12, 1900, 4200, rng), sr, t => gait(t / 0.12) * 0.09),
    sr,
    0.03,
  );
  return o;
};

/** Grating and sheet metal: a dull ring that the boot damps at once. */
export const stepMetal: Recipe = (sr, rng) => {
  const o = silence(sr, 0.36);
  const f = rng.range(0.94, 1.07);
  modal(o, sr, 0, [
    [236 * f, 0.26, 0.5],
    [529 * f, 0.22, 0.42],
    [911 * f, 0.18, 0.3],
    [1487 * f, 0.12, 0.22],
    [2316 * f, 0.08, 0.14],
  ]);
  grain(o, sr, 0, 0.01, 2900 * f, 0.8, 0.6, rng);
  modal(o, sr, 0.07 * f, [
    [529 * f, 0.12, 0.14],
    [911 * f, 0.1, 0.12],
  ]);
  return drive(o, 1.2);
};

/** Laid over a hard step when the ground is wet. */
export const stepSplash: Recipe = (sr, rng) => {
  const o = silence(sr, 0.24);
  const f = rng.range(0.9, 1.15);
  const spray = svf(
    hiss(sr, 0.16, rng),
    sr,
    'bp',
    curve([
      [0, 900 * f],
      [0.05, 3400 * f],
      [0.16, 2200],
    ]),
    0.9,
  );
  mix(o, shape(spray, sr, hump(0.15, 0.7)), sr, 0.004, 0.8);
  for (let i = 0; i < 9; i++) {
    const hz = rng.range(700, 2300);
    sweep(o, sr, rng.range(0.03, 0.2), 0.02, hz, hz * 1.5, 0.007, 0.12);
  }
  return o;
};

/** Shoulder, back, hip: cloth and straps going round once. */
export const roll: Recipe = (sr, rng) => {
  const o = silence(sr, 0.5);
  const cloth = band(sr, 0.46, 420, 3600, rng);
  mix(
    o,
    shape(cloth, sr, t => 0.5 * hump(0.2)(t) + 0.75 * hump(0.2)(t - 0.12) + 0.4 * hump(0.14)(t - 0.3)),
    sr,
  );
  sweep(o, sr, 0.05, 0.08, 150, 66, 0.045, 0.7);
  sweep(o, sr, 0.2, 0.08, 128, 60, 0.045, 0.55);
  for (let i = 0; i < 5; i++) grain(o, sr, rng.range(0.08, 0.36), 0.007, rng.range(2200, 4600), 5, 0.24, rng);
  grain(o, sr, 0.37, 0.02, 1500, 0.8, 0.5, rng);
  return o;
};

/** Hands on the sill, a scrape, both feet down. */
export const vault: Recipe = (sr, rng) => {
  const o = silence(sr, 0.62);
  grain(o, sr, 0, 0.02, 1100, 0.8, 0.8, rng);
  modal(o, sr, 0, [
    [190, 0.07, 0.5],
    [430, 0.05, 0.3],
  ]);
  mix(o, shape(band(sr, 0.34, 600, 3200, rng), sr, hump(0.34, 1.4)), sr, 0.06, 0.55);
  for (const [t, g] of [
    [0.42, 1],
    [0.465, 0.7],
  ]) {
    sweep(o, sr, t, 0.08, 165, 64, 0.045, 0.9 * g);
    grain(o, sr, t, 0.02, 1700, 0.8, 0.8 * g, rng);
  }
  return o;
};

/** Knees, trunk, arm: something heavy that does not catch itself. */
export const fall: Recipe = (sr, rng) => {
  const o = silence(sr, 0.6);
  const f = rng.range(0.88, 1.1);
  for (const [t, hz, g] of [
    [0, 128, 0.5],
    [rng.range(0.11, 0.17), 104, 1],
    [rng.range(0.26, 0.34), 150, 0.36],
  ]) {
    sweep(o, sr, t, 0.12, hz * f, hz * 0.44, 0.06, g);
    mix(o, shape(band(sr, 0.12, 260, 1900 * f, rng), sr, hump(0.12, 0.6)), sr, t, 0.75 * g);
  }
  mix(o, shape(band(sr, 0.42, 700, 3400, rng), sr, hump(0.42)), sr, 0.02, 0.2);
  return drive(o, 1.3);
};
