/**
 * The written music. Every line below was made for this game; numbers are steps of the scale:
 * 1 is the home note, 8 the same note an octave up, 0 the note just under home, `-` holds, `r` rests.
 */

/** Cents above home. The second step of USSAK lies between a semitone and a whole tone; that is the mountain in it. */
export const USSAK = [0, 150, 294, 498, 702, 884, 996] as const;
/** The dark one, with a wide gap between its second and third step. */
export const HICAZ = [0, 113, 385, 498, 702, 792, 996] as const;
export type Scale = typeof USSAK | typeof HICAZ;

/** Home is A. Melodies sit an octave above it, where a telephone can still play them. */
export const HOME = 220;
/** One bar in seconds: seven quavers counted 2 + 2 + 3. */
export const BAR = 2;

export function pitch(scale: Scale, step: number, base: number = HOME * 2): number {
  if (step <= 0) return base * 2 ** ((step === 0 ? -204 : -204 - 150 * -step) / 1200);
  const octave = Math.floor((step - 1) / 7);
  return base * 2 ** (octave + scale[(step - 1) % 7] / 1200);
}

/** A step of the scale with its length in units; null is silence. */
export type Beat = readonly [number | null, number];

export function read(line: string): Beat[] {
  const out: [number | null, number][] = [];
  for (const w of line.replaceAll('|', ' ').trim().split(/\s+/)) {
    if (w === '-' && out.length > 0) out[out.length - 1][1]++;
    else out.push([w === 'r' ? null : Number(w), 1]);
  }
  return out;
}

/** The song of the game: a leap to the fifth, a sigh, a climb, and home over the low neighbour. Eight slow bars. */
export const THEME =
  '1 - 5 - - - - | 6 - 5 - 4 - 3 | 4 - 5 - - - - | 3 - - - - r r | 3 - 4 - 5 - 7 | 6 - 5 - 4 5 4 | 3 - 2 - 0 - 2 | 1 - - - - r r';
/** Its second voice, sung after the first has been round once. */
export const THEME_B =
  '5 - 7 - 8 - 7 | 6 - 7 - 5 - - | 4 - 6 - 5 - 4 | 5 - - - - r r | 3 - 5 - 4 - 3 | 2 - 4 - 3 - 2 | 1 - 3 - 2 - 0 | 1 - - - - r r';

/** Plucked under the theme: seven quavers a bar, low home first. Steps count from the low home. */
// prettier-ignore
export const PICKING = [
  '1 5 8 5 9 8 5', '1 5 8 r 10 8 5', '1 r 8 5 11 - 8', '4 8 11 8 12 11 8', '1 5 8 5 7 5 r', '3 7 10 7 12 10 7', '4 8 11 r 8 11 8',
] as const;

/**
 * Calm phrases in free time, as [step, seconds]. A head asks and stops on the third step, a tail
 * answers and goes home; any head may meet any tail.
 */
// prettier-ignore
export const HEADS: readonly (readonly Beat[])[] = [
  [[5, .9], [6, .26], [5, .5], [4, .34], [3, 1.7]],
  [[1, .5], [3, .36], [4, 1.25], [5, .3], [4, .34], [3, 1.5]],
  [[5, 1.6], [7, .3], [6, .34], [5, 1.1], [4, .4], [3, 1.2]],
  [[4, .7], [5, .3], [6, .3], [5, 1.3], [4, .3], [3, 1.4]],
  [[1, .6], [5, 1.5], [6, .3], [5, .4], [4, .36], [3, 1.5]],
  [[3, .4], [4, .4], [5, .8], [4, .26], [5, .3], [3, 1.6]],
];
// prettier-ignore
export const TAILS: readonly (readonly Beat[])[] = [
  [[4, .46], [5, .3], [4, .3], [3, .42], [2, .52], [1, 3]],
  [[3, .3], [2, .42], [3, .28], [2, .5], [1, 2.8]],
  [[4, .4], [3, .9], [2, .36], [0, .42], [1, 3]],
  [[2, .5], [3, .3], [2, .36], [1, 2.6]],
  [[5, .5], [4, .3], [3, .3], [4, .5], [2, .7], [1, 3]],
  [[3, .6], [4, .24], [3, .24], [2, .8], [0, .36], [1, 2.8]],
];

