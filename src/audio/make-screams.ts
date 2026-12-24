/** Voices of the dead: the screamer and the spitter, two that must be known at once by ear. */
import {
  band,
  curve,
  drive,
  fade,
  grain,
  hiss,
  hump,
  lerp,
  mix,
  removeDc,
  shape,
  silence,
  svf,
  TAU,
  type Recipe,
} from './dsp.ts';
import { bubbles, lastBreath, snarl } from './make-dead.ts';
import { through, voice, VOWEL } from './vocal.ts';

const { a: A, o: O, u: U, e: E, m: M } = VOWEL;

/** A thin tremble, close to crying. The one voice in the crowd that sounds like a person. */
export const screamerIdle: Recipe = (sr, rng) => {
  const j = rng.range(0.94, 1.1);
  const dur = rng.range(1, 1.35);
  return voice(
    sr,
    {
      dur,
      pitch: u => 392 * j * (1 + 0.1 * Math.sin(u * 3) - 0.16 * u) * (1 + 0.018 * Math.sin(TAU * 7 * u * dur)),
      mouth: through(M, U, E, U),
      breath: 0.3,
      buzz: 4,
      drift: 0.03,
      uneven: 0.2,
      size: 1.2,
      amps: [0, -5, -14, -18, -26],
      rattle: { rate: 7.4, depth: 0.55, wild: 0.6 },
      env: curve([
        [0, 0],
        [0.2, 0.9],
        [0.6, 1],
        [1, 0],
      ]),
      drive: 1.6,
    },
    rng,
  );
};

/** A second and a half of breath being drawn: the moment to shoot. */
export const screamDraw: Recipe = (sr, rng) => {
  const len = 1.5;
  const o = svf(
    hiss(sr, len, rng),
    sr,
    'bp',
    curve([
      [0, 480],
      [len, 1900],
    ]),
    3.2,
  );
  const throat = svf(
    hiss(sr, len, rng),
    sr,
    'bp',
    curve([
      [0, 1500],
      [len, 3700],
    ]),
    4,
  );
  mix(o, throat, sr, 0, 0.5);
  shape(o, sr, t => (0.08 + 0.92 * (t / len) ** 2) * (0.72 + 0.28 * Math.sin(TAU * lerp(5, 13, t / len) * t)));
  return fade(o, sr, 0.05, 0.03);
};

const SCREAM_AMPS = [0, -2, -3, -8, -14] as const;
const SCREAM_WIDTHS = [180, 240, 320, 380, 450] as const;

/** Loudness shaking 74 times a second is what turns a high note into an alarm. */
export const scream: Recipe = (sr, rng) => {
  const len = 1.35;
  const j = rng.range(0.95, 1.06);
  const o = voice(
    sr,
    {
      dur: len,
      pitch: u =>
        980 *
        j *
        (u < 0.12 ? lerp(0.62, 1.08, u / 0.12) : lerp(1.08, 0.86, (u - 0.12) / 0.88)) *
        (1 + 0.012 * Math.sin(TAU * 6.5 * u * len)),
      mouth: [
        [0, [900, 1500, 2900, 3900, 4950]],
        [0.15, [1150, 2050, 3100, 4200, 5200]],
        [1, [900, 1600, 2800, 3800, 4900]],
      ],
      amps: SCREAM_AMPS,
      widths: SCREAM_WIDTHS,
      buzz: 4,
      breath: 0.24,
      drift: 0.035,
      uneven: 0.25,
      rattle: { rate: 74, depth: 0.7 },
      env: curve([
        [0, 0],
        [0.05, 1],
        [0.7, 0.92],
        [1, 0],
      ]),
      drive: 3.6,
    },
    rng,
  );
  return svf(o, sr, 'hp', 260, 0.7);
};

