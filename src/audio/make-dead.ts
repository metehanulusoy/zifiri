/** Voices of the dead: the throats all of them share, then walker, runner and crawler. */
import type { Rng } from '../core/rng.ts';
import {
  band,
  curve,
  hiss,
  hump,
  lerp,
  mix,
  normalize,
  resonate,
  shape,
  silence,
  stickSlip,
  sweep,
  type Recipe,
  type Wave,
} from './dsp.ts';
import { formants, through, voice, VOWEL, type Vowel } from './vocal.ts';

const { a: A, o: O, u: U, e: E, i: I, m: M } = VOWEL;

export interface Throat {
  hz: number;
  size: number;
  breath: number;
  sub: number;
  rate: number;
  mouth: readonly Vowel[];
  dur: readonly [number, number];
  amps?: readonly number[];
}

/** A long complaint that rises, gives up and sinks. */
export function groan(sr: number, rng: Rng, p: Throat, v: number): Wave {
  const j = rng.range(0.9, 1.12);
  const peak = rng.range(0.3, 0.55);
  const rise = rng.range(1.12, 1.32);
  return voice(
    sr,
    {
      dur: rng.range(p.dur[0], p.dur[1]),
      pitch: u => p.hz * j * (u < peak ? lerp(0.9, rise, u / peak) : lerp(rise, 0.74, (u - peak) / (1 - peak))),
      mouth: through(...p.mouth),
      buzz: 7 + (v % 3) * 2,
      amps: p.amps,
      breath: p.breath,
      drift: 0.05,
      uneven: 0.4,
      sub: p.sub,
      size: p.size * rng.range(0.95, 1.05),
      rattle: { rate: p.rate * j, depth: 0.5 },
      env: curve([
        [0, 0],
        [0.14, 0.75],
        [peak, 1],
        [0.78, 0.55],
        [1, 0],
      ]),
      drive: 2.6,
    },
    rng,
  );
}

/** Short and hard: the arm is already moving. */
export function snarl(sr: number, rng: Rng, hz: number, size: number, dur: number, breath = 0.42): Wave {
  const j = rng.range(0.9, 1.15);
  return voice(
    sr,
    {
      dur: dur * rng.range(0.85, 1.2),
      pitch: u => hz * j * (1 + 0.5 * Math.sin(u * Math.PI)),
      mouth: [
        [0, E],
        [0.3, A],
        [1, O],
      ],
      buzz: 6,
      breath,
      drift: 0.08,
      uneven: 0.5,
      sub: 0.5,
      size,
      rattle: { rate: 46, depth: 0.65 },
      env: curve([
        [0, 0],
        [0.06, 1],
        [0.5, 0.8],
        [1, 0],
      ]),
      drive: 4,
    },
    rng,
  );
}

/** The last breath leaves with a rattle. */
export function lastBreath(sr: number, rng: Rng, hz: number, size: number, dur: number, breath = 0.4): Wave {
  const j = rng.range(0.9, 1.12);
  return voice(
    sr,
    {
      dur: dur * rng.range(0.85, 1.18),
      pitch: u => hz * j * (1 - 0.55 * u),
      mouth: through(A, O, U),
      buzz: 8,
      breath,
      drift: 0.06,
      uneven: 0.6,
      sub: 0.55,
      size,
      rattle: { rate: 28, depth: 0.7, wild: 1.6 },
      env: curve([
        [0, 0],
        [0.04, 1],
        [0.35, 0.65],
        [1, 0],
      ]),
      drive: 3,
    },
    rng,
  );
}

const SHAMBLER: Throat = {
  hz: 82,
  size: 0.95,
  breath: 0.24,
  sub: 0.45,
  rate: 24,
  mouth: [U, O, A, O],
  dur: [1.1, 1.7],
};
const HOLLOW: Throat = {
  hz: 118,
  size: 1.1,
  breath: 0.34,
  sub: 0.25,
  rate: 31,
  mouth: [O, A, E, U],
  dur: [0.9, 1.4],
};

