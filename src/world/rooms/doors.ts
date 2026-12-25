import type { Rng } from '../../core/rng.ts';
import { Edge, setEdge, Side, type SideId } from '../grid.ts';
import { gapsIn, type Cell, type Shell } from './shell.ts';

/** A way between two rooms, stored with the tile on the side of the first one. */
export interface Link {
  a: number;
  b: number;
  x: number;
  y: number;
  side: SideId;
  kind: number;
}

export interface Links {
  list: Link[];
  /** Room that can only be entered through a locked door, or -1. */
  locked: number;
}

interface Border {
  a: number;
  b: number;
  cost: number;
  spots: { x: number; y: number; side: SideId }[];
}

/** How natural a door between two sorts of rooms is; small numbers win. */
const BOND: Record<string, number> = {
  'bathroom living': 4,
  'bathroom kitchen': 13,
  'bathroom bedroom': 3.4,
  'bathroom shop': 5,
  'bathroom storage': 5,
  'bathroom garage': 3,
  'bathroom workshop': 3,
  'bathroom bathroom': 16,
  'bedroom living': 2,
  'bedroom kitchen': 7,
  'bedroom bedroom': 9,
  'bedroom storage': 6,
  'garage kitchen': 2.4,
  'bedroom garage': 2.6,
  'kitchen living': 1,
  'kitchen storage': 2.2,
  'kitchen shop': 1.4,
  'living storage': 3,
  'shop storage': 1,
  'shop workshop': 1.4,
  'office shop': 2,
  'pharmacy storage': 1,
  'storage storage': 7,
  'storage workshop': 1.2,
  'classroom classroom': 14,
  'patient patient': 10,
  'patient ward': 8,
  'office workshop': 1.6,
};

/** Rooms that keep their air to themselves: a door and no arch, pulled shut and never locked. */
const SEALED: ReadonlySet<string> = new Set(['teaLab', 'oxidation']);

function bond(a: Cell, b: Cell): number {
  if (a.open && b.open) return 0;
  if (a.kind === 'hall' || b.kind === 'hall') return 1;
  return BOND[[a.kind, b.kind].sort().join(' ')] ?? 5;
}

/** Inner walls between all rooms that are not open to each other. */
function wallUp(s: Shell, cells: Cell[]): Border[] {
  const borders = bordersOf(cells);
  for (const r of borders) {
    if (cells[r.a].open && cells[r.b].open) continue;
    for (const p of r.spots) set(s, p, Edge.Partition);
  }
  return borders;
}

/** Inner walls with doors that somebody else has chosen. */
export function join(s: Shell, cells: Cell[], list: readonly Link[]): void {
  wallUp(s, cells);
  for (const k of list) set(s, k, k.kind);
}

/** Puts up the inner walls and leaves a way from every room to every other. */
export function connect(s: Shell, cells: Cell[], rng: Rng, mayLock: boolean): Links {
  const borders = wallUp(s, cells);
  for (const r of borders)
    r.cost = bond(cells[r.a], cells[r.b]) + rng.float() * 0.8 + (r.spots.length < 2 ? 1.5 : 0);
  borders.sort((p, q) => p.cost - q.cost || p.a - q.a || p.b - q.b);

  // Cheapest net that joins everything (Kruskal), then now and then one more door for a second way out.
  const group = cells.map((_, i) => i);
  const find = (i: number): number => {
    while (group[i] !== i) i = group[i];
    return i;
  };
  const used: Border[] = [];
  const spare: Border[] = [];
  for (const r of borders) {
    const x = find(r.a);
    const y = find(r.b);
    if (x === y) spare.push(r);
    else {
      group[x] = y;
      used.push(r);
    }
  }
  const round = spare.find(r => r.cost < 3.2 && !(cells[r.a].open && cells[r.b].open));
  if (round && rng.chance(0.45)) used.push(round);

  const busy = new Set<number>();
  const list: Link[] = [];
  for (const r of used) {
    if (cells[r.a].open && cells[r.b].open) continue;
    const p = rng.pick(bestSpots(r, busy));
    const wide = arch(cells[r.a], cells[r.b], r, rng);
    const shut = SEALED.has(cells[r.a].role) || SEALED.has(cells[r.b].role);
    const kind = wide ? Edge.None : shut || rng.chance(0.16) ? Edge.Door : Edge.DoorOpen;
    for (const q of wide ? pair(r, p) : [p]) {
      list.push({ a: r.a, b: r.b, x: q.x, y: q.y, side: q.side, kind });
      busy.add(q.y * 64 + q.x);
      busy.add((q.y + (q.side === Side.S ? 1 : 0)) * 64 + q.x + (q.side === Side.E ? 1 : 0));
    }
  }
  const locked = mayLock ? pickLocked(s, cells, list, rng) : -1;
  if (locked >= 0) for (const k of list) if (k.a === locked || k.b === locked) k.kind = Edge.DoorLocked;
  for (const k of list) set(s, k, k.kind);
  return { list, locked };
}

