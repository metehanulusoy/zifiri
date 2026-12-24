/** The player's own body, fire and blasts, and the small sounds of the menus. */
import {
  band,
  curve,
  drive,
  fade,
  grain,
  hiss,
  hump,
  mix,
  modal,
  normalize,
  shape,
  silence,
  slowWave,
  svf,
  sweep,
  white,
  type Recipe,
} from './dsp.ts';
import { formants, through, voice, VOWEL } from './vocal.ts';

const { a: A, o: O, u: U, e: E, i: I, m: M } = VOWEL;

/** Two thumps. The upper partials keep them alive on speakers that cannot play bass. */
export const heart: Recipe = sr => {
  const o = silence(sr, 0.5);
  for (const [t, g] of [
    [0, 1],
    [0.21, 0.72],
  ]) {
    sweep(o, sr, t, 0.17, 98, 46, 0.055, g);
    sweep(o, sr, t, 0.1, 330, 170, 0.03, g * 0.6);
    sweep(o, sr, t, 0.05, 860, 520, 0.02, g * 0.55);
  }
  return drive(o, 2.2);
};

/** One breath of somebody who has run too far: in through the teeth, out through the mouth. */
export const pant: Recipe = (sr, rng) => {
  const o = silence(sr, 0.86);
  const f = rng.range(0.94, 1.07);
  const inn = shape(hiss(sr, 0.3, rng), sr, hump(0.3, 0.8));
  const out = shape(hiss(sr, 0.4, rng), sr, t => Math.min(1, t / 0.05) * (1 - t / 0.4) ** 1.2);
  mix(o, normalize(formants(inn, sr, { dur: 0.3, mouth: through(E, I), size: 1.1 * f }), -8), sr, 0);
  mix(o, normalize(formants(out, sr, { dur: 0.4, mouth: through(A, O), size: 1.04 * f }), -4), sr, 0.38);
  return o;
};

/** A short cry behind closed teeth. */
export const hurt: Recipe = (sr, rng, v) => {
  const hz = (v % 2 ? 196 : 158) * rng.range(0.95, 1.07);
  return voice(
    sr,
    {
      dur: rng.range(0.22, 0.32),
      pitch: u => hz * (1.22 - 0.42 * u),
      mouth: v % 3 === 2 ? through(E, M) : through(A, O),
      breath: 0.26,
      buzz: 7,
      drift: 0.02,
      uneven: 0.22,
      size: 1.04,
      env: curve([
        [0, 0],
        [0.08, 1],
        [0.4, 0.7],
        [1, 0],
      ]),
      drive: 1.8,
    },
    rng,
  );
};

/** Teeth through a sleeve. */
export const bite: Recipe = (sr, rng) => {
  const o = silence(sr, 0.46);
  sweep(o, sr, 0, 0.08, 230, 80, 0.035, 0.8);
  for (let i = 0; i < 15; i++)
    grain(o, sr, 0.01 + rng.float() ** 1.3 * 0.26, 0.012, rng.range(700, 2500), 2.4, rng.range(0.4, 1.1), rng);
  mix(o, shape(band(sr, 0.3, 300, 1900, rng), sr, hump(0.3, 0.7)), sr, 0.04, 0.7);
  return drive(o, 1.6);
};

/** Waking with a jolt: a long breath in. */
export const gasp: Recipe = (sr, rng) => {
  const air = shape(
    hiss(sr, 0.8, rng),
    sr,
    curve([
      [0, 0],
      [0.34, 1],
      [0.52, 0.3],
      [0.8, 0],
    ]),
  );
  return normalize(formants(air, sr, { dur: 0.8, mouth: through(O, E, I), size: 1.08 }), -1);
};

