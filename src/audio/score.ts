/** Notes on a clock: what the composer writes and the instruments read. */
import type { Rng } from '../core/rng.ts';
import { BAR, HOME, PICKING, pitch, read, USSAK, type Beat, type Scale } from './tunes.ts';

export type Tool = 'fiddle' | 'reed' | 'lute';

export interface Note {
  t: number;
  dur: number;
  hz: number;
  amp: number;
  from?: number;
  grace?: number;
  second?: number;
  attack?: number;
}

/** One instrument for the length of a section. */
export interface Phrase {
  tool: Tool;
  /** Seconds, without the ringing end. */
  len: number;
  loud: number;
  notes: Note[];
}

export interface Hit {
  t: number;
  heavy: boolean;
  amp: number;
}

export interface Section {
  len: number;
  phrases: Phrase[];
  hits: Hit[];
  /** Seconds of silence that follow. */
  rest: number;
}

/** The second string sounds a fourth below. */
export const FOURTH = 0.75;

/** Loudness of the parts, in LUFS like the table in bank.ts. */
export const LEVEL = {
  calm: -25,
  low: -27,
  cry: -28,
  lead: -22,
  drive: -28,
  drone: -31,
  dawn: -18,
  theme: -16.5,
  pick: -21.5,
  sting: -18,
  chime: -24,
} as const;

export interface Manner {
  amp: number;
  /** Share of its time a note really sounds. */
  hold: number;
  second?: number;
  attack?: number;
  /** Accents on the 2 + 2 + 3. */
  pulse?: boolean;
  slide?: boolean;
  /** How often a note gets a flick from above, 0..1. */
  grace?: number;
  /** Nothing sounds after this moment. */
  end?: number;
  rng?: Rng;
}

/** Lays a written line on the clock and turns steps into pitches. */
export function lay(
  out: Note[],
  line: readonly Beat[],
  at: number,
  unit: number,
  scale: Scale,
  base: number,
  k: Manner,
): void {
  let t = at;
  let from: number | undefined;
  let before = -1;
  for (const [step, n] of line) {
    const dur = Math.min(n * unit * k.hold, (k.end ?? Infinity) - t);
    if (step === null || dur <= 0) from = undefined;
    else {
      const hz = pitch(scale, step, base);
      const beat = Math.round((t - at) / unit) % 7;
      const loud = !k.pulse ? 1 : beat === 0 ? 1.3 : beat === 2 || beat === 4 ? 1.1 : 0.9;
      // A repeated note needs a flick from above, or it would be one long note.
      const flick = k.grace !== undefined && (step === before || (k.rng?.chance(k.grace * 0.4) ?? false));
      out.push({
        t,
        dur,
        hz,
        amp: k.amp * loud,
        from: k.slide ? from : undefined,
        second: k.second,
        attack: k.attack,
        grace: flick ? pitch(scale, step + 1, base) : undefined,
      });
      from = hz;
    }
    before = step ?? -1;
    t += n * unit;
  }
}

/** One bar of a drum pattern; the first of each group is the loudest. */
export function drumBar(out: Hit[], rng: Rng, pattern: string, bar: number, loud: number): void {
  for (let i = 0; i < pattern.length; i++) {
    const c = pattern[i];
    if (c === '.') continue;
    const accent = i % 7 === 0 ? 1 : i % 7 === 4 ? 0.86 : 0.62;
    const late = i === 0 ? 0 : rng.range(0, 0.008);
    const amp = loud * accent * (c === 'g' ? 0.4 : 1) * rng.range(0.92, 1);
    out.push({ t: (bar + i / 14) * BAR + late, heavy: c === 'd', amp });
  }
}

/** Broken chords on the low strings, the home bar in every second place. */
export function picking(rng: Rng, bars: number, bar: number): Note[] {
  const out: Note[] = [];
  let was = 0;
  for (let b = 0; b < bars; b++) {
    let k = 0;
    if (b % 2 === 1) {
      k = 1 + rng.int(PICKING.length - 1);
      if (k === was) k = 1 + (k % (PICKING.length - 1));
      was = k;
    }
    let t = b * bar;
    let first = true;
    for (const [step, n] of read(b === bars - 1 ? '1 5 8 r r r r' : PICKING[k])) {
      if (step !== null)
        out.push({
          t: t + rng.range(0, 0.014),
          dur: 2,
          hz: pitch(USSAK, step, HOME / 2),
          amp: first ? 0.7 : rng.range(0.32, 0.5),
        });
      first = false;
      t += (n * bar) / 7;
    }
  }
  return out;
}
