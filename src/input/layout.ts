import { displayOf } from './display.ts';
import { clamp, length } from './math.ts';
import { STICK } from './tuning.ts';

/** The page as the thumbs find it, CSS pixels. */
export interface Shape {
  w: number;
  h: number;
  /** Device pixels per CSS pixel. */
  dpr: number;
  /** CSS pixels per pixel of the display that the canvas shows; it grows with the text size. */
  dot: number;
  inset: { top: number; right: number; bottom: number; left: number };
}

export const FIGHT = ['roll', 'weapon', 'crouch', 'light', 'context'] as const;
/** From the upper corner inwards, row by row. */
export const CORNER = ['pause', 'map', 'build', 'bag', 'notebook', 'switches', 'camera'] as const;
export type FightButton = (typeof FIGHT)[number];
export type CornerButton = (typeof CORNER)[number];
export type ButtonId = FightButton | CornerButton;

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}
export type Spots = Record<ButtonId, Rect>;

export interface TouchLayout {
  shape: Shape;
  /** Standing up, the thumbs get a strip of their own below the picture. */
  portrait: boolean;
  /** CSS pixels per pixel of the drawings, and of the small ones in the corner. */
  unit: number;
  small: number;
  /** Way of the thumb to a full push. */
  radius: number;
  /** Where the sticks wait for a thumb. */
  move: { x: number; y: number };
  aim: { x: number; y: number };
  spots: Spots;
  /** All the room there is for the words of the context button; its spot shrinks to what they need. */
  words: Rect;
  /** The side to which it grows with them, -1 for the left. */
  grows: 1 | -1;
  /** Lower middle of the picture: the canvas shows the quick slots there. */
  slots: Rect;
  /** How far the small buttons reach in from the upper right corner of the page. */
  corner: { w: number; h: number };
  /** Height of the strip for the thumbs, 0 lying down. */
  band: number;
}

/** The smallest thing a finger can hit, CSS pixels. */
export const FINGER = 44;
const GAP = 8;
const EDGE = 8;
/** A thumb whose hand holds the phone comes this far, CSS pixels. */
const REACH = 228;
/** The player, who stands in the middle of the picture: his width, and how far he reaches up and down from there. */
const FIGURE = { w: 72, up: 44, down: 14 } as const;
const SIZE: Record<FightButton, number> = { roll: 64, weapon: 60, crouch: 56, light: 52, context: 56 };
/** Widest and narrowest plate for the words of the context button, and the narrowest one beside the quick slots. */
export const CONTEXT = { wide: 190, slim: 116, least: 94 } as const;

/** Places all controls. `size` is the wish of the player; what does not fit on the page gets smaller again. */
export function touchLayout(shape: Shape, size: number, leftHanded: boolean): TouchLayout {
  const { dpr } = shape;
  const upright = shape.h > shape.w;
  const most = Math.max(1, Math.round(2 * clamp(size, 1, 1.6) * dpr));
  const normal = Math.max(1, Math.round(2 * dpr));
  let last: TouchLayout | null = null;
  // The drawings change in whole device pixels, so every dot of them stays square. The corner gives way first.
  // Only a small phone lying down needs less than the normal size, and before that it covers a part of the display
  // for somebody who has asked for large buttons.
  for (const strict of [true, false]) {
    const least = upright || (strict && size > 1) ? normal : Math.ceil(1.5 * dpr);
    for (let k = most; k >= least; k--)
      for (const c of k > normal ? [Math.round((k + normal) / 2), normal] : [normal]) {
        last = upright ? standing(shape, k / dpr, c / dpr) : lying(shape, k / dpr, c / dpr, leftHanded, strict);
        if (leftHanded) last = mirrored(last);
        if (isClear(last, strict)) return last;
      }
  }
  return last!;
}

/** Makes the context button as wide as its words. Without words it takes the place of a button that is not needed. */
export function fitWords(l: TouchLayout, width: number | null): void {
  const { words, spots, grows } = l;
  if (width === null) {
    spots.context = { ...spots.crouch };
    return;
  }
  const w = clamp(width, Math.min(CONTEXT.slim, words.w), words.w);
  spots.context = { ...words, x: grows > 0 ? words.x : words.x + words.w - w, w };
}

