/** Voices of the dead: the shade, the shepherd, and the murmur of all of them far away. */
import {
  band,
  clamp,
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
  resample,
  reverse,
  shape,
  silence,
  svf,
  sweep,
  type Recipe,
} from './dsp.ts';
import { giantIdle, giantStep, roar } from './make-beasts.ts';
import { lastBreath, snarl, walkerIdle } from './make-dead.ts';
import { hitStone } from './make-hits.ts';
import { through, voice, VOWEL, whisper } from './vocal.ts';

const { a: A, o: O, u: U, e: E, m: M } = VOWEL;

/** Breath shaped like speech, with no word in it. Some of it runs backwards. */
export const shadeIdle: Recipe = (sr, rng, v) => {
  const o = silence(sr, 1.5);
  const parts = 3 + (v % 3);
  let t = 0;
  for (let k = 0; k < parts; k++) {
    const dur = rng.range(0.16, 0.34);
    const shapes = [rng.pick([A, O, E]), rng.pick([U, E, M])];
    const w = whisper(sr, { dur, mouth: through(...shapes), size: 1.12, env: hump(1, 0.7) }, rng);
    mix(o, rng.chance(0.5) ? reverse(w) : w, sr, t, rng.range(0.5, 0.9));
    if (rng.chance(0.6)) {
      const s = svf(hiss(sr, 0.12, rng), sr, 'bp', rng.chance(0.5) ? 5200 : 3100, 2.4);
      mix(o, shape(s, sr, hump(0.12)), sr, t + dur * 0.8, 0.5);
    }
    t += dur * rng.range(0.7, 0.95);
  }
  // Cold air standing behind the voice.
  mix(o, shape(svf(hiss(sr, 1.4, rng), sr, 'bp', 620, 5), sr, hump(1.4)), sr, 0, 0.35);
  return o;
};
export const shadeHit: Recipe = (sr, rng) => {
  const len = 0.42;
  const w = whisper(sr, { dur: len, mouth: through(E, A), size: 1.15, env: u => clamp(u * 1.4, 0, 1) ** 2 }, rng);
  const o = silence(sr, 0.5);
  mix(o, w, sr, 0, 1);
  mix(o, decay(svf(hiss(sr, 0.1, rng), sr, 'hp', 2600), sr, 0.02), sr, len, 0.7);
  return o;
};
export const shadeDie: Recipe = (sr, rng) => {
  const w = whisper(
    sr,
    {
      dur: 1.1,
      mouth: through(A, O, U),
      size: 1.05,
      env: curve([
        [0, 0],
        [0.05, 1],
        [0.4, 0.5],
        [1, 0],
      ]),
    },
    rng,
  );
  mix(w, resample(reverse(w), 1.4), sr, 0.2, 0.4);
  return w;
};

/** His calling card: a dull, hand-beaten bell. The partials rub against each other. */
export const bell: Recipe = (sr, rng) => {
  const o = silence(sr, 1.3);
  const b = 612 * rng.range(0.99, 1.01);
  modal(
    o,
    sr,
    0,
    [
      [b, 1.1, 0.5],
      [b * 1.012, 0.9, 0.3],
      [b * 1.52, 0.7, 0.42],
      [b * 2.31, 0.5, 0.3],
      [b * 3.42, 0.3, 0.2],
      [b * 5.1, 0.16, 0.12],
    ],
    0.7,
  );
  grain(o, sr, 0, 0.005, 2400, 1, 0.5, rng);
  return o;
};

/** Iron tip of a long staff. */
export const staff: Recipe = (sr, rng, v) => {
  const o = silence(sr, 0.5);
  modal(o, sr, 0, [
    [146, 0.2, 0.6],
    [322, 0.14, 0.5],
    [688, 0.1, 0.55],
    [2210, 0.12, 0.34],
    [3470, 0.08, 0.2],
  ]);
  mix(o, hitStone(sr, rng, v), sr, 0, 0.8);
  sweep(o, sr, 0, 0.12, 110, 46, 0.07, 0.5);
  return drive(o, 1.5);
};

