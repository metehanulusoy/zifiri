import type { Rng } from '../../core/rng.ts';
import type { Color } from '../../data/palette.ts';
import type { Opening } from '../builder.ts';
import {
  Edge,
  EDGE_IS_DOOR,
  MAP,
  Side,
  type Awning,
  type Building,
  type SideId,
  type Sign,
  type World,
} from '../grid.ts';
import { raise, type Rect, type Site } from './site.ts';
import { kindOf, styleOf, type Style, type StyleId } from './styles.ts';

export interface Plan extends Rect {
  style: StyleId;
  region: number;
  /** Side that looks at the street. */
  front: SideId;
  /** Key for finding the building again. */
  name?: string;
  /** Other lettering than the style's, or '' for a building without a sign. */
  text?: string;
  /** Takes the place of the automatic doors and windows. */
  openings?: Opening[];
  roof?: Building['roof'];
}

export const alongX = (side: SideId): boolean => side === Side.N || side === Side.S;
export const opposite = (side: SideId): SideId => ((side + 2) % 4) as SideId;

export function sideLength(r: Rect, side: SideId): number {
  return alongX(side) ? r.w : r.l;
}

/** Size of a building of this style, turned so that its width runs along the street. */
export function sizeOf(
  style: StyleId,
  front: SideId,
  rng: Rng,
  maxWide = 99,
  maxDeep = 99,
): { w: number; l: number } {
  const st = styleOf(style);
  const wide = Math.min(maxWide, rng.between(st.wide[0], st.wide[1]));
  const deep = Math.min(maxDeep, rng.between(st.deep[0], st.deep[1]));
  return alongX(front) ? { w: wide, l: deep } : { w: deep, l: wide };
}

/** Puts up one building with everything that belongs to its walls. */
export function build(s: Site, p: Plan, rng: Rng): Building {
  const st = styleOf(p.style);
  const openings = p.openings ?? openingsFor(st, p, rng);
  const wall = rng.pick(st.walls);
  const text = p.text ?? st.sign?.text ?? '';
  const ridge = rng.pick(st.roofs);
  const roof =
    p.roof ?? (ridge === 'flat' ? 'flat' : (ridge === 'along') === alongX(p.front) ? 'gableX' : 'gableY');
  const trims: Color[] = wall === 'bone' || wall === 'snow' ? ['ash', 'sand', 'sky'] : ['bone', 'snow', 'cream'];
  return raise(
    s,
    {
      kind: kindOf(p.style),
      region: p.region,
      x: p.x,
      y: p.y,
      w: p.w,
      l: p.l,
      wall,
      trim: rng.pick(trims),
      inner: rng.pick(INNER),
      frame: rng.chance(0.75) ? 'bone' : rng.pick(['wood', 'bark', 'snow'] as const),
      pattern: rng.pick(st.patterns),
      roof,
      roofColor: rng.pick(st.covers),
      height: rng.between(st.height[0], st.height[1]),
      floor: st.floor,
      signs: text && st.sign ? [signOn(p, p.front, text, st.sign.back, st.sign.ink)] : [],
      awnings: st.awning && rng.chance(0.85) ? [awningOver(p, openings, rng.pick(st.awning))] : [],
      openings,
    },
    p.name,
  );
}

const INNER: readonly Color[] = ['cream', 'mint', 'peach', 'bone', 'rose', 'sand', 'sky'];

/**
 * Boards and awnings are measured from the left as seen from outside. On the northern and eastern
 * side that is the opposite corner from the one openings are counted from.
 */
export function fromLeft(r: Rect, side: SideId, at: number, width: number): number {
  return side === Side.N || side === Side.E ? sideLength(r, side) - at - width : at;
}

export function signWidth(text: string): number {
  return Math.max(3, Math.ceil((text.length * 7 + 10) / 16));
}

/** A sign over the middle of a side, or with its first tile at `at`. */
export function signOn(r: Rect, side: SideId, text: string, back: Color, ink: Color, at = -1, lit = false): Sign {
  const n = sideLength(r, side);
  const width = Math.min(n, signWidth(text));
  const first = at < 0 ? Math.floor((n - width) / 2) : Math.min(at, n - width);
  return { text, side, from: fromLeft(r, side, first, width), width, back, ink, lit };
}

function awningOver(p: Plan, openings: readonly Opening[], color: Color): Awning {
  const n = sideLength(p, p.front);
  const front = openings.filter(o => o.side === p.front && o.kind !== Edge.Wall).map(o => o.at);
  const a = Math.max(0, Math.min(...front) - 1);
  const b = Math.min(n - 1, Math.max(...front) + 1);
  return { side: p.front, from: fromLeft(p, p.front, a, b - a + 1), width: b - a + 1, color };
}

