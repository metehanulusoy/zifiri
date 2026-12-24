/**
 * Guns in layers: the crack of the muzzle, the body of burning gas, a thump in the chest, the machine
 * itself. What the valley or the room gives back is a separate sound, because it depends on the place.
 */
import {
  curve,
  decay,
  drive,
  fade,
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
import { click, LATCH, SNAP } from './make-clicks.ts';

interface GunDef {
  len: number;
  /** One N-shaped pressure wave: length in ms, colour in Hz, strength. */
  crackMs: number;
  crackHz: number;
  crack: number;
  bright: number;
  bodyTau: number;
  body: number;
  ring: number;
  thump: number;
  thumpTau: number;
  low: number;
  drive: number;
  /** Clicks of the slide or bolt: seconds, Hz, strength. */
  action?: readonly (readonly [number, number, number])[];
}

const gun =
  (p: GunDef): Recipe =>
  (sr, rng) => {
    const o = silence(sr, p.len);
    const j = rng.range(0.96, 1.05);
    const nw = Math.round((sr * p.crackMs) / 1000);
    for (let i = 0; i < nw; i++) o[i] += (1 - (2 * i) / nw) * p.crack;
    grain(o, sr, 0, p.crackMs * 0.012, p.crackHz * j, 0.6, p.crack * 2, rng);
    const closing = curve([
      [0, p.bright * j],
      [p.bodyTau, p.bright * 0.5],
      [p.bodyTau * 5, 620],
    ]);
    mix(o, decay(svf(hiss(sr, p.len, rng), sr, 'lp', closing, 0.8), sr, p.bodyTau), sr, 0, p.body);
    for (let i = 0; i < 6; i++)
      modal(o, sr, 0.001, [[rng.range(180, 2400) * j, rng.range(0.03, 0.08), p.ring * rng.range(0.4, 1)]]);
    sweep(o, sr, 0, p.thumpTau * 4, p.thump * j, p.thump * 0.36, p.thumpTau, p.low);
    drive(o, p.drive);
    for (const [t, f, a] of p.action ?? []) grain(o, sr, t, 0.012, f * j, 5, a, rng);
    return fade(o, sr, 0, 0.03);
  };

export const pistol = gun({
  len: 0.26,
  crackMs: 0.9,
  crackHz: 3200,
  crack: 1,
  bright: 6200,
  bodyTau: 0.032,
  body: 1,
  ring: 0.16,
  thump: 235,
  thumpTau: 0.034,
  low: 0.8,
  drive: 2.6,
  action: [[0.052, 3900, 0.12]],
});

export const shotgun = gun({
  len: 0.5,
  crackMs: 1.6,
  crackHz: 1900,
  crack: 1,
  bright: 4300,
  bodyTau: 0.075,
  body: 1.25,
  ring: 0.2,
  thump: 165,
  thumpTau: 0.075,
  low: 1.15,
  drive: 3.4,
});

export const rifle = gun({
  len: 0.4,
  crackMs: 0.7,
  crackHz: 4300,
  crack: 1.25,
  bright: 8200,
  bodyTau: 0.042,
  body: 1,
  ring: 0.18,
  thump: 205,
  thumpTau: 0.05,
  low: 0.9,
  drive: 3,
});

export const smg = gun({
  len: 0.15,
  crackMs: 0.8,
  crackHz: 3500,
  crack: 1,
  bright: 5400,
  bodyTau: 0.022,
  body: 1,
  ring: 0.2,
  thump: 190,
  thumpTau: 0.026,
  low: 0.85,
  drive: 2.8,
  action: [[0.03, 2700, 0.16]],
});

/** A silencer takes the crack away: a cough of air and the slide going back and forth. */
export const muffled: Recipe = (sr, rng) => {
  const o = silence(sr, 0.2);
  const f = rng.range(0.94, 1.07);
  const puff = svf(
    hiss(sr, 0.14, rng),
    sr,
    'lp',
    curve([
      [0, 2300 * f],
      [0.03, 1000],
      [0.12, 420],
    ]),
    0.8,
  );
  mix(o, decay(puff, sr, 0.026, 0.0015), sr, 0, 1.6);
  sweep(o, sr, 0, 0.06, 170 * f, 74, 0.024, 0.5);
  click(o, sr, 0.018, SNAP, 0.34, rng);
  click(o, sr, 0.058, LATCH, 0.32, rng);
  return drive(o, 1.4);
};

/** Compressed air and a nail leaving the tool. */
export const nailgun: Recipe = (sr, rng) => {
  const o = silence(sr, 0.16);
  const f = rng.range(0.94, 1.07);
  grain(o, sr, 0, 0.009, 2600 * f, 0.8, 1.4, rng);
  modal(o, sr, 0.004, [
    [640 * f, 0.05, 0.5],
    [1530 * f, 0.04, 0.35],
    [3120 * f, 0.03, 0.2],
  ]);
  mix(o, decay(svf(hiss(sr, 0.11, rng), sr, 'hp', 2300), sr, 0.028, 0.004), sr, 0.02, 0.5);
  return drive(o, 1.5);
};

export const bow: Recipe = (sr, rng) => {
  const o = silence(sr, 0.34);
  const f = rng.range(0.94, 1.07);
  modal(o, sr, 0, [
    [196 * f, 0.18, 0.8],
    [392 * f, 0.13, 0.45],
    [590 * f, 0.09, 0.3],
    [981 * f, 0.05, 0.2],
  ]);
  grain(o, sr, 0, 0.008, 1500 * f, 0.9, 0.5, rng);
  const arrow = svf(
    hiss(sr, 0.2, rng),
    sr,
    'bp',
    curve([
      [0, 2800 * f],
      [0.2, 900],
    ]),
    1.6,
  );
  mix(o, shape(arrow, sr, hump(0.2)), sr, 0.006, 0.7);
  return o;
};

/** What comes back after a shot: slaps from the slopes, each darker, and a long breath of air. */
const valley =
  (len: number, tau: number, slaps: readonly (readonly [number, number, number])[]): Recipe =>
  (sr, rng) => {
    const o = silence(sr, len);
    for (const [at, amp, hz] of slaps) {
      const t = at * rng.range(0.92, 1.1);
      const back = svf(hiss(sr, 0.34, rng), sr, 'lp', hz * rng.range(0.85, 1.15), 0.8);
      mix(
        o,
        shape(back, sr, x => Math.min(1, x / 0.012) * Math.exp(-x / 0.075)),
        sr,
        t,
        amp,
      );
      sweep(o, sr, t, 0.16, 128, 58, 0.055, amp * 0.42);
    }
    const air = svf(
      hiss(sr, len, rng),
      sr,
      'lp',
      curve([
        [0, 1500],
        [tau * 3, 260],
      ]),
      0.6,
    );
    const swell = rng.range(5, 8);
    mix(
      o,
      shape(air, sr, x => Math.min(1, x / 0.02) * Math.exp(-x / tau) * (0.8 + 0.2 * Math.sin(x * swell))),
      sr,
      0,
      0.9,
    );
    return fade(o, sr, 0.003, len * 0.25);
  };

// prettier-ignore
export const valleySmall = valley(1.3, 0.2, [[0.1, 0.8, 1700], [0.24, 0.5, 1100], [0.47, 0.3, 700]]);
// prettier-ignore
export const valleyBig = valley(2.4, 0.36, [[0.13, 0.95, 1400], [0.33, 0.7, 900], [0.66, 0.48, 600], [1.15, 0.26, 420]]);
// prettier-ignore
export const valleyLong = valley(3, 0.46, [[0.2, 1, 1900], [0.5, 0.72, 1100], [0.95, 0.5, 700], [1.6, 0.3, 460]]);

/** Between four walls the answer is at once, boxy and short. */
export const roomShot: Recipe = (sr, rng) => {
  const o = silence(sr, 0.42);
  const box = hiss(sr, 0.42, rng);
  for (const [f, q, g] of [
    [230, 2.4, 1.2],
    [410, 2.6, 1],
    [760, 2, 0.8],
    [1500, 1.2, 0.5],
  ])
    mix(o, svf(box, sr, 'bp', f * rng.range(0.93, 1.07), q), sr, 0, g);
  return fade(
    shape(o, sr, t => Math.min(1, t / 0.004) * Math.exp(-t / 0.085)),
    sr,
    0.001,
    0.08,
  );
};
