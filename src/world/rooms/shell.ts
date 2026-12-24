import { Edge, Side, edgeOf, type Building, type RoomKind, type SideId, type World } from '../grid.ts';

/** What an opening in the outer wall is good for. 0 means plain wall. */
export const Gap = { Pane: 1, Show: 2, Door: 3, Gate: 4 } as const;

const GAP_OF = new Uint8Array(32);
for (const k of [Edge.Window, Edge.WindowBroken, Edge.Boarded, Edge.Bars]) GAP_OF[k] = Gap.Pane;
for (const k of [Edge.Shop, Edge.ShopBroken]) GAP_OF[k] = Gap.Show;
for (const k of [Edge.None, Edge.Door, Edge.DoorOpen, Edge.DoorLocked, Edge.DoorBroken]) GAP_OF[k] = Gap.Door;
for (const k of [Edge.Garage, Edge.GarageOpen]) GAP_OF[k] = Gap.Gate;

export function gapOf(edge: number): number {
  return GAP_OF[edge];
}

/** One room on the plan, in tiles from the north-western corner of the building. */
export interface Cell {
  kind: RoomKind;
  role: string;
  x: number;
  y: number;
  w: number;
  l: number;
  /** Cells that are both open have no wall between them: a lobby and its corridor. */
  open: boolean;
}

/** The finished outer walls of a building, seen from inside. */
export interface Shell {
  w: World;
  b: Building;
  /** Openings by side, counted from the west or north corner. */
  gaps: readonly Uint8Array[];
  /** The side that faces the street. */
  front: SideId;
}

/**
 * The laboratory is shut with bars until the story opens it. The bars nearest to the middle of a side
 * are that door, so the plan has to treat them as one from the start.
 */
export function isBarredDoor(w: World, b: Building, side: SideId, at: number): boolean {
  if (b.kind !== 'lab' || edgeAt(w, b, side, at) !== Edge.Bars) return false;
  const n = side === Side.N || side === Side.S ? b.w : b.l;
  const mid = n >> 1;
  if (Math.abs(at - mid) > 2) return false;
  for (let i = 0; i < n; i++)
    if (Math.abs(i - mid) < Math.abs(at - mid) && edgeAt(w, b, side, i) === Edge.Bars) return false;
  return true;
}

const PULL = [0, 0.6, 4, 3, 5];

export function openShell(w: World, b: Building): Shell {
  const gaps: Uint8Array[] = [];
  let front: SideId = Side.S;
  let best = -1;
  for (const side of [2, 1, 0, 3] as const) {
    const n = side === Side.N || side === Side.S ? b.w : b.l;
    const list = new Uint8Array(n);
    let pull = b.signs.some(s => s.side === side) ? 9 : 0;
    for (let i = 0; i < n; i++) {
      const shut = isBarredDoor(w, b, side, i);
      if (shut) pull += 9;
      list[i] = shut ? Gap.Door : gapOf(edgeAt(w, b, side, i));
      pull += PULL[list[i]];
    }
    gaps[side] = list;
    if (pull > best) {
      best = pull;
      front = side;
    }
  }
  return { w, b, gaps, front };
}

/** Edge on the outer wall of a building, by side and tile offset. */
export function edgeAt(w: World, b: Building, side: SideId, at: number): number {
  if (side === Side.N) return edgeOf(w, b.x + at, b.y, side);
  if (side === Side.S) return edgeOf(w, b.x + at, b.y + b.l - 1, side);
  if (side === Side.W) return edgeOf(w, b.x, b.y + at, side);
  return edgeOf(w, b.x + b.w - 1, b.y + at, side);
}

/** Rectangle in street terms: u runs along the front, v goes from the front to the back. */
export interface Slab {
  u: number;
  v: number;
  du: number;
  dv: number;
}

/** Turns a rectangle measured from the front into one measured from the north-western corner. */
export function fromFront(
  front: SideId,
  w: number,
  l: number,
  r: Slab,
): { x: number; y: number; w: number; l: number } {
  if (front === Side.N) return { x: r.u, y: r.v, w: r.du, l: r.dv };
  if (front === Side.S) return { x: r.u, y: l - r.v - r.dv, w: r.du, l: r.dv };
  if (front === Side.W) return { x: r.v, y: r.u, w: r.dv, l: r.du };
  return { x: w - r.v - r.dv, y: r.u, w: r.dv, l: r.du };
}

/** Doors that a cell has on one side of the building. */
export function doorsOn(s: Shell, c: Cell, side: SideId): number {
  const { b } = s;
  const touches =
    side === Side.N
      ? c.y === 0
      : side === Side.S
        ? c.y + c.l === b.l
        : side === Side.W
          ? c.x === 0
          : c.x + c.w === b.w;
  if (!touches) return 0;
  const [from, len] = side === Side.N || side === Side.S ? [c.x, c.w] : [c.y, c.l];
  let n = 0;
  for (let i = from; i < from + len; i++) if (s.gaps[side][i] === Gap.Door) n++;
  return n;
}

/** Counts the openings of every sort that a cell has in the outer wall. */
export function gapsIn(s: Shell, c: Cell, out: Float64Array): void {
  out.fill(0);
  const { b, gaps } = s;
  if (c.y === 0) for (let i = c.x; i < c.x + c.w; i++) out[gaps[Side.N][i]]++;
  if (c.y + c.l === b.l) for (let i = c.x; i < c.x + c.w; i++) out[gaps[Side.S][i]]++;
  if (c.x === 0) for (let i = c.y; i < c.y + c.l; i++) out[gaps[Side.W][i]]++;
  if (c.x + c.w === b.w) for (let i = c.y; i < c.y + c.l; i++) out[gaps[Side.E][i]]++;
}
