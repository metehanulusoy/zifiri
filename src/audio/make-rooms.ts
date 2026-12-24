/** Two echoes, made and not recorded: the inside of a small house, and the valley around the town. */
import { Rng } from '../core/rng.ts';
import { silence, svf, white, type Wave } from './dsp.ts';

export type Room = 'house' | 'valley';
export type Stereo = [Wave, Wave];

/** Both ears together carry the energy of one, so the send alone decides how much is heard. */
function even(pair: Stereo): Stereo {
  let sum = 0;
  for (const x of pair) for (const v of x) sum += v * v;
  const g = 1 / Math.sqrt(sum / 2 || 1);
  for (const x of pair) for (let i = 0; i < x.length; i++) x[i] *= g;
  return pair;
}

/** Plaster, wood and curtains: a handful of first echoes, gone after a third of a second. */
function house(sr: number): Stereo {
  const side = (ear: number): Wave => {
    const rng = new Rng(ear, 'house');
    const o = silence(sr, 0.45);
    for (const ms of [3.1, 5.3, 7.9, 11.2, 14.9, 19.6]) {
      const at = Math.round(((ms * rng.range(0.9, 1.1)) / 1000) * sr);
      o[at] += (rng.chance(0.5) ? 1 : -1) * 0.9 * Math.exp(-ms / 13);
    }
    const tail = white(o.length, rng);
    for (let i = 0; i < o.length; i++) {
      const t = i / sr;
      o[i] += tail[i] * 0.11 * Math.min(1, t / 0.012) * Math.exp(-t / 0.055);
    }
    return svf(
      svf(o, sr, 'lp', t => 6500 * Math.exp(-t * 3.2) + 900, 0.6),
      sr,
      'hp',
      140,
      0.7,
    );
  };
  return even([side(1), side(2)]);
}

/** The near trees scatter at once; the slopes answer later, one after the other, each time darker. */
const SLOPES = [
  // seconds, strength, spread, side
  [0.31, 0.5, 0.05, -0.7],
  [0.47, 0.42, 0.06, 0.8],
  [0.72, 0.34, 0.08, -0.4],
  [1.05, 0.24, 0.12, 0.6],
  [1.5, 0.15, 0.17, -0.8],
] as const;

function valley(sr: number): Stereo {
  const side = (ear: number): Wave => {
    const rng = new Rng(ear, 'valley');
    const n = white(Math.round(sr * 2.2), rng);
    for (let i = 0; i < n.length; i++) {
      const t = i / sr;
      let e = 0.5 * Math.min(1, t / 0.02) * Math.exp(-t / 0.11) + 0.05 * Math.exp(-t / 0.6);
      for (const [from, strength, spread, where] of SLOPES) {
        if (t < from) continue;
        const near = ear === 1 ? 1 - Math.max(0, where) * 0.8 : 1 + Math.min(0, where) * 0.8;
        const u = (t - from) / spread;
        e += strength * near * u * Math.exp(1 - 2.2 * u);
      }
      n[i] *= e * Math.min(1, (n.length - i) / (0.2 * sr));
    }
    return svf(
      svf(n, sr, 'lp', t => 700 + 3600 * Math.exp(-t * 2.6), 0.6),
      sr,
      'hp',
      160,
      0.7,
    );
  };
  return even([side(1), side(2)]);
}

export const impulse = (room: Room, sr: number): Stereo => (room === 'house' ? house(sr) : valley(sr));