/** Everything lets go. */
export const lastWord: Recipe = (sr, rng, v) => {
  const o = silence(sr, 1.6);
  const hz = v % 2 ? 188 : 150;
  const sigh = voice(
    sr,
    {
      dur: 1,
      pitch: u => hz * (1.12 - 0.5 * u),
      mouth: through(A, O, U),
      breath: 0.5,
      buzz: 6,
      drift: 0.02,
      uneven: 0.3,
      env: curve([
        [0, 0],
        [0.06, 1],
        [0.3, 0.6],
        [1, 0],
      ]),
      drive: 1.6,
    },
    rng,
  );
  mix(o, sigh, sr, 0, 0.9);
  for (const [t, f, g] of [
    [0.55, 128, 0.8],
    [0.78, 104, 1.1],
  ]) {
    sweep(o, sr, t, 0.12, f, f * 0.45, 0.06, g);
    mix(o, shape(band(sr, 0.14, 260, 1800, rng), sr, hump(0.14, 0.6)), sr, t, 0.8 * g);
  }
  return o;
};

/** Two murmured syllables: somebody is speaking, the words are on the screen. */
export const murmur: Recipe = (sr, rng, v) => {
  const o = silence(sr, 0.62);
  const hz = [118, 196, 138, 214, 104, 178][v % 6];
  const parts = 2 + (v % 2);
  let t = 0;
  for (let k = 0; k < parts; k++) {
    const dur = rng.range(0.13, 0.2);
    const one = voice(
      sr,
      {
        dur,
        pitch: u => hz * (1.06 - 0.1 * k - 0.08 * u),
        mouth: through(M, rng.pick([A, O, E, U]), M),
        breath: 0.12,
        buzz: 5,
        drift: 0.015,
        uneven: 0.1,
        size: hz > 160 ? 1.14 : 1,
        amps: [0, -10, -18, -24, -32],
        env: hump(1, 0.6),
        drive: 1.2,
      },
      rng,
    );
    mix(o, one, sr, t, 0.9 - 0.15 * k);
    t += dur * rng.range(0.85, 1.05);
  }
  return o;
};

/** Wood burning: a low lapping, a hiss on top of the tall flames, crackles. */
export const fireLoop: Recipe = (sr, rng) => {
  const len = 4;
  const n = Math.round(sr * len);
  const o = silence(sr, len);
  const flick = slowWave(rng, len, [3, 5, 8, 13]);
  const lap = svf(white(n, rng), sr, 'bp', 95, 0.9, true);
  const air = svf(svf(white(n, rng), sr, 'hp', 1000, 0.7, true), sr, 'lp', 5200, 0.6, true);
  for (let i = 0; i < n; i++) {
    const f = flick(i / sr);
    o[i] = lap[i] * (0.35 + 1.1 * f) + air[i] * 0.09 * f ** 3;
  }
  for (let i = 0; i < 15 * len; i++) {
    const big = rng.chance(0.12);
    grain(
      o,
      sr,
      rng.float() * len,
      rng.range(0.003, big ? 0.029 : 0.014),
      rng.range(1500, big ? 5000 : 7500),
      1,
      (big ? 1.5 : 0.55) * rng.range(0.4, 1),
      rng,
      true,
    );
  }
  return o;
};

/** The flamethrower while the trigger is held. */
export const flameLoop: Recipe = (sr, rng) => {
  const sway = slowWave(rng, 2, [5, 9, 14]);
  const o = svf(white(sr * 2, rng), sr, 'bp', 520, 0.6, true);
  const top = svf(white(sr * 2, rng), sr, 'hp', 1800, 0.7, true);
  for (let i = 0; i < o.length; i++) {
    const f = sway(i / sr);
    o[i] = o[i] * (0.7 + 0.9 * f) + top[i] * 0.16 * (0.5 + f);
  }
  return drive(normalize(o, -2), 2);
};

/** A bottle bursts and the ground is alight. */
export const ignite: Recipe = (sr, rng) => {
  const o = silence(sr, 1.3);
  for (let i = 0; i < 9; i++) modal(o, sr, rng.range(0, 0.09), [[rng.range(2200, 5200), 0.06, 0.24]]);
  const whoomp = svf(
    hiss(sr, 1.2, rng),
    sr,
    'lp',
    curve([
      [0, 500],
      [0.12, 2600],
      [1.2, 300],
    ]),
    0.9,
  );
  mix(
    o,
    shape(whoomp, sr, t => Math.min(1, t / 0.09) * Math.exp(-t / 0.28)),
    sr,
    0.02,
    1.8,
  );
  sweep(o, sr, 0.03, 0.4, 118, 48, 0.16, 1);
  for (let i = 0; i < 16; i++) grain(o, sr, 0.15 + rng.float(), 0.01, rng.range(1500, 6000), 1, 0.6, rng);
  return drive(o, 1.8);
};