/** Nobody can steer what lies under a button. */
function figure({ w, h }: Shape, band: number): Rect {
  const { w: wide, up, down } = FIGURE;
  return { x: (w - wide) / 2, y: (h - band) / 2 - up, w: wide, h: up + down };
}

/** Whole, even number of drawing pixels for a wish in CSS pixels, never smaller than a finger. */
function even(css: number, unit: number): number {
  return Math.max(2 * Math.ceil(css / unit / 2), 2 * Math.ceil(FINGER / unit / 2)) * unit;
}

/** Rows of small buttons in the upper right corner, beside the display on the canvas. */
function corner(shape: Shape, unit: number, perRow: number): Pick<Spots, CornerButton> {
  const { w, inset } = shape;
  const s = even(FINGER * (unit / 2), unit);
  const step = s + 4;
  const right = w - inset.right - EDGE;
  const free = right - inset.left - displayOf(shape, 0).gauges.w;
  const n = clamp(Math.floor((free + 4) / step), 2, perRow);
  const out = {} as Pick<Spots, CornerButton>;
  CORNER.forEach((id, i) => {
    out[id] = { x: right - s - (i % n) * step, y: inset.top + EDGE + Math.floor(i / n) * step, w: s, h: s };
  });
  return out;
}

function reach({ w }: Shape, spots: Spots, ids: readonly CornerButton[]): TouchLayout['corner'] {
  const all = ids.map(id => spots[id]);
  return { w: w - Math.min(...all.map(r => r.x)), h: Math.max(...all.map(r => r.y + r.h)) };
}

/** Standing up: a strip with both sticks, two buttons between them and one row above. */
function standing(shape: Shape, unit: number, small: number): TouchLayout {
  const { w, h, inset } = shape;
  const scale = unit / 2;
  const radius = Math.min(STICK.radius * scale, w * 0.2);
  const off = Math.max(84, radius + 12);
  const cy = h - inset.bottom - off;
  const left = inset.left + EDGE;
  const right = w - inset.right - EDGE;
  const roll = even(SIZE.roll * scale, unit);
  const weapon = even(SIZE.weapon * scale, unit);
  const words = even(SIZE.context * scale, unit);
  const bottom = cy - radius - GAP;
  const mid = bottom - roll / 2;
  const spots = corner(shape, small, 4) as Spots;
  spots.roll = { x: right - roll, y: mid - roll / 2, w: roll, h: roll };
  spots.weapon = { x: spots.roll.x - GAP - weapon, y: mid - weapon / 2, w: weapon, h: weapon };
  const inner = spots.weapon.x - GAP;
  const wide = Math.min(inner - left, CONTEXT.wide * 1.6);
  spots.context = { x: inner - wide, y: mid - words / 2, w: wide, h: words };
  // Between the sticks, one above the other. They share what the row above leaves over.
  const room = h - inset.bottom - EDGE - bottom;
  const crouch = Math.min(even(SIZE.crouch * scale, unit), even((room - GAP) / 2 - unit * 2, unit));
  const light = Math.min(even(SIZE.light * scale, unit), crouch);
  const middle = (inset.left + w - inset.right) / 2;
  // On a tablet the middle is too far away for a thumb.
  const x = Math.max(middle, w - inset.right - off - REACH * 0.6);
  spots.light = { x: x - light / 2, y: h - inset.bottom - EDGE - light, w: light, h: light };
  spots.crouch = { x: x - crouch / 2, y: spots.light.y - GAP - crouch, w: crouch, h: crouch };
  const band = Math.ceil(h - spots.roll.y + EDGE);
  return {
    shape,
    portrait: true,
    unit,
    small,
    radius,
    move: { x: inset.left + off, y: cy },
    aim: { x: w - inset.right - off, y: cy },
    spots,
    words: spots.context,
    grows: -1,
    slots: displayOf(shape, band).slots,
    corner: reach(shape, spots, CORNER),
    band,
  };
}

