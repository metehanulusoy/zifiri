import type { AnimalKind } from '../../data/nature.ts';
import type { Color } from '../../data/palette.ts';
import type { Stance } from '../../sim/animals.ts';
import { Vox } from '../vox.ts';

/** Everything on four legs or two wings. The dog belongs to the story, the rest to the nature system. */
export type Beast = AnimalKind | 'dog';

interface Coat {
  fur: Color;
  back: Color;
  pale: Color;
}

// prettier-ignore
const COATS: Record<Beast, readonly Coat[]> = {
  rabbit: [
    { fur: 'felt', back: 'feltd', pale: 'snow' },
    { fur: 'wood', back: 'bark', pale: 'bone' },
    { fur: 'ash', back: 'steel', pale: 'snow' },
    { fur: 'sand', back: 'felt', pale: 'snow' },
  ],
  deer: [
    { fur: 'wood', back: 'bark', pale: 'bone' },
    { fur: 'tile', back: 'tile2', pale: 'bone' },
  ],
  cat: [
    { fur: 'felt', back: 'umber', pale: 'bone' },
    { fur: 'oak', back: 'tile', pale: 'bone' },
    { fur: 'soot', back: 'coal', pale: 'bone' },
    { fur: 'bone', back: 'steel', pale: 'snow' },
  ],
  dog: [{ fur: 'oak', back: 'umber', pale: 'bone' }],
  /** Hooded crow: grey body, black head, wings and tail. */
  crow: [{ fur: 'ash', back: 'soot', pale: 'coal' }],
  gull: [{ fur: 'bone', back: 'ash', pale: 'snow' }],
};

/** Feet of the four legs for each picture: fore left, fore right, hind left, hind right as [forward, lifted]. */
type Gait = readonly (readonly (readonly [number, number])[])[];

const STILL: Gait = [[[0, 0], [0, 0], [0, 0], [0, 0]]]; // prettier-ignore
// prettier-ignore
const STEP: Gait = [
  [[0.6, 0], [-0.6, 0], [-0.6, 0], [0.6, 0]],
  [[0, 0], [0, 0.25], [0, 0.25], [0, 0]],
  [[-0.6, 0], [0.6, 0], [0.6, 0], [-0.6, 0]],
  [[0, 0.25], [0, 0], [0, 0], [0, 0.25]],
];
/** Gathered, stretched in the air, coming down, gathered again: in time with the leap of the simulation. */
// prettier-ignore
const LEAP: Gait = [
  [[-0.5, 0], [-0.3, 0], [0.6, 0], [0.8, 0]],
  [[1, 0.45], [1.2, 0.4], [-1, 0.2], [-1.2, 0.3]],
  [[1.2, 0.4], [1.3, 0.3], [-1.1, 0.4], [-1, 0.45]],
  [[0.5, 0], [0.8, 0], [-0.2, 0.3], [0.1, 0.35]],
];

const gaitOf = (stance: Stance): Gait => (stance === 'run' ? LEAP : stance === 'walk' ? STEP : STILL);

/** Draws a leg from the hip (x, y, z) to a foot; `reach` is how far a foot can swing in voxels. */
function leg(
  v: Vox,
  x: number,
  y: number,
  hip: number,
  foot: readonly [number, number],
  reach: number,
  fur: number,
  hoof: number,
  thick: number,
): void {
  const low = Math.round(foot[1] * hip);
  for (let z = low; z < hip; z++) {
    const t = (hip - z) / Math.max(1, hip - low);
    v.box(x + Math.round(foot[0] * reach * t), y, z, thick, 1, 1, z === low ? hoof : fur);
  }
}

