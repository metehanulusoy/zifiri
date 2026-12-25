import type { Box } from './edges.ts';
import type { HudView } from './hud.ts';

/** Where words find room between the display and the player. */
export interface Rooms {
  /** Size of one pixel of the display in the measure of the boxes. */
  dot: number;
  news: Box;
  /** Sounds in words. Null where there is no second room; then they stand behind the news. */
  sounds: Box | null;
  /** The words stand at the lower end of their room and grow upwards. */
  up: boolean;
  /** The plate of the goal, as long as there is something to write on it. */
  goal: Box | null;
  /** Everything else that is shown: the clock, the bars, the quick slots, the rounds. */
  signs: readonly Box[];
}

/** What the player needs in the middle, in pixels of the world. The picture leans this far towards a mouse. */
const PLAYER = { wide: 10, head: 20, feet: 12, lean: 48 } as const;
/** Day, clock and wave end here, and so do the bars and the signs of need. */
const LEFT = { clock: 100, bars: 88 } as const;
/** Height of the bars in the lower corner with the signs of need above them, and the width of the rounds. */
const NEEDS = 55;
const ROUNDS = 95;
/** On an upright phone sounds have a strip beside the rounds, above the quick slots. */
const STRIP = 22;
/** Narrower than this a room for sounds is of no use. */
const NARROW = 70;
const GAP = 3;
/** So close to the rim of the picture may a sign stand. */
const RIM = 2;

const area = ([l, t, r, b]: Box): number => Math.max(0, r - l) * Math.max(0, b - t);

/** The part of a room beside the round buttons of the thumb: on a small phone lying down they hang into it. */
function besideThumb(room: Box, buttons: readonly Box[]): Box {
  let [left, , right] = room;
  for (const b of buttons) {
    if (!touch(room, b)) continue;
    if (b[0] + b[2] > room[0] + room[2]) right = Math.min(right, b[0] - GAP);
    else left = Math.max(left, b[2] + GAP);
  }
  return [left, room[1], right, room[3]];
}

/**
 * Works out the rooms in pixels of the display. `below` is the lower end of the clock and the signs of danger, `slots`
 * the upper rim of what stands in the lower middle, `rounds` the left and upper end of what is written in the lower
 * right corner.
 */
export function roomsFor(
  { cam, touch: glass, corner, bow = [], inset }: HudView,
  w: number,
  h: number,
  below: number,
  slots: number,
  rounds: { x: number; y: number },
): Pick<Rooms, 'news' | 'sounds' | 'up'> {
  const k = h / cam.h;
  const left = inset.left + GAP;
  const right = w - inset.right - GAP;
  const head = h / 2 - PLAYER.head * k;
  const feet = h / 2 + PLAYER.feet * k;
  if (h > w) {
    // Below the feet, above the rounds, or beside them when a dashboard is piled up there.
    const strip = slots - STRIP - GAP;
    const beside: Box = [left, feet, rounds.x - GAP, strip];
    const over: Box = [left, feet, right, Math.min(rounds.y - GAP, strip)];
    const news = area(beside) > area(over) ? beside : over;
    return { news, sounds: [left, news[3], beside[2], slots - GAP], up: true };
  }
  if (glass) {
    // Between the clock and the small buttons, down to the head of the player or to the dashboard.
    const end = Math.min(head, rounds.y - GAP);
    const news = besideThumb([inset.left + LEFT.clock, inset.top + GAP, w - corner.w - GAP, end], bow);
    return { news, sounds: null, up: false };
  }
  const news: Box = [left, below, w / 2 - (PLAYER.lean + PLAYER.wide) * k, h - inset.bottom - NEEDS];
  const sounds: Box = [inset.left + LEFT.bars, feet, w - inset.right - ROUNDS, slots - GAP];
  return { news, sounds: sounds[2] - sounds[0] < NARROW ? null : sounds, up: true };
}

/** Do two boxes lie on each other? */
export function touch(a: Box, b: Box): boolean {
  return a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
}

/**
 * The free place that is nearest to where something would like to stand, within a picture of this size. Its own place
 * when it is free, and also when there is no other. `sideways` is false for what may only move up and down.
 */
export function freeNear(own: Box, taken: readonly Box[], w: number, h: number, sideways = true): Box {
  if (!taken.some(b => touch(own, b))) return own;
  const [x0, y0, x1, y1] = own;
  const wide = x1 - x0;
  const high = y1 - y0;
  const beside = sideways ? taken.flatMap(b => [Math.floor(b[0]) - GAP - wide, Math.ceil(b[2]) + GAP]) : [];
  const above = taken.flatMap(b => [Math.floor(b[1]) - GAP - high, Math.ceil(b[3]) + GAP]);
  let best = own;
  let least = Infinity;
  for (const x of [x0, ...beside])
    for (const y of [y0, ...above]) {
      const far = Math.abs(x - x0) + Math.abs(y - y0);
      const box: Box = [x, y, x + wide, y + high];
      if (far >= least || x < RIM || y < RIM || x + wide > w - RIM || y + high > h - RIM) continue;
      if (taken.some(b => touch(box, b))) continue;
      best = box;
      least = far;
    }
  return best;
}

/**
 * Finds a place for words whose box is known for every size of letters. They get smaller when they would cover
 * something or stick out: that is better than half a sentence.
 */
export function placeFor(
  boxOf: (scale: number) => Box,
  scale: number,
  taken: readonly Box[],
  w: number,
  h: number,
): { at: Box; k: number; moved: boolean } {
  for (let k = scale; ; k--) {
    const own = boxOf(k);
    const at = freeNear(own, taken, w, h);
    const fits = at[2] - at[0] <= w - 2 * RIM && !taken.some(b => touch(at, b));
    if (fits || k === 1) return { at, k, moved: at !== own };
  }
}