/** Tense: a low string that repeats itself like a thought. Quavers. */
// prettier-ignore
export const MUTTER = [
  '1 - 1 - 2 1 -', '1 - 2 - 3 2 1', '1 - - 2 1 - 0', '3 - 2 - 1 - 0', '1 1 2 1 - - r', '5 - 4 3 2 - 1', '1 r 1 r 2 - 1', '4 - 3 2 3 2 1',
] as const;
/** Now and then one high note over it, for two bars. */
export const CRIES = [
  '5 - - - - 4 5 | 4 - - 3 - - -',
  '2 - - - - 1 2 | 1 - - - - - r',
  '8 - - - 7 - 6 | 5 - - - - - r',
  '4 - - 5 - 6 5 | 4 - - - - - r',
] as const;

/** Peak: a bar has fourteen fast notes, twice 2 + 2 + 3. Openers leave home, movers walk, closers return. */
// prettier-ignore
export const OPENERS = [
  '5 5 4 5 6 5 4 5 4 3 4 5 - -', '1 1 3 1 4 3 1 4 - 3 4 5 - -', '8 - 7 8 7 6 5 6 5 4 5 - - -', '1 3 4 5 - 4 5 6 5 4 5 - - -',
  '4 4 5 4 3 4 5 6 - 5 6 5 - -', '1 1 2 3 - 2 3 4 - 3 4 5 - -', '5 - 4 5 8 7 6 5 6 5 4 5 - -',
] as const;
// prettier-ignore
export const MOVERS = [
  '4 4 3 4 5 4 3 4 3 2 3 4 - -', '5 6 5 4 5 4 3 4 - 3 4 3 - -', '6 6 5 6 7 6 5 6 5 4 5 4 - -', '3 4 5 3 4 5 4 3 - 4 3 2 - -',
  '5 - 5 6 5 4 5 - 4 3 4 - 3 -', '7 - 6 7 6 5 4 5 4 3 4 5 4 -', '5 5 4 5 6 5 4 5 4 3 2 3 - -', '3 3 4 5 4 3 2 3 - 4 5 4 - -',
] as const;
// prettier-ignore
export const CLOSERS = [
  '4 3 2 3 2 1 2 1 - 1 - 1 - -', '5 4 3 4 3 2 3 2 - 0 - 1 - -', '3 2 1 2 1 0 1 - 3 2 - 1 - -', '5 5 4 3 4 3 2 3 2 0 1 - - -',
  '4 5 4 3 2 3 2 1 - 0 - 1 - -',
] as const;

/** Dawn: 2 + 3 quavers, sixteen bars, half a minute. The third line has three ways to go. */
export const DAWN_A =
  '1 - 3 - 4 | 5 - 5 - - | 6 5 4 - 5 | 4 - 3 - - | 3 4 5 - 6 | 7 - 6 - 5 | 6 5 4 - 3 | 4 - - - -';
export const DAWN_B = [
  '5 - 7 - 8 | 7 6 5 - - | 6 - 5 4 5 | 4 - 3 - -',
  '8 - 7 - 6 | 7 - 5 - - | 6 5 4 - 6 | 5 - 3 - -',
  '5 6 7 - 8 | 7 - 6 5 - | 4 5 6 - 5 | 4 3 3 - -',
] as const;
export const DAWN_C = '3 4 5 - 4 | 3 - 2 - 0 | 1 - 3 2 1 | 1 - - - -';

/** Drums: d heavy, t thin, g a ghost of the thin one. Sixteen-notes, two groups a bar. */
export const DRUM_PEAK = ['d.t.d.td.t.d.t', 'd.t.dgtd.t.dgt', 'd.t.d.td.ttd.t', 'dgt.d.tdgt.d.t'] as const;
export const DRUM_FILL = ['d.t.d.tdttdttt', 'd.ttd.tdtdtttt', 'd.t.dttd.tdddt'] as const;
export const DRUM_TENSE = [
  'd.......t.....',
  'd...........t.',
  'd.......g.....',
  'd...t.......d.',
  'd.............',
  'd.....g.t.....',
] as const;
