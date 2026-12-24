/** Small mechanisms: magazines, bolts, pumps, latches and everything else that clicks. */
import type { Rng } from '../core/rng.ts';
import { curve, grain, hiss, hump, mix, modal, shape, silence, svf, sweep, type Recipe, type Wave } from './dsp.ts';

type Click = readonly (readonly [number, number, number])[];
// Hz, sharpness, milliseconds.
// prettier-ignore
const MAG: Click = [[4564, 3, 50], [4237, 14, 10], [4876, 12, 10]];
// prettier-ignore
export const LATCH: Click = [[345, 12, 70], [256, 3, 45], [7023, 14, 11]];
// prettier-ignore
export const SNAP: Click = [[5432, 14, 40], [6290, 14, 22], [2470, 14, 8]];

/** Several small parts touching at once. */
export function click(o: Wave, sr: number, t: number, set: Click, amp: number, rng: Rng): void {
  for (const [f, q, ms] of set) grain(o, sr, t, ms / 1000, Math.min(f, sr * 0.44), q, amp, rng);
}

/** One part sliding along another. */
export function slide(
  o: Wave,
  sr: number,
  t: number,
  len: number,
  f0: number,
  f1: number,
  amp: number,
  rng: Rng,
): void {
  const s = svf(
    svf(hiss(sr, len, rng), sr, 'hp', 1000),
    sr,
    'bp',
    curve([
      [0, f0],
      [len, f1],
    ]),
    2.6,
  );
  mix(o, shape(s, sr, hump(len)), sr, t, amp);
}

export const magOut: Recipe = (sr, rng) => {
  const o = silence(sr, 0.3);
  click(o, sr, 0, SNAP, 0.5, rng);
  slide(o, sr, 0.03, 0.14, 2600, 4300, 0.4, rng);
  click(o, sr, 0.17, LATCH, 0.35, rng);
  return o;
};

export const magIn: Recipe = (sr, rng) => {
  const o = silence(sr, 0.26);
  click(o, sr, 0, MAG, 0.4, rng);
  click(o, sr, 0.055, LATCH, 0.95, rng);
  click(o, sr, 0.062, SNAP, 0.55, rng);
  return o;
};

export const rack: Recipe = (sr, rng) => {
  const o = silence(sr, 0.34);
  click(o, sr, 0, MAG, 0.55, rng);
  slide(o, sr, 0.02, 0.1, 3700, 4100, 0.35, rng);
  click(o, sr, 0.15, LATCH, 1, rng);
  click(o, sr, 0.155, SNAP, 0.75, rng);
  return o;
};

/** The pump of the shotgun: back, a breath, forward. Deeper than the slide of a pistol. */
export const pump: Recipe = (sr, rng) => {
  const o = silence(sr, 0.42);
  click(o, sr, 0, LATCH, 0.8, rng);
  slide(o, sr, 0.008, 0.1, 1700, 2500, 0.55, rng);
  modal(o, sr, 0.11, [
    [410, 0.05, 0.4],
    [870, 0.04, 0.3],
  ]);
  click(o, sr, 0.11, SNAP, 0.5, rng);
  slide(o, sr, 0.17, 0.09, 2600, 1800, 0.55, rng);
  modal(o, sr, 0.262, [
    [330, 0.07, 0.6],
    [720, 0.05, 0.4],
  ]);
  click(o, sr, 0.262, LATCH, 1.1, rng);
  return o;
};

/** One cartridge pushed into the tube with the thumb. */
export const shell: Recipe = (sr, rng) => {
  const o = silence(sr, 0.22);
  slide(o, sr, 0, 0.07, 1500, 2300, 0.4, rng);
  modal(o, sr, 0.075, [
    [520 * rng.range(0.95, 1.06), 0.05, 0.5],
    [1240, 0.03, 0.3],
  ]);
  click(o, sr, 0.075, LATCH, 0.6, rng);
  click(o, sr, 0.09, SNAP, 0.4, rng);
  return o;
};