/** Even takes come from a big chest, odd ones from a thin one. */
export const walkerIdle: Recipe = (sr, rng, v) => groan(sr, rng, v % 2 ? HOLLOW : SHAMBLER, v >> 1);
export const walkerHit: Recipe = (sr, rng, v) => snarl(sr, rng, v % 2 ? 188 : 146, v % 2 ? 1.1 : 1, 0.5);
export const walkerDie: Recipe = (sr, rng, v) => lastBreath(sr, rng, v % 2 ? 158 : 122, v % 2 ? 1.08 : 0.94, 0.9);

/** In and out, never enough air. */
export const runnerIdle: Recipe = (sr, rng) => {
  const o = silence(sr, 1.05);
  const j = rng.range(0.92, 1.1);
  const beat = rng.range(0.29, 0.33);
  for (let k = 0; k < 3; k++) {
    const t = k * beat;
    const n = Math.round(sr * 0.13);
    const air = hiss(sr, 0.13, rng);
    for (let i = 0; i < n; i++) air[i] *= Math.sin((i / n) * Math.PI) ** 0.8;
    mix(o, normalize(formants(air, sr, { dur: 0.13, mouth: through(E, I), size: 1.05 }), -9), sr, t);
    const out = voice(
      sr,
      {
        dur: 0.17,
        pitch: u => 176 * j * (1.1 - 0.3 * u),
        mouth: through(A, E),
        breath: 0.66,
        buzz: 6,
        uneven: 0.5,
        drift: 0.06,
        sub: 0.3,
        size: 1.06,
        rattle: { rate: 52, depth: 0.5 },
        env: hump(1, 0.6),
        drive: 2.4,
      },
      rng,
    );
    mix(o, out, sr, t + 0.135, 0.7 + 0.15 * k);
  }
  return o;
};
export const runnerHit: Recipe = (sr, rng) => snarl(sr, rng, 252, 1.12, 0.34, 0.36);
export const runnerDie: Recipe = (sr, rng) => lastBreath(sr, rng, 226, 1.1, 0.62, 0.5);

/** Nails and a belt buckle dragged over the ground, a wheeze behind it. */
export const crawlerIdle: Recipe = (sr, rng) => {
  const len = rng.range(0.85, 1.15);
  const o = silence(sr, len);
  const pull = curve([
    [0, 0],
    [0.12, 0.7],
    [len * 0.45, 1],
    [len * 0.72, 0.3],
    [len, 0],
  ]);
  const nails = stickSlip(sr, len, t => 0.0072 - 0.0024 * pull(t), pull, rng, 0.45);
  mix(
    o,
    resonate(nails, sr, [
      [620, 3, 3.4],
      [1340, 4, 3.2],
      [2450, 4, 2.2],
    ]),
    sr,
  );
  mix(o, shape(band(sr, len, 260, 2100, rng), sr, pull), sr, 0, 0.4);
  const wheeze = voice(
    sr,
    {
      dur: len * 0.7,
      pitch: u => 98 - 18 * u,
      mouth: through(M, U, O),
      breath: 0.72,
      buzz: 10,
      uneven: 0.7,
      creak: 0.3,
      sub: 0.6,
      size: 1.02,
      rattle: { rate: 21, depth: 0.7 },
      env: hump(1),
    },
    rng,
  );
  mix(o, wheeze, sr, len * 0.22, 0.42);
  return o;
};
export const crawlerHit: Recipe = (sr, rng) => snarl(sr, rng, 118, 1.18, 0.42, 0.62);
export const crawlerDie: Recipe = (sr, rng) => lastBreath(sr, rng, 104, 1.1, 0.7, 0.66);

