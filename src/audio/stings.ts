/** Short answers to what just happened, and the four endings. They do not wait for a bar line. */
import { Rng } from '../core/rng.ts';
import { FOURTH, lay, LEVEL, picking, type Hit, type Note, type Phrase, type Section } from './score.ts';
import { HICAZ, HOME, pitch, read, THEME, THEME_B, USSAK } from './tunes.ts';

export type Sting = 'wave' | 'red' | 'won' | 'death' | 'level' | 'quest' | 'award';
export const STINGS: readonly Sting[] = ['wave', 'red', 'won', 'death', 'level', 'quest', 'award'];

const dark = (step: number): number => pitch(HICAZ, step, HOME);
const soft = (step: number, base = HOME): number => pitch(USSAK, step, base);
/** Alone, without a bed under it, the drum may be hit harder. */
const heavy = (t: number, amp: number): Hit => ({ t, heavy: true, amp: amp * 1.7 });

function fiddle(len: number, notes: Note[], hits: Hit[]): Section {
  return { len, phrases: [{ tool: 'fiddle', len, loud: LEVEL.sting, notes }], hits, rest: 0 };
}

/** A few plucked steps, quick enough to be over before anybody listens. */
function lute(steps: readonly number[], gap: number): Section {
  const len = steps.length * gap + 1.4;
  const notes = steps.map((s, i) => ({ t: 0.01 + i * gap, dur: 1.4, hz: soft(s, HOME * 2), amp: 0.5 + 0.06 * i }));
  return { len, phrases: [{ tool: 'lute', len, loud: LEVEL.chime, notes }], hits: [], rest: 0 };
}

const CLIMB = [
  [3, 0, 0.27],
  [4, 0.28, 0.27],
  [5, 0.56, 0.29],
  [8, 0.86, 1.5],
] as const;
const FALL = [
  [4, 0, 0.55],
  [3, 0.55, 0.6],
  [2, 1.15, 0.8],
  [1, 1.95, 1.7],
] as const;

export function sting(kind: Sting): Section {
  switch (kind) {
    case 'wave':
      return fiddle(
        1.4,
        [{ t: 0.02, dur: 1.1, hz: dark(2), amp: 0.7, from: HOME * 0.9, second: 2, attack: 0.02 }],
        [heavy(0, 1), heavy(0.143, 0.7)],
      );
    case 'red':
      return fiddle(
        5.4,
        [
          { t: 0.1, dur: 1.5, hz: dark(1), amp: 0.6, second: 2, attack: 0.3 },
          { t: 1.6, dur: 1.4, hz: dark(2), amp: 0.7, from: dark(1), second: 2, attack: 0.1 },
          { t: 3, dur: 2.2, hz: dark(1), amp: 0.6, from: dark(2), second: 2, attack: 0.1 },
        ],
        [heavy(0, 0.8), heavy(1.6, 0.9), heavy(1.76, 0.5), heavy(3, 1)],
      );
    case 'won':
      return fiddle(
        2.6,
        CLIMB.map(([s, t, dur], i) => ({
          t,
          dur,
          hz: soft(s, HOME * 2),
          amp: 0.5 + 0.05 * i,
          from: i > 0 ? soft(s - 1, HOME * 2) : undefined,
          second: i === 3 ? FOURTH : undefined,
          attack: 0.03,
        })),
        [heavy(0, 0.7), heavy(0.86, 0.9)],
      );
    case 'death':
      return fiddle(
        4,
        FALL.map(([s, t, dur]) => ({ t, dur, hz: soft(s), amp: 0.6, from: soft(s + 1), second: 2, attack: 0.06 })),
        [heavy(1.95, 0.6)],
      );
    case 'level':
      return lute([1, 5, 8], 0.11);
    case 'quest':
      return lute([5, 8], 0.16);
    case 'award':
      return lute([5, 8, 9, 12], 0.1);
  }
}

/** The theme in four lights: 0 taken away together, 1 healed, 2 the whole town awake, 3 alone on the road. */
export function ending(kind: number): Section {
  const rng = new Rng(kind, 'music:ending');
  const bar = kind === 3 ? 4.6 : 3.6;
  const bars = kind === 2 ? 16 : 8;
  const len = bars * bar;
  const lead: Note[] = [];
  lay(lead, read(kind === 2 ? `${THEME} | ${THEME_B}` : THEME), 0, bar / 7, USSAK, HOME * 2, {
    amp: 0.5,
    hold: 0.98,
    second: kind === 0 ? FOURTH : undefined,
    attack: 0.08,
    slide: true,
    grace: 0.5,
    rng,
  });
  const phrases: Phrase[] = [{ tool: kind === 1 ? 'reed' : 'fiddle', len, loud: LEVEL.theme, notes: lead }];
  if (kind !== 3) phrases.push({ tool: 'lute', len, loud: LEVEL.pick - 2, notes: picking(rng, bars, bar) });
  if (kind === 2)
    phrases.push({ tool: 'reed', len, loud: LEVEL.theme - 6, notes: lead.filter(n => n.t >= 8 * bar) });
  const hits: Hit[] = [];
  if (kind === 0 || kind === 2)
    for (let b = kind === 2 ? 4 : 0; b < bars; b++) {
      hits.push(heavy(b * bar, 0.55));
      hits.push({ t: (b + 4 / 7) * bar, heavy: false, amp: 0.5 });
    }
  return { len, phrases, hits, rest: 0 };
}
