/** Voices of the dead: boomer, armored and giant, more weight than voice. */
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
  lerp,
  mix,
  modal,
  normalize,
  resonate,
  shape,
  silence,
  stickSlip,
  svf,
  sweep,
  TAU,
  type Recipe,
  type Wave,
} from './dsp.ts';
import { bubbles, groan, lastBreath, snarl } from './make-dead.ts';
import { hitArmor } from './make-hits.ts';
import { formants, through, voice, VOWEL } from './vocal.ts';

const { a: A, o: O, u: U, m: M } = VOWEL;

/** A full belly swinging from one side to the other. */
export const boomerIdle: Recipe = (sr, rng) => {
  const len = rng.range(1, 1.35);
  const o = silence(sr, len);
  for (const [t, d] of [
    [0, 0.42],
    [rng.range(0.42, 0.52), 0.5],
  ]) {
    const wave = svf(
      hiss(sr, d, rng),
      sr,
      'bp',
      curve([
        [0, 170],
        [d * 0.4, 460],
        [d, 210],
      ]),
      2.2,
    );
    mix(o, shape(wave, sr, hump(d, 0.8)), sr, t, 1.7);
    bubbles(o, sr, t + 0.08, t + d, 8, 150, 420, 0.42, rng);
  }
  const belly = voice(
    sr,
    {
      dur: len * 0.8,
      pitch: u => 66 - 12 * u,
      mouth: through(M, U, O, U),
      breath: 0.3,
      buzz: 9,
      uneven: 0.4,
      sub: 0.5,
      size: 0.8,
      rattle: { rate: 9, depth: 0.5 },
      env: hump(1, 0.7),
    },
    rng,
  );
  mix(o, belly, sr, len * 0.1, 0.55);
  return o;
};

/** Skin at its limit, just before it goes. */
export const boomerSwell: Recipe = (sr, rng) => {
  const len = 0.8;
  const o = silence(sr, len);
  const skin = stickSlip(
    sr,
    len,
    t => lerp(0.012, 0.0032, t / len),
    t => t / len,
    rng,
    0.2,
  );
  mix(
    o,
    resonate(skin, sr, [
      [410, 5, 6],
      [930, 6, 5],
      [1720, 6, 3],
    ]),
    sr,
  );
  const gas = svf(
    hiss(sr, len, rng),
    sr,
    'bp',
    curve([
      [0, 900],
      [len, 2900],
    ]),
    2,
  );
  mix(
    o,
    shape(gas, sr, t => (t / len) ** 2),
    sr,
    0,
    0.7,
  );
  return fade(o, sr, 0.02, 0.02);
};

export const boomerBurst: Recipe = (sr, rng) => {
  const o = silence(sr, 1.6);
  sweep(o, sr, 0, 0.3, 190, 38, 0.12, 1.4);
  mix(o, decay(band(sr, 0.4, 320, 3000, rng), sr, 0.06), sr, 0, 2.8);
  // What was inside comes down again.
  for (let i = 0; i < 20; i++) {
    const t = 0.06 + rng.float() ** 1.5 * 0.9;
    const a = 0.8 * Math.exp(-t * 1.6);
    mix(o, decay(band(sr, 0.07, 280, 1700, rng), sr, 0.013), sr, t, a);
    sweep(o, sr, t, 0.03, rng.range(180, 420), 110, 0.014, a * 0.5);
  }
  bubbles(o, sr, 0.1, 1.2, 16, 240, 700, 0.2, rng);
  return drive(o, 2.2);
};

export const boomerHit: Recipe = (sr, rng) => snarl(sr, rng, 92, 0.82, 0.55, 0.5);

/** A voice inside a welded helmet, plates knocking together with every step. */
export const armoredIdle: Recipe = (sr, rng, v) => {
  const inside = groan(
    sr,
    rng,
    { hz: 88, size: 0.92, breath: 0.3, sub: 0.4, rate: 22, mouth: [U, O, U], dur: [1, 1.4] },
    v,
  );
  const o = resonate(inside, sr, [
    [430, 3, 0.75],
    [790, 5, 1],
    [1540, 6, 0.5],
  ]);
  normalize(o, -4);
  plates(o, sr, 0.1, 0.32, rng);
  plates(o, sr, 0.62, 0.26, rng);
  return o;
};

function plates(o: Wave, sr: number, at: number, amp: number, rng: Rng): void {
  let t = at;
  for (let k = 0; k < 4; k++) {
    const f = rng.range(560, 900);
    modal(
      o,
      sr,
      t,
      [
        [f, 0.09, 1],
        [f * 1.71, 0.08, 0.8],
        [f * 2.63, 0.06, 0.6],
        [f * 4.12, 0.04, 0.3],
      ],
      amp * rng.range(0.4, 1),
    );
    grain(o, sr, t, 0.004, 3200, 1, amp * 0.9, rng);
    t += rng.range(0.03, 0.09);
  }
}

