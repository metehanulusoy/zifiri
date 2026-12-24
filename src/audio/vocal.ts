/** Throats: a pulse train and some breath sent through five resonances. Zombies, people, dogs and crows. */
import type { Rng } from '../core/rng.ts';
import {
  clamp,
  curve,
  db,
  drive,
  fade,
  mix,
  normalize,
  removeDc,
  svf,
  TAU,
  white,
  type Curve,
  type Wave,
} from './dsp.ts';

/** The first five resonances of a mouth shape, in Hz. */
export type Vowel = readonly [number, number, number, number, number];

// prettier-ignore
export const VOWEL = {
  a: [600, 1040, 2250, 2450, 2750],
  o: [400,  750, 2400, 2600, 2900],
  u: [350,  600, 2400, 2675, 2950],
  e: [400, 1620, 2400, 2800, 3100],
  i: [270, 2100, 2900, 3400, 4100],
  /** Lips closed: humming through the nose. */
  m: [250, 1000, 2100, 2700, 3300],
} as const satisfies Record<string, Vowel>;

export interface VoiceDef {
  dur: number;
  /** Pitch in Hz over 0..1 of the length. */
  pitch: Curve;
  /** Mouth shapes over 0..1. */
  mouth: readonly (readonly [number, Vowel])[];
  /** Loudness over 0..1. */
  env: Curve;
  /** Sharpness of the pulses: 3 is a soft hum, 12 a hard buzz. */
  buzz?: number;
  /** Share of breath in the source. */
  breath?: number;
  /** Slow wandering of the pitch, and how uneven neighbouring pulses are in strength and in length. */
  drift?: number;
  uneven?: number;
  creak?: number;
  /** Every second pulse is this much weaker, which sounds like a second, deeper throat. */
  sub?: number;
  /** Size of the throat: 1 a man, below 1 something bigger. */
  size?: number;
  /** Rattle: loudness trembling at a rate, with a depth and some disorder. */
  rattle?: { rate: number; depth: number; wild?: number };
  /** Loudness of the five resonances in dB and their widths in Hz. */
  amps?: readonly number[];
  widths?: readonly number[];
  drive?: number;
}

const AMPS = [0, -7, -9, -12, -20] as const;
const WIDTHS = [60, 70, 110, 120, 130] as const;

export function voice(sr: number, o: VoiceDef, rng: Rng): Wave {
  const n = Math.round(o.dur * sr);
  const src = new Float32Array(n);
  const buzz = o.buzz ?? 9;
  const breath = o.breath ?? 0.2;
  const drift = (o.drift ?? 0.02) * 0.6;
  const uneven = o.uneven ?? 0.15;
  const creak = o.creak ?? 0;
  const sub = 1 - (o.sub ?? 0);
  const { rate = 0, depth = 0, wild = 1 } = o.rattle ?? {};
  let ph = 0;
  let walk = 0;
  let odd = false;
  let strength = 1;
  let stretch = 1;
  let turn = rng.float() * TAU;
  let stray = 0;
  let base = o.pitch(0);
  let env = o.env(0);
  let climb = 0;
  for (let i = 0; i < n; i++) {
    if ((i & 31) === 0) {
      const u = i / n;
      walk = walk * 0.96 + (rng.float() * 2 - 1) * drift;
      base = o.pitch(u) * (1 + walk);
      env = o.env(u);
      climb = (o.env(Math.min(1, u + 32 / n)) - env) / 32;
    }
    env += climb;
    ph += (base * stretch) / sr;
    if (ph >= 1) {
      ph -= 1;
      odd = !odd;
      strength = 1 - rng.float() * uneven;
      stretch = creak > 0 ? 1 + (rng.float() * 2 - 1) * creak : 1;
    }
    const s = Math.sin(Math.PI * ph) * buzz;
    const pulse = 1 / (1 + s * s);
    const air = rng.float() * 2 - 1;
    let v = (pulse * 2 - 0.35) * strength * (odd ? sub : 1) * (1 - breath) + air * breath * (0.35 + pulse);
    if (depth > 0) {
      turn += (TAU * rate) / sr;
      stray = stray * 0.995 + (rng.float() * 2 - 1) * 0.07 * wild;
      v *= 1 - depth * (0.5 + 0.5 * Math.sin(turn + stray));
    }
    src[i] = v * env;
  }
  const out = formants(src, sr, o);
  removeDc(out);
  normalize(out, 0);
  drive(out, o.drive ?? 2);
  return fade(out, sr, 0.004, 0.03);
}

/** Sends any source through a moving mouth. */
export function formants(
  src: Wave,
  sr: number,
  o: Pick<VoiceDef, 'dur' | 'mouth' | 'size' | 'amps' | 'widths'>,
): Wave {
  const out = new Float32Array(src.length);
  const size = o.size ?? 1;
  const amps = o.amps ?? AMPS;
  const widths = o.widths ?? WIDTHS;
  for (let k = 0; k < 5; k++) {
    const mid = o.mouth[0][1][k] * size;
    if (mid > sr * 0.45) continue;
    const path = curve(o.mouth.map(([u, v]) => [u * o.dur, v[k] * size] as const));
    mix(out, svf(src, sr, 'bp', path, clamp(mid / (widths[k] * 1.6), 1.2, 30)), sr, 0, db(amps[k]));
  }
  return out;
}

/** Whisper: breath only, no pitch at all. */
export function whisper(sr: number, o: Pick<VoiceDef, 'dur' | 'mouth' | 'size' | 'amps' | 'env'>, rng: Rng): Wave {
  const n = Math.round(o.dur * sr);
  const src = white(n, rng);
  for (let i = 0; i < n; i++) src[i] *= o.env(i / n);
  const out = formants(src, sr, { ...o, widths: [110, 130, 180, 220, 260] });
  return fade(normalize(removeDc(out), -1), sr, 0.01, 0.04);
}

/** Several mouth shapes spread evenly over the length. */
export function through(...vowels: Vowel[]): readonly (readonly [number, Vowel])[] {
  return vowels.map((v, i) => [vowels.length === 1 ? 0 : i / (vowels.length - 1), v] as const);
}