/** Offset of the first door on a side, or -1. */
export function doorOn(w: World, b: Building, side: SideId): number {
  for (let at = 0; at < sideLength(b, side); at++) {
    const x = b.x + (alongX(side) ? at : side === Side.E ? b.w : 0);
    const y = b.y + (alongX(side) ? (side === Side.S ? b.l : 0) : at);
    if (EDGE_IS_DOOR[(alongX(side) ? w.edgeN : w.edgeW)[y * MAP + x]]) return at;
  }
  return -1;
}

/** Windows and doors of a whole building: the front by its style, the rest by habit. */
export function openingsFor(st: Style, p: Plan, rng: Rng): Opening[] {
  const out: Opening[] = [];
  const n = sideLength(p, p.front);
  const flip = rng.chance(0.5);
  const add = (side: SideId, at: number, kind: number): void => void out.push({ side, at, kind });
  for (const [at, kind] of FRONTS[st.front](n, rng)) add(p.front, flip ? n - 1 - at : at, kind);
  for (let k = 1; k < 4; k++) {
    const side = ((p.front + k) % 4) as SideId;
    const len = sideLength(p, side);
    const back = k === 2;
    // A way out at the back, so that no room is a trap.
    const door = back && len > 5 ? rng.between(2, len - 3) : -9;
    if (door > 0) add(side, door, Edge.Door);
    if (st.dim) {
      if (k === 1 && len > 8) add(side, rng.between(3, len - 4), Edge.Door);
      if (!back && len > 6) add(side, 1, Edge.Bars);
      continue;
    }
    const step = len > 14 ? 2 : rng.between(2, 3);
    for (let at = 1 + (len > 6 ? rng.int(2) : 0); at < len - 1; at += step)
      if (Math.abs(at - door) > 1) add(side, at, pane(rng));
  }
  return out;
}

/** The town has had two bad weeks: some glass is gone, some is nailed shut. */
function pane(rng: Rng): number {
  const r = rng.float();
  return r < 0.09 ? Edge.WindowBroken : r < 0.17 ? Edge.Boarded : Edge.Window;
}

function door(rng: Rng): number {
  const r = rng.float();
  return r < 0.08 ? Edge.DoorOpen : r < 0.13 ? Edge.DoorBroken : Edge.Door;
}

type Front = (n: number, rng: Rng) => [number, number][];

const FRONTS: Record<Style['front'], Front> = {
  shop: (n, rng) => {
    const glass = Math.min(n - 4, 6);
    const out: [number, number][] = [];
    for (let at = 1; at <= glass; at++)
      out.push([at, rng.chance(0.14) ? Edge.ShopBroken : rng.chance(0.06) ? Edge.Boarded : Edge.Shop]);
    out.push([glass + 2, door(rng)]);
    if (n - glass > 5) out.push([n - 2, pane(rng)]);
    return out;
  },
  home: (n, rng) => {
    if (n < 6) {
      const at = rng.between(1, n - 2);
      return [
        [at, door(rng)],
        [at < n / 2 ? n - 2 : 1, pane(rng)],
      ].filter(([a], k, all) => k === 0 || Math.abs(a - all[0][0]) > 1) as [number, number][];
    }
    const at = rng.between(2, n - 3);
    const out: [number, number][] = [[at, door(rng)]];
    for (let k = at - 2; k > 0; k -= 2) out.push([k, pane(rng)]);
    for (let k = at + 2; k < n - 1; k += 2) out.push([k, pane(rng)]);
    return out;
  },
  hall: (n, rng) => {
    const mid = n >> 1;
    const state = door(rng);
    const out: [number, number][] = [
      [mid - 1, state],
      [mid, state],
    ];
    for (let at = mid - 3; at > 0; at -= 2) out.push([at, pane(rng)]);
    for (let at = mid + 2; at < n - 1; at += 2) out.push([at, pane(rng)]);
    return out;
  },
  works: (n, rng) => {
    const out: [number, number][] = [];
    const gates = n >= 12 ? 2 : 1;
    for (let g = 0; g < gates; g++) {
      const kind = rng.chance(0.2) ? Edge.GarageOpen : Edge.Garage;
      for (let k = 0; k < 3; k++) out.push([1 + g * 4 + k, kind]);
    }
    out.push([gates * 4 + 1, door(rng)]);
    for (let at = gates * 4 + 3; at < n - 1; at += 2) out.push([at, pane(rng)]);
    return out;
  },
};