function rabbit(stance: Stance, frame: number, coat: Coat): Vox {
  const v = new Vox(17, 9, 13);
  const fur = v.slot('fur', coat.fur);
  const back = v.slot('back', coat.back);
  const pale = v.slot('pale', coat.pale);
  const inner = v.color('rose');
  const ink = v.color('ink');
  if (stance === 'dead') {
    v.pill(4, 2, 0, 7, 5, 3, fur).box(5, 3, 3, 5, 2, 1, back);
    v.box(11, 3, 0, 3, 3, 2, fur).box(6, 3, 2, 6, 1, 1, back).put(13, 5, 1, ink);
    v.box(5, 7, 0, 3, 1, 1, fur).box(10, 6, 0, 1, 2, 1, fur).box(3, 3, 0, 1, 2, 2, pale);
    return v;
  }
  const runs = stance === 'run';
  const low = stance === 'feed';
  const feet = gaitOf(stance)[frame % gaitOf(stance).length];
  // Long hind legs and a round back; stretched out it is a different animal.
  const long = runs && (frame === 1 || frame === 2);
  if (long) v.pill(3, 2, 2, 9, 5, 3, fur).box(4, 3, 5, 6, 3, 1, back);
  else v.pill(4, 2, 1, 7, 5, 4, fur).pill(4, 2, 5, 5, 5, 1, back);
  leg(v, 10, 2, 2, feet[0], 3, fur, fur, 1);
  leg(v, 10, 6, 2, feet[1], 3, fur, fur, 1);
  for (const [k, y] of [
    [2, 1],
    [3, 7],
  ]) {
    const x = Math.max(1, 4 + Math.round(feet[k][0] * 3));
    v.box(x, y, Math.round(feet[k][1] * 3), 4, 1, long ? 1 : 2, fur);
  }
  v.box(long ? 2 : 3, 3, 3, 1, 3, 2, pale);
  const x = low ? 11 : long ? 11 : 10;
  const z = low ? 1 : long ? 3 : 4;
  v.pill(x, 2, z, 4, 5, 4, fur).box(x + 3, 3, z, 1, 3, 1, pale);
  v.put(x + 3, 2, z + 2, ink).put(x + 3, 6, z + 2, ink);
  v.put(x + 2, 2, z + 2, ink).put(x + 2, 6, z + 2, ink);
  // Thin ears with daylight between them, otherwise they melt into one from behind.
  for (const y of [2, 6])
    if (runs || low) v.box(x - 2, y, z + 3, 3, 1, 2, back);
    else v.box(x, y, z + 3, 2, 1, 5, fur).box(x + 1, y, z + 4, 1, 1, 3, inner);
  return v;
}

function deer(stance: Stance, frame: number, coat: Coat, buck: boolean): Vox {
  const v = new Vox(33, 15, 28);
  const fur = v.slot('fur', coat.fur);
  const back = v.slot('back', coat.back);
  const pale = v.slot('pale', coat.pale);
  const ink = v.color('ink');
  const horn = v.color('sand');
  if (stance === 'dead') {
    v.pill(8, 2, 0, 13, 7, 4, fur).box(9, 2, 1, 11, 1, 3, back);
    for (const x of [9, 12, 17, 19]) v.box(x, 9, 0, 1, 5, 1, fur).put(x, 13, 0, ink);
    v.box(20, 3, 0, 4, 4, 3, fur).pill(23, 2, 0, 5, 4, 3, fur).box(28, 3, 0, 1, 2, 2, pale);
    v.put(26, 5, 2, ink).box(7, 3, 1, 1, 4, 2, pale);
    if (buck) v.line(24, 2, 2, 22, 1, 4, horn).line(25, 2, 2, 24, 1, 5, horn);
    return v;
  }
  const runs = stance === 'run';
  const feet = gaitOf(stance)[frame % gaitOf(stance).length];
  const hip = 9;
  leg(v, 18, 5, hip, feet[0], 5, fur, ink, 2);
  leg(v, 18, 9, hip, feet[1], 5, fur, ink, 2);
  leg(v, 9, 5, hip, feet[2], 5, fur, ink, 2);
  leg(v, 9, 9, hip, feet[3], 5, fur, ink, 2);
  v.pill(8, 4, 8, 13, 7, 5, fur).pill(9, 5, 13, 11, 5, 1, back);
  v.pill(8, 4, 8, 4, 7, 1, fur).box(10, 5, 7, 8, 5, 1, pale);
  // The white mirror that shows where it has gone.
  v.box(7, 5, 9, 2, 5, 3, pale).box(7, 6, 12, 1, 3, runs ? 3 : 1, pale);
  const low = stance === 'feed';
  const steps = 6;
  for (let k = 0; k <= steps; k++) {
    const t = k / steps;
    const x = Math.round(19 + t * (low ? 5 : runs ? 5 : 3));
    const z = Math.round(low ? 10 - t * 7 : 11 + t * (runs ? 4 : 6));
    v.pill(x - 1, 6, z, 4, 3, 2, fur).box(x - 1, 6, z, 1, 3, 2, back);
  }
  const hx = low ? 23 : runs ? 24 : 22;
  const hz = low ? 1 : runs ? 14 : 17;
  v.pill(hx, 5, hz, 5, 5, 4, fur)
    .box(hx, 6, hz + 4, 4, 3, 1, back)
    .box(hx + 5, 6, hz, 2, 3, 3, fur)
    .box(hx + 6, 6, hz, 1, 3, 1, pale);
  v.box(hx + 6, 6, hz + 2, 1, 3, 1, ink);
  v.put(hx + 3, 5, hz + 2, ink)
    .put(hx + 3, 9, hz + 2, ink)
    .put(hx + 4, 6, hz + 3, ink)
    .put(hx + 4, 8, hz + 3, ink);
  // Ears stand off to the sides, so the head has a shape from behind as well.
  for (const y of [2, 10])
    v.box(hx, y, hz + 3, 2, 3, 1, fur)
      .box(hx, y, hz + 4, 1, 3, 1, back)
      .put(hx + 1, y + 1, hz + 4, pale);
  if (buck)
    for (const s of [-1, 1]) {
      const y = 7 + s;
      v.line(hx + 1, y, hz + 5, hx, y + s * 2, hz + 9, horn);
      v.line(hx + 1, y + s, hz + 7, hx + 3, y + s * 2, hz + 9, horn);
    }
  return v;
}

