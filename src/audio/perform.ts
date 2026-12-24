/** Plays a phrase into numbers: the instruments, their wooden bodies, and the level the score asks for. */
import { Rng } from '../core/rng.ts';
import { blep, clamp, db, drive, fade, mix, normalize, silence, slowWave, svf, white, type Wave } from './dsp.ts';
import { finish } from './bake.ts';
import { hall } from './hall.ts';
import { loudness } from './loud.ts';
import { bow, drumHeavy, drumThin, fiddleBody, luteBody, pluck, reed, reedBody } from './play-strings.ts';
import { LEVEL, type Hit, type Phrase } from './score.ts';
import { HICAZ, HOME, pitch } from './tunes.ts';

export const MUSIC_RATE = 24000;
/** Seconds the wood goes on ringing after the last note. */
export const TAIL = 1.3;
/** A full stroke of the big drum lands at about -21 LUFS. */
const DRUM = db(-8);

export interface Played {
  pcm: Wave;
  gain: number;
}

export function perform(p: Phrase, seed: number, sr = MUSIC_RATE): Played {
  const rng = new Rng(seed, 'hand');
  const raw = silence(sr, p.len + TAIL);
  for (const n of p.notes) {
    const at = Math.max(0, n.t + rng.range(-0.006, 0.006));
    if (p.tool === 'fiddle') bow(raw, sr, at, n.dur, n.hz, n.amp, rng, n);
    else if (p.tool === 'reed') reed(raw, sr, n.t, n.dur, n.hz, n.amp, n);
    else pluck(raw, sr, at, n.hz, n.amp, rng, clamp(n.dur * 1.6, 0.7, 3.2));
  }
  const body = p.tool === 'fiddle' ? fiddleBody : p.tool === 'reed' ? reedBody : luteBody;
  const wood = normalize(body(raw, sr), -3);
  // A little bending keeps the peaks of the bow in line.
  if (p.tool === 'fiddle') drive(wood, 1.4);
  const pcm = svf(wood, sr, 'hp', 30);
  hall(pcm, sr, p.tool === 'reed' ? 0.4 : 0.55, 1.1);
  fade(pcm, sr, 0.003, 0.4);
  return { pcm, gain: db(p.loud - loudness(pcm, sr)) };
}

/** Eight seconds of low reeds under everything, without a seam. The dark one leans on the second step. */
export function drone(dark: boolean, sr = MUSIC_RATE): Played {
  const len = 8;
  const rng = new Rng(dark ? 77 : 78, 'drone');
  const x = silence(sr, len);
  const whole = (f: number): number => Math.round(f * len) / len;
  const saw = (f: number, g: number, env?: (t: number) => number): void => {
    let p = rng.float();
    for (let i = 0; i < x.length; i++) {
      p += f / sr;
      if (p >= 1) p -= 1;
      x[i] += g * (env ? env(i / sr) : 1) * (2 * p - 1 - blep(p, f / sr));
    }
  };
  saw(HOME / 2, 0.7);
  saw(HOME / 2 + 0.25, 0.5);
  saw(HOME, 0.8);
  saw(HOME + 0.5, 0.6);
  saw(whole(HOME * 1.5), 0.28);
  if (dark) {
    const sway = slowWave(rng, len, [1, 3]);
    saw(whole(pitch(HICAZ, 2, HOME)), 0.75, t => sway(t) ** 2);
  }
  const open = slowWave(rng, len, [1, 2, 5]);
  const y = svf(x, sr, 'lp', t => 420 + 900 * open(t), 0.9, true);
  const air = svf(white(x.length, rng), sr, 'bp', t => 500 + 500 * open(t), 1.2, true);
  for (let i = 0; i < y.length; i++) y[i] += air[i] * 0.35;
  const pcm = finish(y, sr, true);
  return { pcm, gain: db(LEVEL.drone - loudness(pcm, sr, true)) };
}

const TAKES = 5;
const drums: Record<'heavy' | 'thin', Wave[]> = { heavy: [], thin: [] };

/** Takes of the two strokes, made on first use. */
function stroke(heavy: boolean, k: number, sr: number): Wave {
  const list = drums[heavy ? 'heavy' : 'thin'];
  return (list[k] ??= finish(
    heavy ? drumHeavy(sr, new Rng(k, 'heavy')) : drumThin(sr, new Rng(k, 'thin')),
    sr,
    false,
  ));
}

/** The drum part of a section. Its loudness comes from the score: a soft hit stays soft. */
export function beat(hits: readonly Hit[], len: number, seed: number, sr = MUSIC_RATE): Played {
  const rng = new Rng(seed, 'drummer');
  const pcm = silence(sr, len + TAIL);
  let was = 0;
  for (const h of hits) {
    // Never the same take twice running, or the ear hears a machine.
    was = (was + 1 + rng.int(TAKES - 1)) % TAKES;
    mix(pcm, stroke(h.heavy, was, sr), sr, h.t, h.amp * (h.heavy ? 1 : 0.8));
  }
  fade(pcm, sr, 0, 0.05);
  return { pcm, gain: DRUM };
}
