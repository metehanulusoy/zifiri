/** Everything hands do at home: doors, nails, drawers, tins, bread, bandages. */
import type { Rng } from '../core/rng.ts';
import {
  band,
  curve,
  drive,
  grain,
  hiss,
  hump,
  lerp,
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
import { click, LATCH, SNAP } from './make-clicks.ts';
import { breakWood, hitMetal, hitWood } from './make-hits.ts';

/** Hinges that nobody has oiled since spring. */
export const doorOpen: Recipe = (sr, rng, v) => {
  const o = silence(sr, 0.95);
  const f = rng.range(0.9, 1.1);
  click(o, sr, 0, LATCH, 0.6, rng);
  const creak = stickSlip(
    sr,
    0.95,
    t => lerp(0.021, 0.0062, hump(0.65)(t - 0.07)),
    t => hump(0.66, 0.6)(t - 0.06),
    rng,
  );
  mix(
    o,
    resonate(creak, sr, [
      [285 * f, 8, 9],
      [412 * f, 9, 8],
      [690 * f, 11, 7],
      [1130 * f, 12, 5],
      [1870 * f, 12, 2.7],
    ]),
    sr,
  );
  mix(o, hitWood(sr, rng, v), sr, 0.74, 0.22);
  return o;
};

export const doorClose: Recipe = (sr, rng, v) => {
  const o = silence(sr, 0.45);
  const f = rng.range(0.92, 1.08);
  sweep(o, sr, 0, 0.16, 150 * f, 58, 0.06, 0.9);
  mix(o, hitWood(sr, rng, v), sr, 0, 1.3);
  grain(o, sr, 0, 0.03, 950 * f, 1, 1.6, rng);
  click(o, sr, 0.035, LATCH, 1.3, rng);
  click(o, sr, 0.05, SNAP, 0.7, rng);
  return drive(o, 1.5);
};

/** The handle goes down twice, the bolt holds. */
export const doorLocked: Recipe = (sr, rng) => {
  const o = silence(sr, 0.6);
  for (const [t, g] of [
    [0, 1],
    [0.13, 0.8],
    [0.31, 1],
    [0.42, 0.7],
  ]) {
    const at = t * rng.range(0.94, 1.06);
    click(o, sr, at, LATCH, 0.8 * g, rng);
    click(o, sr, at + 0.012, SNAP, 0.4 * g, rng);
    modal(o, sr, at, [
      [142, 0.09, 0.5 * g],
      [236, 0.07, 0.35 * g],
      [418, 0.05, 0.2 * g],
    ]);
  }
  return o;
};

/** The crowbar bites, the frame groans, the lock gives. */
export const doorForced: Recipe = (sr, rng, v) => {
  const o = silence(sr, 1);
  click(o, sr, 0, SNAP, 0.7, rng);
  const strain = stickSlip(sr, 0.4, t => lerp(0.012, 0.004, t / 0.4), hump(0.4, 0.5), rng, 0.2);
  mix(
    o,
    resonate(strain, sr, [
      [340, 7, 8],
      [760, 9, 7],
      [1490, 10, 4],
    ]),
    sr,
    0.02,
  );
  mix(o, breakWood(sr, rng, v), sr, 0.4, 0.95);
  mix(o, hitMetal(sr, rng, v), sr, 0.41, 0.34);
  return drive(o, 1.2);
};

/** The whole door comes in with its hinges and lies down. */
export const doorBreak: Recipe = (sr, rng, v) => {
  const o = silence(sr, 1.2);
  mix(o, breakWood(sr, rng, v), sr, 0, 1);
  mix(o, hitMetal(sr, rng, v), sr, 0.02, 0.3);
  sweep(o, sr, 0.36, 0.2, 120, 44, 0.09, 1.1);
  mix(o, hitWood(sr, rng, v), sr, 0.36, 1);
  mix(o, shape(band(sr, 0.4, 300, 2600, rng), sr, hump(0.4, 0.5)), sr, 0.36, 0.4);
  return drive(o, 1.4);
};

export const hammer: Recipe = (sr, rng) => {
  const o = silence(sr, 0.22);
  const f = rng.range(0.93, 1.08);
  modal(o, sr, 0, [
    [2050 * f, 0.09, 0.5],
    [3320 * f, 0.06, 0.3],
    [4720 * f, 0.04, 0.2],
    [210 * f, 0.09, 0.8],
    [430 * f, 0.06, 0.45],
  ]);
  grain(o, sr, 0, 0.006, 3000 * f, 0.8, 0.9, rng);
  return drive(o, 1.3);
};

/** Something heavy set down on the floor and pushed into place. */
export const place: Recipe = (sr, rng, v) => {
  const o = silence(sr, 0.42);
  sweep(o, sr, 0, 0.12, 132, 56, 0.06, 0.55);
  mix(o, hitWood(sr, rng, v), sr, 0, 1.1);
  const rub = stickSlip(sr, 0.2, () => 0.0062, hump(0.2), rng, 0.4);
  // prettier-ignore
  mix(o, resonate(rub, sr, [[310, 5, 5], [880, 6, 3]]), sr, 0.1);
  mix(o, hitWood(sr, rng, v), sr, 0.27, 0.35);
  return drive(o, 1.3);
};

export const chop: Recipe = (sr, rng, v) => {
  const o = silence(sr, 0.34);
  mix(o, hitWood(sr, rng, v), sr, 0, 1);
  grain(o, sr, 0, 0.012, 2500, 0.8, 1, rng);
  sweep(o, sr, 0, 0.09, 190, 72, 0.04, 0.6);
  for (let i = 0; i < 7; i++) grain(o, sr, rng.range(0.03, 0.26), 0.004, rng.range(1800, 4200), 2, 0.3, rng);
  return drive(o, 1.5);
};

/** The trunk cracks, leans, rushes through the branches and lands. */
export const treeFall: Recipe = (sr, rng, v) => {
  const o = silence(sr, 2.6);
  const crack = stickSlip(
    sr,
    0.9,
    t => lerp(0.05, 0.008, t / 0.9),
    t => 0.3 + 0.7 * (t / 0.9),
    rng,
    0.4,
  );
  // prettier-ignore
  mix(o, resonate(crack, sr, [[290, 6, 9], [610, 8, 8], [1240, 9, 5], [2300, 9, 3]]), sr);
  const rush = band(sr, 1.2, 700, 5600, rng);
  mix(
    o,
    shape(
      rush,
      sr,
      curve([
        [0, 0],
        [0.7, 0.7],
        [0.86, 1],
        [1.2, 0],
      ]),
    ),
    sr,
    0.6,
    0.8,
  );
  sweep(o, sr, 1.46, 0.3, 98, 36, 0.13, 1.7);
  mix(o, breakWood(sr, rng, v), sr, 1.46, 0.7);
  mix(
    o,
    shape(band(sr, 0.9, 1200, 6000, rng), sr, t => Math.exp(-t / 0.22)),
    sr,
    1.5,
    0.5,
  );
  return drive(o, 1.4);
};

/** Cloth under searching hands. */
function cloth(o: Wave, sr: number, t: number, len: number, amp: number, rng: Rng): void {
  mix(o, shape(band(sr, len, 500, 4200, rng), sr, hump(len, 0.8)), sr, t, amp);
}

export const rummage: Recipe = (sr, rng, v) => {
  const o = silence(sr, 0.62);
  for (let i = 0; i < 3; i++) cloth(o, sr, i * rng.range(0.13, 0.2), rng.range(0.13, 0.26), 0.3, rng);
  // Every take finds something else at the bottom of the drawer.
  const kind = v % 4;
  const t = rng.range(0.2, 0.34);
  if (kind === 0) {
    const f = rng.range(1500, 2100);
    // prettier-ignore
    modal(o, sr, t, [[f, 0.12, 0.3], [f * 1.58, 0.1, 0.22], [f * 2.3, 0.06, 0.12]]);
    modal(o, sr, t + 0.11, [[f * 1.12, 0.09, 0.2]]);
  } else if (kind === 1) {
    for (let k = 0; k < 9; k++)
      grain(o, sr, t + k * rng.range(0.009, 0.02), 0.005, rng.range(2600, 6200), 1.6, 0.55, rng);
  } else if (kind === 2) {
    mix(o, hitWood(sr, rng, v), sr, t, 0.32);
    mix(o, hitWood(sr, rng, v), sr, t + 0.12, 0.2);
  } else {
    // prettier-ignore
    modal(o, sr, t, [[2850, 0.18, 0.2], [4610, 0.12, 0.13]]);
    modal(o, sr, t + 0.07, [[3150, 0.14, 0.14]]);
  }
  return o;
};

export const zip: Recipe = (sr, rng) => {
  const len = rng.range(0.24, 0.34);
  const o = silence(sr, len + 0.03);
  const up = rng.chance(0.5);
  for (let t = 0; t < len;) {
    const u = t / len;
    const f = up ? lerp(2300, 4600, u) : lerp(4600, 2300, u);
    grain(o, sr, t, 0.0035, f, 2.4, 0.7 * (0.35 + 0.65 * Math.sin(u * Math.PI)), rng);
    t += lerp(0.0062, 0.0034, up ? u : 1 - u);
  }
  return o;
};

export const paper: Recipe = (sr, rng) => {
  const o = silence(sr, 0.36);
  const n = svf(hiss(sr, 0.36, rng), sr, 'hp', 2300);
  const flutter = rng.range(38, 54);
  mix(
    o,
    shape(n, sr, t => hump(0.34, 0.7)(t) * (0.35 + 0.65 * Math.abs(Math.sin(t * flutter)))),
    sr,
    0,
    0.7,
  );
  for (let i = 0; i < 8; i++) grain(o, sr, rng.range(0, 0.3), 0.004, rng.range(2800, 6400), 1.5, 0.45, rng);
  return o;
};

/** Things going into the bag. The takes differ by what they are made of. */
export const pickSoft: Recipe = (sr, rng) => {
  const o = silence(sr, 0.2);
  cloth(o, sr, 0, 0.12, 0.75, rng);
  sweep(o, sr, 0.055, 0.06, 210, 110, 0.022, 0.5);
  cloth(o, sr, 0.09, 0.1, 0.4, rng);
  return o;
};

export const pickMetal: Recipe = (sr, rng) => {
  const o = silence(sr, 0.28);
  const f = rng.range(1700, 2300);
  // prettier-ignore
  modal(o, sr, 0.015, [[f, 0.13, 0.4], [f * 1.49, 0.11, 0.3], [f * 2.31, 0.07, 0.2], [f * 0.42, 0.05, 0.3]]);
  modal(o, sr, 0.075, [[f * 1.17, 0.09, 0.22]]);
  cloth(o, sr, 0.03, 0.14, 0.42, rng);
  return o;
};

export const pickWood: Recipe = (sr, rng, v) => {
  const o = silence(sr, 0.3);
  mix(o, hitWood(sr, rng, v), sr, 0, 0.6);
  mix(o, hitWood(sr, rng, v), sr, 0.075, 0.35);
  cloth(o, sr, 0.03, 0.12, 0.3, rng);
  return o;
};

export const pickGlass: Recipe = (sr, rng) => {
  const o = silence(sr, 0.3);
  const f = rng.range(1900, 2500);
  // prettier-ignore
  modal(o, sr, 0.01, [[f, 0.16, 0.35], [f * 2.32, 0.1, 0.18]]);
  modal(o, sr, 0.07, [[f * 1.08, 0.12, 0.2]]);
  for (let i = 0; i < 3; i++) sweep(o, sr, 0.09 + i * 0.035, 0.03, 420, 700, 0.012, 0.14);
  cloth(o, sr, 0.02, 0.12, 0.35, rng);
  return o;
};

/** A tin lid, then bread and spoon. */
export const eat: Recipe = (sr, rng) => {
  const o = silence(sr, 0.62);
  for (let k = 0; k < 3; k++) {
    const t = k * 0.18 + rng.range(0, 0.03);
    for (let i = 0; i < 6; i++)
      grain(o, sr, t + rng.range(0, 0.07), 0.009, rng.range(900, 2900), 1.8, 0.55 * rng.range(0.5, 1), rng);
    mix(o, shape(band(sr, 0.11, 240, 1100, rng), sr, hump(0.11)), sr, t, 0.55);
  }
  return o;
};

export const drink: Recipe = (sr, rng) => {
  const o = silence(sr, 0.7);
  for (let k = 0; k < 3; k++) {
    const t = 0.02 + k * 0.22;
    const f = rng.range(190, 240);
    // A gulp: the throat closes, a bubble rises.
    sweep(o, sr, t, 0.05, f * 1.5, f, 0.024, 0.6);
    sweep(o, sr, t + 0.055, 0.05, f * 1.9, f * 4, 0.018, 0.7);
    grain(o, sr, t, 0.01, 1300, 1.2, 0.6, rng);
  }
  return o;
};

/** A thin tea glass, the spoon goes round twice. */
export const teaGlass: Recipe = (sr, rng) => {
  const o = silence(sr, 1);
  for (let k = 0; k < 7; k++) {
    const f = 2480 * rng.range(0.985, 1.02);
    const a = k === 6 ? 0.42 : 0.3 * rng.range(0.6, 1);
    // prettier-ignore
    modal(o, sr, k * 0.105 + rng.range(0, 0.02) + (k === 6 ? 0.08 : 0), [[f, 0.2, a], [f * 1.83, 0.13, a * 0.6], [f * 2.72, 0.08, a * 0.35]]);
  }
  return o;
};

export const pills: Recipe = (sr, rng) => {
  const o = silence(sr, 0.44);
  for (let k = 0; k < 13; k++) {
    const t = k < 8 ? rng.range(0, 0.15) : rng.range(0.2, 0.32);
    modal(o, sr, t, [[rng.range(2300, 3900), 0.02, 0.3 * rng.range(0.4, 1)]]);
    grain(o, sr, t, 0.003, 3000, 1.4, 0.3, rng);
  }
  grain(o, sr, 0.38, 0.02, 1500, 1, 0.6, rng);
  return o;
};

/** Gauze torn from the roll, then wound round. */
export const bandage: Recipe = (sr, rng) => {
  const o = silence(sr, 0.9);
  const rip = stickSlip(sr, 0.3, t => 0.0034 - 0.004 * t, hump(0.3, 0.6), rng, 0.4);
  mix(o, svf(rip, sr, 'bp', 3100, 1), sr, 0, 3);
  mix(o, shape(svf(hiss(sr, 0.3, rng), sr, 'hp', 2400), sr, hump(0.3)), sr, 0, 0.35);
  for (let i = 0; i < 3; i++) cloth(o, sr, 0.36 + i * 0.16, 0.15, 0.5, rng);
  return o;
};

/** Parts meeting: a ratchet, a tap, a last click. */
export const craft: Recipe = (sr, rng, v) => {
  const o = silence(sr, 0.72);
  for (let i = 0; i < 6; i++) {
    // prettier-ignore
    modal(o, sr, i * 0.032, [[2700, 0.018, 0.34], [4300, 0.012, 0.2]]);
    grain(o, sr, i * 0.032, 0.003, 3400, 1.5, 0.35, rng);
  }
  mix(o, hitWood(sr, rng, v), sr, 0.29, 0.5);
  mix(o, hitMetal(sr, rng, v), sr, 0.29, 0.22);
  click(o, sr, 0.5, LATCH, 0.8, rng);
  click(o, sr, 0.515, SNAP, 0.5, rng);
  return o;
};