/** Bubbles rising through something thick. */
export function bubbles(
  o: Wave,
  sr: number,
  from: number,
  to: number,
  count: number,
  lo: number,
  hi: number,
  amp: number,
  rng: Rng,
): void {
  for (let i = 0; i < count; i++) {
    const f = rng.range(lo, hi);
    sweep(
      o,
      sr,
      rng.range(from, to),
      0.05,
      f,
      f * rng.range(1.3, 1.9),
      rng.range(0.01, 0.022),
      amp * rng.range(0.4, 1),
    );
  }
}

/** Asleep on their feet: a slow rattle in the chest. Good to hear before opening a door. */
export const sleeper: Recipe = (sr, rng) => {
  const dur = rng.range(1.5, 1.9);
  return voice(
    sr,
    {
      dur,
      pitch: u => 71 * (1 - 0.12 * u),
      mouth: through(M, U, M),
      breath: 0.68,
      buzz: 12,
      drift: 0.04,
      uneven: 0.7,
      creak: 0.35,
      sub: 0.4,
      size: 0.95,
      rattle: { rate: 13, depth: 0.75, wild: 1.5 },
      env: curve([
        [0, 0],
        [0.3, 1],
        [0.5, 0.25],
        [0.62, 0.7],
        [1, 0],
      ]),
    },
    rng,
  );
};

/** Something made a noise over there: the voice goes up like a question. */
export const wonder: Recipe = (sr, rng) => {
  const j = rng.range(0.93, 1.08);
  return voice(
    sr,
    {
      dur: rng.range(0.5, 0.66),
      pitch: u => 96 * j * (0.92 + 0.62 * u * u),
      mouth: through(M, U, O, E),
      breath: 0.32,
      buzz: 8,
      drift: 0.04,
      uneven: 0.35,
      sub: 0.35,
      amps: [-2, -5, -8, -12, -20],
      rattle: { rate: 27, depth: 0.45 },
      env: curve([
        [0, 0],
        [0.2, 0.7],
        [0.8, 1],
        [1, 0],
      ]),
      drive: 2.4,
    },
    rng,
  );
};

/** It has seen you. */
export const spotted: Recipe = (sr, rng) => {
  const j = rng.range(0.93, 1.1);
  return voice(
    sr,
    {
      dur: rng.range(0.62, 0.8),
      pitch: u => 116 * j * (u < 0.35 ? lerp(0.9, 1.75, u / 0.35) : lerp(1.75, 1.2, (u - 0.35) / 0.65)),
      mouth: through(O, E, A, O),
      breath: 0.36,
      buzz: 6,
      drift: 0.06,
      uneven: 0.45,
      sub: 0.45,
      rattle: { rate: 41, depth: 0.6 },
      env: curve([
        [0, 0],
        [0.1, 1],
        [0.6, 0.85],
        [1, 0],
      ]),
      drive: 3.4,
    },
    rng,
  );
};

/** Reeling: the pitch has lost its balance too. */
export const dazed: Recipe = (sr, rng) => {
  const j = rng.range(0.93, 1.1);
  const roll = rng.range(2.2, 2.9);
  return voice(
    sr,
    {
      dur: 0.95,
      pitch: u => 104 * j * (1 + 0.22 * Math.sin(u * Math.PI * 2 * roll)) * (1 - 0.2 * u),
      mouth: through(A, U, O, U, M),
      breath: 0.34,
      buzz: 8,
      drift: 0.07,
      uneven: 0.4,
      sub: 0.4,
      rattle: { rate: 15, depth: 0.5 },
      env: hump(1, 0.5),
      drive: 2.2,
    },
    rng,
  );
};

/** The arm goes back: a third of a second to get out of the way, so it starts at once and climbs. */
export const lunge: Recipe = (sr, rng, v) => {
  const o = silence(sr, 0.4);
  mix(o, normalize(snarl(sr, rng, 128 + 9 * (v % 3), 1, 0.3, 0.5), -3), sr, 0, 1);
  mix(o, shape(band(sr, 0.22, 500, 2600, rng, 0.8), sr, hump(0.22)), sr, 0.1, 0.5);
  return o;
};