function set(s: Shell, p: { x: number; y: number; side: SideId }, kind: number): void {
  setEdge(s.w, s.b.x + p.x, s.b.y + p.y, p.side, kind);
}

/** Shared walls of all neighbours. A spot is a tile of the room with the lower number and the side to cross. */
function bordersOf(cells: Cell[]): Border[] {
  const out: Border[] = [];
  for (let a = 0; a < cells.length; a++)
    for (let b = a + 1; b < cells.length; b++) {
      const p = cells[a];
      const q = cells[b];
      const spots: Border['spots'] = [];
      const x0 = Math.max(p.x, q.x);
      const x1 = Math.min(p.x + p.w, q.x + q.w);
      const y0 = Math.max(p.y, q.y);
      const y1 = Math.min(p.y + p.l, q.y + q.l);
      if (p.y + p.l === q.y) for (let x = x0; x < x1; x++) spots.push({ x, y: q.y - 1, side: Side.S });
      else if (q.y + q.l === p.y) for (let x = x0; x < x1; x++) spots.push({ x, y: p.y, side: Side.N });
      else if (p.x + p.w === q.x) for (let y = y0; y < y1; y++) spots.push({ x: q.x - 1, y, side: Side.E });
      else if (q.x + q.w === p.x) for (let y = y0; y < y1; y++) spots.push({ x: p.x, y, side: Side.W });
      if (spots.length > 0) out.push({ a, b, cost: 0, spots });
    }
  return out;
}

/** Doors sit near the end of a wall, so that the rest of it can take furniture. */
function bestSpots(r: Border, busy: Set<number>): Border['spots'] {
  const n = r.spots.length;
  const score = (p: { x: number; y: number }, i: number): number => {
    const end = Math.min(i, n - 1 - i);
    return (end === 0 ? 2 : end === 1 ? 2.5 : n > 7 ? 1.5 : 0) + (busy.has(p.y * 64 + p.x) ? 1.2 : 0);
  };
  const list = r.spots.map(score);
  const top = Math.max(...list);
  return r.spots.filter((_, i) => list[i] >= top - 0.6);
}

function arch(a: Cell, b: Cell, r: Border, rng: Rng): boolean {
  if (r.spots.length < 5 || SEALED.has(a.role) || SEALED.has(b.role)) return false;
  const k = [a.kind, b.kind].sort().join(' ');
  if (k === 'kitchen living') return rng.chance(0.4);
  if (k === 'storage workshop') return rng.chance(0.5);
  return false;
}

function pair(r: Border, p: Border['spots'][number]): Border['spots'] {
  const i = r.spots.indexOf(p);
  const j = i + 1 < r.spots.length ? i + 1 : i - 1;
  return [p, r.spots[j]];
}

const g = new Float64Array(5);

/** Rooms of everyday use: a house without its kitchen would have nowhere else to keep the food. */
const NEVER_LOCKED: ReadonlySet<string> = new Set(['hall', 'bathroom', 'kitchen']);

/** A quiet room at the end of the way, without a door or a window of its own, may stay locked. */
function pickLocked(s: Shell, cells: Cell[], list: Link[], rng: Rng): number {
  if (cells.length < 3 || !rng.chance(0.3)) return -1;
  const good: number[] = [];
  cells.forEach((c, i) => {
    if (i === 0 || c.open || NEVER_LOCKED.has(c.kind) || SEALED.has(c.role)) return;
    const mine = list.filter(k => k.a === i || k.b === i);
    if (mine.length !== 1 || mine[0].kind === Edge.None) return;
    gapsIn(s, c, g);
    if (g[2] + g[3] + g[4] === 0 && g[1] < 2) good.push(i);
  });
  return good.length > 0 ? rng.pick(good) : -1;
}