/** Wings of a flying bird: height of the tips for each picture. */
const BEAT = [6, 2, -4, 1];

function bird(stance: Stance, frame: number, coat: Coat, gull: boolean): Vox {
  const v = new Vox(23, 25, 17);
  const cy = 12;
  const body = v.slot('fur', coat.fur);
  const wing = v.slot('back', coat.back);
  const head = v.slot('pale', coat.pale);
  const beak = v.color(gull ? 'mustard' : 'iron');
  const eye = v.color(gull ? 'ink' : 'bone');
  const tip = v.color(gull ? 'ink' : 'coal');
  if (stance === 'fly' || stance === 'glide') {
    const lift = stance === 'glide' ? 1 + (frame % 2) : BEAT[frame % 4];
    v.pill(7, cy - 1, 7, 9, 3, 3, body);
    v.box(4, cy - 1, 8, 4, 3, 1, tip).box(3, cy - 2, 8, 2, 5, 1, gull ? head : tip);
    v.pill(14, cy - 1, 8, 4, 3, 3, head)
      .box(18, cy, 8, 2, 1, 1, beak)
      .put(16, cy - 1, 9, eye)
      .put(16, cy + 1, 9, eye);
    const span = gull ? 9 : 8;
    for (let j = 0; j < span; j++) {
      const t = (j + 1) / span;
      const z = 9 + Math.round(lift * t * t * 0.6 + lift * t * 0.4);
      const x = 9 - Math.round(t * t * 3);
      const deep = t > 0.8 ? 3 : 5;
      for (const y of [cy - 2 - j, cy + 2 + j]) v.box(x, y, z, deep, 1, 1, t > 0.7 ? tip : wing);
    }
    return v;
  }
  const low = stance === 'feed';
  const step = stance === 'walk' ? (frame % 2 === 0 ? 1 : -1) : 0;
  const foot = v.color(gull ? 'coral' : 'iron');
  v.box(10 + step, cy - 1, 0, 1, 1, 2, foot).box(10 - step, cy + 1, 0, 1, 1, 2, foot);
  v.pill(7, cy - 2, 2, 7, 5, 4, body).box(8, cy - 1, 6, 5, 3, 1, body);
  v.box(6, cy - 2, 3, 6, 1, 3, wing).box(6, cy + 2, 3, 6, 1, 3, wing);
  v.box(3, cy - 1, low ? 6 : 4, 4, 3, 1, tip);
  if (gull) v.box(5, cy - 2, 4, 2, 5, 1, tip);
  const hx = low ? 13 : 12;
  const hz = low ? 2 : 6;
  v.pill(hx, cy - 2, hz, 4, 5, 4, head).box(hx + 4, cy, hz + (low ? 0 : 1), 2, 1, 1, beak);
  v.box(hx + 3, cy - 1, hz + 2, 1, 3, 1, head)
    .put(hx + 2, cy - 2, hz + 2, eye)
    .put(hx + 2, cy + 2, hz + 2, eye);
  return v;
}