/** Lying down: sticks in the lower corners, buttons on a bow around the thumb that aims. */
function lying(shape: Shape, unit: number, small: number, leftHanded: boolean, strict: boolean): TouchLayout {
  const { w, h, inset } = shape;
  const scale = unit / 2;
  const radius = Math.min(STICK.radius * scale, h * 0.21);
  // Where a thumb would put them: the outer ring may reach into the edge that a notch takes away, see Touch.land().
  const off = (edge: number): number => Math.max(radius + 14, edge + radius * STICK.quiet + 14);
  const aim = { x: w - off(inset.right), y: h - off(inset.bottom) };
  const move = { x: off(inset.left), y: aim.y };
  const spots = corner(shape, small, 3) as Spots;
  // The canvas and the corner do not change sides. Everything here is worked out for the right hand and turned over
  // in the end, so for a left hand these have to be turned over first.
  const side = (r: Rect): Rect => (leftHanded ? flipped(shape, r) : r);
  const display = displayOf(shape, 0, strict);
  const { slots } = display;
  const rounds = display.rounds.map(side);
  const taken = [figure(shape, 0), slots, side(display.gauges), ...rounds];
  const fixed = CORNER.filter(id => id !== 'camera');
  for (const id of fixed) taken.push(side(spots[id]));
  const high = even(SIZE.context * scale, unit);
  const { grows, ...words } = plate(
    slots,
    rounds,
    move,
    aim,
    radius,
    Math.min(CONTEXT.wide * scale, w * 0.3),
    high,
  );
  spots.context = words;
  taken.push(words);
  // Angles in degrees, 0 to the outer side, 90 straight up. Whoever comes first gets the better place.
  for (const [id, angle] of [
    ['roll', 122],
    ['weapon', 88],
    ['crouch', 146],
    ['light', 60],
  ] as const) {
    const s = even(SIZE[id] * scale, unit);
    spots[id] = onBow(aim, radius, angle, s, shape, taken) ?? {
      x: aim.x - radius - s,
      y: aim.y - radius - s,
      w: s,
      h: s,
    };
    taken.push(spots[id]);
  }
  // The camera is turned on the way, by the thumb that does not walk. Where that one has no room left, by the other.
  const s = spots.camera.w;
  const near = onBow(aim, radius, 60, s, shape, taken, 75, 70) ?? onBow(move, radius, 80, s, shape, taken);
  const rows = reach(shape, spots, near ? fixed : CORNER);
  spots.camera = near ?? side(spots.camera);
  const base = { shape, portrait: false, unit, small, radius, move, aim, band: 0 };
  return { ...base, spots, words, grows, slots, corner: rows };
}

/**
 * Room for words beside the quick slots, as far as the outer part of the resting stick. A small phone has none there,
 * then they stand above the slots, on the side that the display leaves free.
 */
function plate(
  slots: Rect,
  rounds: readonly Rect[],
  move: { x: number; y: number },
  aim: { x: number; y: number },
  radius: number,
  wide: number,
  high: number,
): Rect & { grows: 1 | -1 } {
  const x = slots.x + slots.w + 6;
  const y = slots.y + slots.h - high;
  const quiet = radius * STICK.quiet + 2;
  const beside = Math.max(0, y - aim.y, aim.y - y - high);
  const room = aim.x - Math.sqrt(Math.max(0, quiet * quiet - beside * beside)) - x;
  if (room >= CONTEXT.least) return { x, y, w: Math.min(wide, room), h: high, grows: 1 };
  const above = { y: slots.y - GAP - high, h: high };
  // The rounds stand above one end of the slots. The words get the other one, near a thumb, and as much of the
  // room up to its stick as they need.
  const end = slots.x + slots.w;
  if (rounds[0].x > slots.x) {
    const to = Math.min(...rounds.map(r => r.x)) - GAP;
    const from = Math.max(move.x + quiet + GAP, Math.min(slots.x, to - wide));
    return { ...above, x: from, w: Math.min(wide, to - from), grows: 1 };
  }
  const from = Math.max(...rounds.map(r => r.x + r.w)) + GAP;
  const to = Math.min(aim.x - quiet - GAP, Math.max(end, from + wide));
  const w = Math.min(wide, to - from);
  return { ...above, x: to - w, w, grows: -1 };
}

