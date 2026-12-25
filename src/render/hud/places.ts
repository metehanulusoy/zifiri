import type { Box } from './edges.ts';
import type { HudView } from './hud.ts';

/** Where words find room between the display and the player. */
export interface Rooms {
  /** Size of one pixel of the display in the measure of the boxes. */
  dot: number;
  news: Box;
  /** Sounds in words. Null where there is no second room; then they stand behind the news. */
  sounds: Box | null;
  /** On a phone lying down the room of the news goes on to the right of the player, down to his feet. Null if narrow. */
  beside: Box | null;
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

/** On a phone lying down one line of news at the upper rim, and the rounds over the quick slots. */
const NEWS = 21;
const ROUNDS_HIGH = 20;

/**
 * The middle of what is really free on a phone lying down, as a way from the middle of the display: between what lies
 * under the thumbs, and from the news down to the rounds. `slots` is the upper rim of the quick slots.
 */
export function freeMiddle(w: number, h: number, slots: number, thumbs: readonly Box[]): { x: number; y: number } {
  let left = 0;
  let right = w;
  for (const [l, t, r, b] of thumbs) {
    // Beside him, not above his head or below his feet.
    if (b < h / 2 - 40 || t > h / 2 + 24) continue;
    if (l + r < w) left = Math.max(left, r);
    else right = Math.min(right, l);
  }
  return { x: (left + right - w) / 2, y: (NEWS + slots - ROUNDS_HIGH - h) / 2 };
}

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
): Pick<Rooms, 'news' | 'sounds' | 'beside' | 'up'> {
  const k = h / cam.h;
  const left = inset.left + GAP;
  const right = w - inset.right - GAP;
  const middle = h / 2 + cam.offY * k;
  const head = middle - PLAYER.head * k;
  const feet = middle + PLAYER.feet * k;
  if (h > w) {
    // Below the feet, above the rounds, or beside them when a dashboard is piled up there.
    const strip = slots - STRIP - GAP;
    const beside: Box = [left, feet, rounds.x - GAP, strip];
    const over: Box = [left, feet, right, Math.min(rounds.y - GAP, strip)];
    const news = area(beside) > area(over) ? beside : over;
    return { news, sounds: [left, news[3], beside[2], slots - GAP], beside: null, up: true };
  }
  if (glass) {
    // Between the clock and the small buttons, down to the head of the player or to the dashboard.
    const room = (x: number, end: number): Box =>
      besideThumb([x, inset.top + GAP, w - corner.w - GAP, Math.min(end, rounds.y - GAP)], bow);
    const right = room(w / 2 + (cam.offX + PLAYER.wide) * k + GAP, feet);
    const beside = right[2] - right[0] < NARROW ? null : right;
    return { news: room(inset.left + LEFT.clock, head), beside, sounds: null, up: false };
  }
  const news: Box = [left, below, w / 2 + (cam.offX - PLAYER.lean - PLAYER.wide) * k, h - inset.bottom - NEEDS];
  const sounds: Box = [inset.left + LEFT.bars, feet, w - inset.right - ROUNDS, slots - GAP];
  return { news, sounds: sounds[2] - sounds[0] < NARROW ? null : sounds, beside: null, up: true };
}

/** Do two boxes lie on each other? */
export function touch(a: Box, b: Box): boolean {
  return a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
}

/**
 * The free place that is nearest to where something would like to stand, within a picture of this size. Its own place
 * when it is free, and also when there is no other.
 */
export function freeNear(own: Box, taken: readonly Box[], w: number, h: number): Box {
  if (!taken.some(b => touch(own, b))) return own;
  const [x0, y0, x1, y1] = own;
  const wide = x1 - x0;
  const high = y1 - y0;
  const beside = taken.flatMap(b => [Math.floor(b[0]) - GAP - wide, Math.ceil(b[2]) + GAP]);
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

/** Places for words around their own one, the nearest first, as steps to the side and up or down. */
const STEPS: readonly (readonly [number, number])[] = Array.from({ length: 21 * 29 }, (_, k) => {
  return [((k % 21) - 10) * 8, (Math.floor(k / 21) - 14) * 5] as const;
}).sort((a, b) => Math.hypot(...a) - Math.hypot(...b));
/** So long words rest where nothing is free, in seconds, or they would dance about in a crowd. */
const REST = 0.25;

const moved = ([l, t, r, b]: Box, x: number, y: number): Box => [l + x, t + y, r + x, b + y];

/** How much of others a box covers that is wider by `room` on all sides. Nobody wants to know more than `most`. */
function lost([l, t, r, b]: Box, room: number, others: readonly Box[], most = Infinity): number {
  let n = 0;
  for (const q of others) {
    const w = Math.min(r + room, q[2]) - Math.max(l - room, q[0]);
    if (w <= 0) continue;
    const h = Math.min(b + room, q[3]) - Math.max(t - room, q[1]);
    if (h > 0 && (n += w * h) >= most) break;
  }
  return n;
}

/** Words that belong to something in the world. They step aside when somebody comes into their way, and stay there. */
export class Perch {
  private readonly room: number;
  private readonly patience: number;
  private x = 0;
  private y = 0;
  private rest = 0;
  /** For so long their own place has been free again. */
  private free = 0;

  /** A step leads so many pixels clear of everybody; after so many seconds they go back to a place that is free. */
  constructor(room: number, patience: number) {
    this.room = room;
    this.patience = patience;
  }

  /** Where the words stand that would like to have the box `own`. Where all is taken they cover as little as possible. */
  find(own: Box, taken: readonly Box[], w: number, h: number, dt: number): Box {
    const reach: Box = [own[0] - 96, own[1] - 84, own[2] + 96, own[3] + 84];
    const near = taken.filter(b => touch(b, reach));
    const away = this.x !== 0 || this.y !== 0;
    const clear = lost(own, 0, near, 1e-9) === 0;
    this.free = clear ? this.free + dt : 0;
    if (clear && (!away || this.free > this.patience)) {
      this.x = this.y = 0;
      return own;
    }
    const inside = (b: Box): boolean => b[0] >= RIM && b[1] >= RIM && b[2] <= w - RIM && b[3] <= h - RIM;
    const here = moved(own, this.x, this.y);
    this.rest -= dt;
    if (away && inside(here) && (this.rest > 0 || lost(here, 0, near, 1e-9) === 0)) return here;
    let least = Infinity;
    let best = own;
    for (const [x, y] of STEPS) {
      const box = moved(own, x, y);
      if (!inside(box)) continue;
      const n = lost(box, this.room, near, least);
      if (n >= least) continue;
      least = n;
      best = box;
      this.x = x;
      this.y = y;
      if (n === 0) break;
    }
    this.rest = least > 0 ? REST : 0;
    return best;
  }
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