/** Head of a cat or a dog, chunky like those of the people. */
function face(v: Vox, x: number, z: number, dog: boolean, fur: number, back: number, pale: number): void {
  const ink = v.color('ink');
  v.pill(x, 3, z, 5, 7, 5, fur);
  if (dog) {
    v.box(x + 5, 5, z, 3, 3, 2, pale)
      .box(x + 7, 5, z + 1, 1, 3, 1, ink)
      .box(x + 4, 5, z + 2, 2, 3, 1, pale);
    for (const y of [2, 10]) v.box(x + 1, y, z + 1, 2, 1, 4, back);
    v.box(x + 1, 3, z + 4, 2, 1, 1, back).box(x + 1, 9, z + 4, 2, 1, 1, back);
  } else {
    v.box(x + 5, 5, z, 1, 3, 2, pale).put(x + 5, 6, z + 1, v.color('rose'));
    for (const y of [3, 9]) v.box(x + 2, y, z + 5, 2, 1, 2, back).put(x + 2, y === 3 ? 4 : 8, z + 5, back);
  }
  const eye = dog ? ink : v.color('lime');
  for (const y of [4, 8]) v.put(x + 4, y, z + 2, eye);
  if (!dog) for (const y of [4, 8]) v.put(x + 4, y, z + 3, eye);
}

function cat(stance: Stance, frame: number, coat: Coat): Vox {
  const v = new Vox(25, 13, 18);
  const fur = v.slot('fur', coat.fur);
  const back = v.slot('back', coat.back);
  const pale = v.slot('pale', coat.pale);
  if (stance === 'sit') {
    v.pill(7, 3, 0, 6, 7, 4, fur).pill(8, 4, 4, 5, 5, 4, fur).box(8, 4, 4, 1, 5, 3, back);
    v.box(13, 5, 1, 1, 3, 6, pale).box(13, 4, 0, 2, 2, 2, pale).box(13, 7, 0, 2, 2, 2, pale);
    v.line(6, 9, 0, 10, 11, 0, back).line(10, 11, 0, 14, 10, 0, back);
    face(v, 10, 7, false, fur, back, pale);
    return v;
  }
  if (stance === 'lie' || stance === 'dead') {
    v.pill(6, 3, 0, 10, 7, 4, fur).pill(7, 4, 4, 7, 5, 1, back);
    v.line(5, 8, 0, 8, 11, 0, back).line(8, 11, 0, 14, 11, 0, back).box(16, 4, 0, 1, 5, 1, pale);
    face(v, 13, 2, false, fur, back, pale);
    return v;
  }
  const runs = stance === 'run';
  const feet = gaitOf(stance)[frame % gaitOf(stance).length];
  leg(v, 14, 4, 4, feet[0], 3, fur, pale, 2);
  leg(v, 14, 8, 4, feet[1], 3, fur, pale, 2);
  leg(v, 7, 4, 4, feet[2], 3, fur, pale, 2);
  leg(v, 7, 8, 4, feet[3], 3, fur, pale, 2);
  v.pill(6, 4, 3, 10, 5, 4, fur).box(7, 5, 7, 8, 3, 1, back);
  for (const x of [8, 11]) v.box(x, 4, 4, 1, 1, 3, back).box(x, 8, 4, 1, 1, 3, back);
  // The tail says how it feels: up for hello, straight back on the run.
  if (runs) v.line(5, 6, 6, 1, 6, 8, back);
  else v.line(6, 6, 7, 4, 6, 12, back).put(5, 6, 13, back).put(4, 6, 13, back);
  const low = stance === 'feed';
  face(v, 14, low ? 1 : runs ? 4 : 5, false, fur, back, pale);
  return v;
}