/** Shot in the middle of it: the scream breaks off. */
export const screamerDie: Recipe = (sr, rng) => {
  const j = rng.range(0.92, 1.1);
  return voice(
    sr,
    {
      dur: rng.range(0.5, 0.7),
      pitch: u => 820 * j * (1 - 0.62 * u ** 0.7),
      mouth: through([1000, 1800, 3000, 4000, 5000], A, O),
      amps: SCREAM_AMPS,
      widths: SCREAM_WIDTHS,
      buzz: 5,
      breath: 0.34,
      drift: 0.05,
      uneven: 0.4,
      rattle: { rate: 61, depth: 0.6 },
      env: curve([
        [0, 0],
        [0.05, 1],
        [0.4, 0.6],
        [1, 0],
      ]),
      drive: 3,
    },
    rng,
  );
};

export const spitterIdle: Recipe = (sr, rng) => {
  const dur = rng.range(0.85, 1.3);
  const o = silence(sr, dur);
  const throat = voice(
    sr,
    {
      dur,
      pitch: u => 97 * (1 + 0.2 * Math.sin(u * Math.PI)),
      mouth: through(O, U, O, A),
      breath: 0.5,
      buzz: 9,
      drift: 0.05,
      uneven: 0.5,
      sub: 0.35,
      size: 0.9,
      rattle: { rate: 12, depth: 0.85, wild: 1.8 },
      env: hump(1, 0.6),
      drive: 2.6,
    },
    rng,
  );
  mix(o, throat, sr, 0, 0.75);
  bubbles(o, sr, 0.05, dur - 0.1, Math.round(dur * 20), 230, 620, 0.4, rng);
  return o;
};

/** It gathers in the throat first. */
export const spitDraw: Recipe = (sr, rng) => {
  const o = silence(sr, 0.57);
  const v = voice(
    sr,
    {
      dur: 0.55,
      pitch: u => 88 + 66 * u,
      mouth: through(U, O, E),
      breath: 0.62,
      buzz: 8,
      uneven: 0.6,
      sub: 0.5,
      size: 0.95,
      rattle: { rate: 26, depth: 0.85, wild: 1.6 },
      env: curve([
        [0, 0],
        [0.7, 0.8],
        [0.92, 1],
        [1, 0],
      ]),
      drive: 3,
    },
    rng,
  );
  mix(o, v, sr, 0, 0.8);
  bubbles(o, sr, 0.08, 0.48, 11, 300, 800, 0.35, rng);
  return o;
};

export const spit: Recipe = (sr, rng) => {
  const o = silence(sr, 0.5);
  const jet = svf(
    hiss(sr, 0.5, rng),
    sr,
    'bp',
    curve([
      [0, 700],
      [0.08, 1900],
      [0.3, 800],
    ]),
    2.5,
  );
  const open = curve([
    [0, 0],
    [0.05, 1],
    [0.13, 0.5],
    [0.3, 0],
  ]);
  mix(o, shape(jet, sr, open), sr, 0, 1.4);
  bubbles(o, sr, 0.02, 0.32, 14, 420, 1300, 0.24, rng);
  return o;
};

/** Acid on the ground: a splash that goes on frying. */
export const sizzle: Recipe = (sr, rng) => {
  const o = silence(sr, 1.6);
  mix(
    o,
    shape(band(sr, 0.12, 400, 2600, rng), sr, t => Math.exp(-t / 0.03)),
    sr,
    0,
    0.9,
  );
  const fry = svf(hiss(sr, 1.6, rng), sr, 'hp', 2300);
  mix(
    o,
    shape(fry, sr, t => Math.min(1, t / 0.05) * Math.exp(-t / 0.5)),
    sr,
    0,
    0.4,
  );
  for (let i = 0; i < 70; i++) {
    const t = rng.float() ** 1.4 * 1.4;
    grain(o, sr, t, 0.005, rng.range(1800, 6000), 2, 0.7 * Math.exp(-t * 1.4), rng);
  }
  return o;
};

export const spitterHit: Recipe = (sr, rng) => {
  const o = snarl(sr, rng, 132, 0.95, 0.5, 0.5);
  bubbles(o, sr, 0.03, 0.4, 9, 300, 800, 0.4, rng);
  return o;
};
export const spitterDie: Recipe = (sr, rng) => {
  const o = lastBreath(sr, rng, 110, 0.92, 1, 0.5);
  bubbles(o, sr, 0.1, 0.9, 22, 220, 640, 0.5, rng);
  return drive(removeDc(o), 1.3);
};