/** Low and calm, two throats a fifth apart. He is not hunting, he is herding. */
export const shepherdIdle: Recipe = (sr, rng) => {
  const len = rng.range(1.9, 2.4);
  const o = silence(sr, len);
  for (const [hz, g] of [
    [62, 0.8],
    [93, 0.45],
  ])
    mix(
      o,
      voice(
        sr,
        {
          dur: len,
          pitch: u => hz * (1 + 0.12 * Math.sin(u * Math.PI) - 0.08 * u),
          mouth: through(M, U, O, A, O, M),
          breath: 0.2,
          buzz: 10,
          drift: 0.02,
          uneven: 0.25,
          sub: 0.3,
          size: 0.74,
          // The overtones of so deep a throat are all that a phone can play.
          amps: [-6, -3, -4, -10, -20],
          rattle: { rate: 5.5, depth: 0.25 },
          env: hump(1, 0.5),
          drive: 2.4,
        },
        rng,
      ),
      sr,
      0,
      g,
    );
  return o;
};

/** Two seconds of air going in, and the bell trembling with it. */
export const roarDraw: Recipe = (sr, rng, v) => {
  const len = 2;
  const o = silence(sr, len);
  const air = svf(
    hiss(sr, len, rng),
    sr,
    'bp',
    curve([
      [0, 240],
      [len, 980],
    ]),
    2.2,
  );
  mix(
    o,
    shape(air, sr, t => (t / len) ** 1.6),
    sr,
    0,
    1.6,
  );
  mix(o, reverse(roar(sr, rng, 60, 0.74, 1.8)), sr, 0.15, 0.34);
  const ring = bell(sr, rng, v);
  for (let t = 0.2; t < 1.8; t += lerp(0.3, 0.1, t / 1.8)) mix(o, ring, sr, t, 0.1 + 0.16 * t);
  return fade(o, sr, 0.03, 0.02);
};

/** Three throats at once. Every fuse in the base answers. */
export const shepherdRoar: Recipe = (sr, rng) => {
  const len = 2.6;
  const o = silence(sr, len + 0.2);
  for (const [hz, g, t] of [
    [58, 1, 0],
    [87, 0.75, 0.03],
    [118, 0.5, 0.06],
  ])
    mix(o, roar(sr, rng, hz, 0.72, len), sr, t, g);
  sweep(o, sr, 0, 1.4, 74, 36, 0.5, 0.7);
  mix(o, shape(band(sr, len, 300, 2600, rng), sr, hump(len, 0.5)), sr, 0, 0.3);
  return drive(o, 2.4);
};
export const shepherdHit: Recipe = (sr, rng, v) => {
  const o = silence(sr, 0.9);
  mix(o, snarl(sr, rng, 74, 0.74, 0.7, 0.4), sr, 0, 0.9);
  mix(o, staff(sr, rng, v), sr, 0.16, 0.7);
  return o;
};
export const shepherdDie: Recipe = (sr, rng, v) => {
  const o = silence(sr, 3.4);
  mix(o, lastBreath(sr, rng, 70, 0.72, 2.4), sr, 0, 0.9);
  mix(o, giantStep(sr, rng, v), sr, 1.7, 1);
  mix(o, bell(sr, rng, v), sr, 1.8, 0.8);
  mix(o, bell(sr, rng, v), sr, 2.15, 0.4);
  return o;
};

/** Many throats far away: pitched copies of a few groans folded into one endless loop. */
export const hordeMurmur: Recipe = (sr, rng) => {
  const len = 6;
  const o = silence(sr, len);
  const some = [0, 1, 2, 3, 4].map(v => (v === 4 ? giantIdle(16000, rng, v) : walkerIdle(16000, rng, v)));
  for (let i = 0; i < 40; i++)
    mix(
      o,
      resample(some[i % 5], (16000 / sr) * rng.range(0.78, 1.18)),
      sr,
      rng.float() * len,
      rng.range(0.3, 1),
      true,
    );
  return svf(o, sr, 'lp', 1500, 0.6, true);
};