/** Step of someone wearing a stove. */
export const armoredStep: Recipe = (sr, rng) => {
  const o = silence(sr, 0.4);
  sweep(o, sr, 0, 0.08, 150, 66, 0.035, 0.7);
  plates(o, sr, 0.01, 0.5, rng);
  return o;
};
export const armoredHit: Recipe = (sr, rng, v) => {
  const o = snarl(sr, rng, 128, 0.94, 0.5);
  mix(o, hitArmor(sr, rng, v), sr, 0.05, 0.3);
  return o;
};
export const armoredDie: Recipe = (sr, rng, v) => {
  const o = silence(sr, 1.2);
  mix(o, lastBreath(sr, rng, 104, 0.92, 0.9), sr, 0, 0.8);
  mix(o, hitArmor(sr, rng, v), sr, 0.2, 0.7);
  mix(o, hitArmor(sr, rng, v), sr, 0.42, 0.5);
  plates(o, sr, 0.55, 0.4, rng);
  return o;
};

export const giantIdle: Recipe = (sr, rng, v) =>
  groan(
    sr,
    rng,
    {
      hz: 57,
      size: 0.8,
      breath: 0.42,
      sub: 0.6,
      rate: 17,
      mouth: [U, O, A, O],
      dur: [1.4, 2.1],
      amps: [0, -3, -6, -9, -16],
    },
    v,
  );

/** The ground gets it first. The upper knock is there for small speakers. */
export const giantStep: Recipe = (sr, rng) => {
  const o = silence(sr, 0.7);
  const f = rng.range(0.92, 1.08);
  sweep(o, sr, 0, 0.18, 96 * f, 34, 0.1, 1);
  sweep(o, sr, 0, 0.08, 300 * f, 100, 0.034, 0.8);
  mix(o, decay(band(sr, 0.24, 420, 2000, rng), sr, 0.04), sr, 0, 2.8);
  modal(o, sr, 0, [
    [610 * f, 0.07, 0.5],
    [940 * f, 0.05, 0.35],
  ]);
  for (let i = 0; i < 12; i++)
    grain(o, sr, 0.03 + rng.float() * 0.36, 0.006, rng.range(1100, 3400), 1.8, 0.6 * rng.range(0.3, 1), rng);
  return drive(o, 2);
};

/** Pawing, then a snort: get out of the line. */
export const giantDraw: Recipe = (sr, rng) => {
  const o = silence(sr, 0.88);
  mix(o, shape(band(sr, 0.26, 200, 1800, rng), sr, hump(0.26)), sr, 0, 0.9);
  mix(o, shape(band(sr, 0.22, 200, 1800, rng), sr, hump(0.22)), sr, 0.28, 0.8);
  const n = Math.round(sr * 0.34);
  const air = hiss(sr, 0.34, rng);
  for (let i = 0; i < n; i++) air[i] *= hump(0.34, 0.6)(i / sr) * (0.6 + 0.4 * Math.sin((TAU * 31 * i) / sr));
  mix(o, normalize(formants(air, sr, { dur: 0.34, mouth: through(M, O), size: 0.75 }), -3), sr, 0.52, 1);
  return drive(o, 1.4);
};

export function roar(sr: number, rng: Rng, hz: number, size: number, dur: number): Wave {
  return voice(
    sr,
    {
      dur,
      pitch: u => hz * (u < 0.2 ? lerp(0.8, 1.4, u / 0.2) : lerp(1.4, 0.8, (u - 0.2) / 0.8)),
      mouth: through(O, A, A, O),
      breath: 0.4,
      buzz: 7,
      drift: 0.06,
      uneven: 0.5,
      sub: 0.6,
      size,
      amps: [0, -2, -5, -8, -14],
      rattle: { rate: 38, depth: 0.6 },
      env: curve([
        [0, 0],
        [0.07, 1],
        [0.6, 0.9],
        [1, 0],
      ]),
      drive: 4,
    },
    rng,
  );
}

export const giantCharge: Recipe = (sr, rng) => roar(sr, rng, 82, 0.78, 1.3);
export const giantHit: Recipe = (sr, rng) => {
  const o = silence(sr, 0.8);
  mix(o, snarl(sr, rng, 84, 0.8, 0.6, 0.45), sr, 0, 0.9);
  sweep(o, sr, 0.1, 0.14, 110, 42, 0.07, 0.8);
  return drive(o, 1.4);
};
export const giantDie: Recipe = (sr, rng, v) => {
  const o = silence(sr, 2.2);
  mix(o, lastBreath(sr, rng, 78, 0.78, 1.5), sr, 0, 0.9);
  mix(o, giantStep(sr, rng, v), sr, 1.05, 1.1);
  mix(o, giantStep(sr, rng, v), sr, 1.34, 0.6);
  return o;
};