function dog(stance: Stance, frame: number, coat: Coat): Vox {
  const v = new Vox(27, 13, 18);
  const fur = v.slot('fur', coat.fur);
  const back = v.slot('back', coat.back);
  const pale = v.slot('pale', coat.pale);
  // A short tail that wags while it stands or sits.
  const wag = stance === 'sit' || stance === 'stand' ? (frame % 2 === 0 ? -1 : 1) : 0;
  if (stance === 'sit') {
    v.pill(7, 3, 0, 7, 7, 5, fur).pill(9, 4, 4, 5, 5, 5, fur).pill(8, 4, 5, 2, 5, 3, back);
    v.box(14, 4, 2, 1, 5, 6, pale).box(14, 4, 0, 2, 2, 3, fur).box(14, 7, 0, 2, 2, 3, fur);
    v.line(6, 6, 2, 4, 6 + wag * 2, 4, back);
    face(v, 11, 8, true, fur, back, pale);
    return v;
  }
  if (stance === 'lie' || stance === 'dead') {
    v.pill(6, 3, 0, 12, 7, 4, fur)
      .pill(7, 4, 4, 9, 5, 1, back)
      .box(18, 3, 0, 3, 2, 1, fur)
      .box(18, 8, 0, 3, 2, 1, fur);
    v.line(5, 6, 1, 3, 8, 0, back);
    face(v, 15, 2, true, fur, back, pale);
    return v;
  }
  const feet = gaitOf(stance)[frame % gaitOf(stance).length];
  leg(v, 15, 4, 6, feet[0], 4, fur, pale, 2);
  leg(v, 15, 8, 6, feet[1], 4, fur, pale, 2);
  leg(v, 6, 4, 6, feet[2], 4, fur, pale, 2);
  leg(v, 6, 8, 6, feet[3], 4, fur, pale, 2);
  v.pill(6, 4, 5, 11, 5, 4, fur).box(7, 5, 9, 7, 3, 1, back);
  v.pill(14, 4, 5, 4, 5, 5, fur).box(17, 4, 5, 1, 5, 4, pale);
  if (stance === 'run') v.line(5, 6, 8, 2, 6, 10, back).put(2, 6, 11, pale);
  else v.line(5, 6, 8, 4, 6 + wag, 11, back).put(4, 6 + wag, 12, pale);
  face(v, 15, stance === 'feed' ? 2 : stance === 'run' ? 8 : 9, true, fur, back, pale);
  return v;
}

/** How many different pictures a stance has. */
const PICTURES: Partial<Record<Stance, number>> = { walk: 4, run: 4, fly: 4, glide: 2 };

/** One animal in one stance. `look` picks the coat, `frame` the picture within the movement. */
export function animalModel(kind: Beast, stance: Stance, frame = 0, look = 0): Vox {
  const coat = COATS[kind][look % COATS[kind].length];
  switch (kind) {
    case 'rabbit':
      return rabbit(stance, frame, coat);
    case 'deer':
      return deer(stance, frame, coat, look >= 2);
    case 'cat':
      return cat(stance, frame, coat);
    case 'dog':
      return dog(stance, frame, coat);
    default:
      return bird(stance, frame, coat, kind === 'gull');
  }
}

/** What to draw for an animal, ready for the sprite library. The phase counts pictures and may be any number. */
export function animalShape(a: { kind: Beast; stance: Stance; phase: number; look: number; angle: number }): {
  name: string;
  make: () => Vox;
  angle: number;
  views: number;
} {
  const { kind, stance, look } = a;
  const wags = kind === 'dog' && (stance === 'sit' || stance === 'stand');
  const n = wags ? 2 : (PICTURES[stance] ?? 1);
  const frame = ((Math.floor(a.phase) % n) + n) % n;
  return {
    name: `${kind}${look}${stance}${frame}`,
    make: () => animalModel(kind, stance, frame, look),
    angle: a.angle,
    views: 16,
  };
}