export const explosion: Recipe = (sr, rng) => {
  const o = silence(sr, 2);
  for (let i = 0; i < 4; i++) grain(o, sr, i * rng.range(0.01, 0.028), 0.05, rng.range(900, 2600), 0.7, 1.4, rng);
  sweep(o, sr, 0, 0.7, 175, 34, 0.2, 1.4);
  const fireball = svf(
    hiss(sr, 2, rng),
    sr,
    'lp',
    curve([
      [0, 3800],
      [0.2, 900],
      [1.6, 160],
    ]),
    0.8,
  );
  mix(
    o,
    shape(fireball, sr, t => Math.min(1, t / 0.006) * Math.exp(-t / 0.36)),
    sr,
    0,
    1.4,
  );
  // Earth and splinters falling back.
  for (let i = 0; i < 40; i++) {
    const t = 0.25 + rng.float() ** 1.3 * 1.5;
    grain(o, sr, t, 0.006, rng.range(900, 3600), 1.8, 0.5 * Math.exp(-t * 1.5), rng);
  }
  return fade(drive(o, 3.2), sr, 0, 0.3);
};

/** Menu sounds are struck wood and tin, not beeps. */
const tap =
  (len: number, notes: readonly (readonly [number, number, number, number])[], tick = 0.25): Recipe =>
  (sr, rng) => {
    const o = silence(sr, len);
    for (const [t, hz, t60, a] of notes) modal(o, sr, t, [[hz, t60, a]]);
    if (tick) grain(o, sr, 0, 0.003, 2600, 1, tick, rng);
    return o;
  };

// Seconds, Hz, ring in seconds, loudness.
// prettier-ignore
export const uiMove = tap(0.05, [[0, 1150, 0.03, 0.5], [0, 2310, 0.018, 0.2]]);
// prettier-ignore
export const uiOk = tap(0.13, [[0, 780, 0.05, 0.5], [0.028, 1170, 0.08, 0.55], [0.028, 2340, 0.03, 0.15]]);
// prettier-ignore
export const uiBack = tap(0.12, [[0, 1170, 0.04, 0.45], [0.028, 780, 0.07, 0.5]]);
// prettier-ignore
export const uiError = tap(0.22, [[0, 466, 0.09, 0.6], [0, 932, 0.05, 0.4], [0.085, 415, 0.1, 0.6], [0.085, 830, 0.06, 0.45]]);

/** A page of the notebook. */
export const uiPage: Recipe = (sr, rng) => {
  const o = silence(sr, 0.22);
  const p = svf(
    hiss(sr, 0.2, rng),
    sr,
    'bp',
    curve([
      [0, 2300],
      [0.09, 4300],
      [0.2, 3000],
    ]),
    0.9,
  );
  mix(o, shape(p, sr, hump(0.2, 0.8)), sr);
  grain(o, sr, 0.17, 0.012, 1500, 1, 0.5, rng);
  return o;
};

/** The bag opens and closes: a strap and a flap. */
export const uiOpen: Recipe = (sr, rng) => {
  const o = silence(sr, 0.24);
  mix(o, shape(band(sr, 0.18, 600, 3800, rng), sr, hump(0.18, 0.7)), sr, 0, 0.8);
  modal(o, sr, 0.1, [
    [1320, 0.05, 0.22],
    [1980, 0.04, 0.12],
  ]);
  return o;
};
export const uiClose: Recipe = (sr, rng) => {
  const o = silence(sr, 0.2);
  mix(o, shape(band(sr, 0.13, 500, 2600, rng), sr, hump(0.13, 0.7)), sr, 0, 0.8);
  sweep(o, sr, 0.09, 0.05, 240, 120, 0.02, 0.6);
  modal(o, sr, 0.09, [[990, 0.04, 0.2]]);
  return o;
};