/** The free place nearest to the one a thumb would like best, at most `most` pixels and `bend` degrees from there. */
function onBow(
  c: { x: number; y: number },
  radius: number,
  wish: number,
  s: number,
  shape: Shape,
  taken: readonly Rect[],
  most = 170,
  bend = 110,
): Rect | null {
  const { w, h, inset } = shape;
  const start = radius + GAP + s / 2;
  // The outer part of a waiting stick may be covered: a thumb that is already on it feels no buttons.
  const near = -radius * (1 - STICK.quiet);
  let best: Rect | null = null;
  let least = Infinity;
  for (let far = near; far <= most; far += 4)
    for (let turn = 0; turn <= bend; turn += 2)
      for (const side of [1, -1]) {
        const cost = Math.abs(far) + turn * 1.6;
        if (cost >= least) continue;
        const a = ((wish + turn * side) * Math.PI) / 180;
        const x = Math.round(c.x + Math.cos(a) * (start + far) - s / 2);
        const y = Math.round(c.y - Math.sin(a) * (start + far) - s / 2);
        if (x < inset.left + EDGE || x + s > w - inset.right - EDGE) continue;
        if (y < inset.top + EDGE || y + s > h - inset.bottom) continue;
        const r = { x, y, w: s, h: s };
        if (apart(c, r) < radius * STICK.quiet + 2 || taken.some(q => touches(q, r, GAP))) continue;
        best = r;
        least = cost;
      }
  return best;
}

/** Do two boxes come closer than `gap`? */
export function touches(a: Rect, b: Rect, gap = 0): boolean {
  return a.x < b.x + b.w + gap && b.x < a.x + a.w + gap && a.y < b.y + b.h + gap && b.y < a.y + a.h + gap;
}

/** Way from a point to the nearest edge of a box. */
function apart(c: { x: number; y: number }, r: Rect): number {
  return length(clamp(c.x, r.x, r.x + r.w) - c.x, clamp(c.y, r.y, r.y + r.h) - c.y);
}

/**
 * Nothing lies on anything else or leaves the page, the thumbs reach it all and can still land on both sticks. When
 * `strict`, everything the display shows can be read as well.
 */
export function isClear(l: TouchLayout, strict = true): boolean {
  const { shape, spots, radius, move, aim, band } = l;
  const { w, h, inset } = shape;
  const { gauges, slots, rounds } = displayOf(shape, band, strict);
  const taken = [gauges, slots, figure(shape, band), ...rounds];
  const all = Object.values(spots);
  const free = radius * STICK.quiet;
  for (let i = 0; i < all.length; i++) {
    const r = all[i];
    if (r.x < inset.left || r.y < inset.top || r.x + r.w > w - inset.right || r.y + r.h > h - inset.bottom)
      return false;
    if (r.w < FINGER || r.h < FINGER || taken.some(q => touches(r, q))) return false;
    if (apart(move, r) < free || apart(aim, r) < free) return false;
    for (let j = 0; j < i; j++) if (touches(all[j], r)) return false;
  }
  for (const id of FIGHT) {
    const r = spots[id];
    const middle = { x: r.x + r.w / 2, y: r.y + r.h / 2, w: 0, h: 0 };
    // Words may also be tapped by the thumb that walks: whoever opens a cupboard stands still.
    const near = id === 'context' ? Math.min(apart(aim, r), apart(move, r)) : apart(aim, middle);
    if (near > REACH) return false;
  }
  return spots.context.w >= CONTEXT.least;
}

/** The same box for the other hand. */
function flipped({ w, inset }: Shape, r: Rect): Rect {
  return { ...r, x: w - inset.right - (r.x - inset.left) - r.w };
}

/** For left-handed players everything the thumbs use changes sides. The corner stays beside the display. */
function mirrored(l: TouchLayout): TouchLayout {
  const { shape, move, aim } = l;
  const spots = { ...l.spots };
  for (const id of FIGHT) spots[id] = flipped(shape, spots[id]);
  // Lying down the camera button has left the corner for the thumb that walks.
  if (!l.portrait) spots.camera = flipped(shape, spots.camera);
  const point = (p: { x: number; y: number }): { x: number; y: number } => ({
    x: shape.w - shape.inset.right - (p.x - shape.inset.left),
    y: p.y,
  });
  return { ...l, spots, words: spots.context, grows: l.grows > 0 ? -1 : 1, move: point(move), aim: point(aim) };
}