/** Bolt of the hunting rifle: up, back, forward, down. */
export const bolt: Recipe = (sr, rng) => {
  const o = silence(sr, 0.62);
  click(o, sr, 0, LATCH, 0.7, rng);
  slide(o, sr, 0.05, 0.12, 2100, 3400, 0.45, rng);
  click(o, sr, 0.17, SNAP, 0.7, rng);
  slide(o, sr, 0.27, 0.12, 3300, 2200, 0.45, rng);
  modal(o, sr, 0.4, [
    [620, 0.06, 0.4],
    [1450, 0.04, 0.24],
  ]);
  click(o, sr, 0.4, SNAP, 0.6, rng);
  click(o, sr, 0.47, LATCH, 1, rng);
  return o;
};

/** An arrow taken from the quiver and laid on the string, then the bow creaks. */
export const nock: Recipe = (sr, rng) => {
  const o = silence(sr, 0.6);
  slide(o, sr, 0, 0.16, 2600, 3900, 0.35, rng);
  grain(o, sr, 0.2, 0.008, 1900, 2, 0.8, rng);
  modal(o, sr, 0.2, [[330, 0.05, 0.3]]);
  let t = 0.28;
  while (t < 0.56) {
    modal(o, sr, t, [[rng.range(560, 640) + t * 300, 0.02, 0.2]]);
    t += rng.range(0.014, 0.024);
  }
  return o;
};

/** Fuel poured into the tank of the flamethrower. */
export const pour: Recipe = (sr, rng) => {
  const o = silence(sr, 1.3);
  modal(o, sr, 0, [
    [420, 0.12, 0.3],
    [910, 0.08, 0.2],
  ]);
  let t = 0.1;
  while (t < 1.15) {
    const f = rng.range(260, 420) + t * 340;
    sweep(o, sr, t, 0.05, f, f * 1.55, 0.02, 0.3 * rng.range(0.4, 1));
    t += rng.range(0.012, 0.04);
  }
  mix(o, shape(svf(hiss(sr, 1.1, rng), sr, 'bp', 1500, 0.8), sr, hump(1.1, 0.5)), sr, 0.08, 0.16);
  click(o, sr, 1.2, LATCH, 0.5, rng);
  return o;
};

export const dryFire: Recipe = (sr, rng) => {
  const o = silence(sr, 0.08);
  // prettier-ignore
  click(o, sr, 0, [[2470, 10, 8], [5200, 12, 14], [900, 4, 18]], 0.8, rng);
  return o;
};

/** An empty case bouncing on hard ground. */
export const casing: Recipe = (sr, rng) => {
  const o = silence(sr, 0.4);
  const f = rng.range(3300, 4600);
  let t = 0;
  for (let i = 0; i < 4; i++) {
    const a = 0.6 * 0.6 ** i;
    modal(o, sr, t, [
      [f * rng.range(0.98, 1.02), 0.07, a],
      [f * 1.62, 0.05, a * 0.5],
    ]);
    t += 0.13 * 0.62 ** i * rng.range(0.85, 1.15);
  }
  return o;
};

/** Shutter of a garage: slats folding over the drum, one after the other. */
export const garage: Recipe = (sr, rng) => {
  const o = silence(sr, 1.5);
  click(o, sr, 0, LATCH, 1, rng);
  for (let k = 0; k < 17; k++) {
    const t = 0.06 + k * 0.074 + rng.range(-0.012, 0.012);
    const f = rng.range(300, 380);
    const a = 0.5 * rng.range(0.6, 1);
    // prettier-ignore
    modal(o, sr, t, [[f, 0.09, a], [f * 2.31, 0.08, a * 0.8], [f * 4.02, 0.06, a * 0.5], [f * 6.4, 0.04, a * 0.3]]);
    grain(o, sr, t, 0.012, 2300, 0.8, a * 1.3, rng);
  }
  sweep(o, sr, 1.33, 0.1, 140, 58, 0.05, 1);
  // prettier-ignore
  modal(o, sr, 1.33, [[212, 0.16, 0.7], [488, 0.13, 0.5], [1090, 0.09, 0.3]]);
  return o;
};
