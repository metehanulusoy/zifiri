import { STRUCTURES } from '../data/structures.ts';
import { EDGE_IS_DOOR, MAP, SIZE, SUB, SUBS, TILE, WALL_T } from '../world/grid.ts';
import { edgeBetween, edgeKind, edgeStops, solidStops, TILES, type WhoId } from './gridmap.ts';
import type { Sim } from './sim.ts';

const HALF = WALL_T / 2;

/** Result of the last call to `settle`; reused so that nothing is allocated. */
export const contact = {
  x: 0,
  y: 0,
  /** Edge pushed against, -1 for none. */ edge: -1,
  /** Solid thing touched. */ solid: false,
};
/** Has the circle come so near to any box since `settle` began that a corner could matter? */
let close = false;

/** Pushes a circle out of a box. Faces before corners, so that sliding along a wall never snags. */
function box(x0: number, y0: number, x1: number, y1: number, r: number, corners: boolean): boolean {
  const { x, y } = contact;
  if (x <= x0 - r || x >= x1 + r || y <= y0 - r || y >= y1 + r) return false;
  close = true;
  const insideX = x >= x0 && x <= x1;
  const insideY = y >= y0 && y <= y1;
  if (insideX || insideY) {
    if (corners) return false;
    const left = x - (x0 - r);
    const right = x1 + r - x;
    const up = y - (y0 - r);
    const down = y1 + r - y;
    if (insideX && (!insideY || Math.min(up, down) <= Math.min(left, right)))
      contact.y = up < down ? y0 - r : y1 + r;
    else contact.x = left < right ? x0 - r : x1 + r;
    return true;
  }
  if (!corners) return false;
  const cx = x < x0 ? x0 : x1;
  const cy = y < y0 ? y0 : y1;
  const dx = x - cx;
  const dy = y - cy;
  const d2 = dx * dx + dy * dy;
  if (d2 >= r * r || d2 === 0) return false;
  const d = Math.sqrt(d2);
  contact.x = cx + (dx / d) * r;
  contact.y = cy + (dy / d) * r;
  return true;
}

/** Moves a circle that was just displaced to (x, y) out of walls, furniture and structures. */
export function settle(sim: Sim, x: number, y: number, r: number, who: WhoId): void {
  contact.x = x < 12 ? 12 : x > SIZE - 12 ? SIZE - 12 : x;
  contact.y = y < 12 ? 12 : y > SIZE - 12 ? SIZE - 12 : y;
  contact.edge = -1;
  contact.solid = false;
  if (sim.grid.near[Math.floor(contact.y / TILE) * MAP + Math.floor(contact.x / TILE)] === 0) return;
  close = false;
  edges(sim, r, who, false);
  solids(sim, r, who, false);
  // Most of the time nothing is near enough: the circle has not moved, and no corner can be nearer than its box.
  if (!close) return;
  edges(sim, r, who, true);
  solids(sim, r, who, true);
}

/** Does the wall go on past the end of this piece that lies nearer to the circle? Then that end is a seam, no corner. */
const goesOn = (sim: Sim, key: number, next: number, along: number, who: WhoId): boolean =>
  (along < 0 && edgeStops(sim, key - next, who)) || (along > TILE && edgeStops(sim, key + next, who));

function edges(sim: Sim, r: number, who: WhoId, corners: boolean): void {
  const reach = r + HALF;
  const jr = Math.round(contact.y / TILE);
  if (Math.abs(contact.y - jr * TILE) < reach && jr > 0 && jr < MAP) {
    const i1 = Math.floor((contact.x + r) / TILE);
    for (let i = Math.max(0, Math.floor((contact.x - r) / TILE)); i <= Math.min(MAP - 1, i1); i++) {
      const key = jr * MAP + i;
      if (
        edgeStops(sim, key, who) &&
        !(corners && goesOn(sim, key, 1, contact.x - i * TILE, who)) &&
        box(i * TILE, jr * TILE - HALF, i * TILE + TILE, jr * TILE + HALF, r, corners)
      )
        contact.edge = key;
    }
  }
  const ir = Math.round(contact.x / TILE);
  if (Math.abs(contact.x - ir * TILE) < reach && ir > 0 && ir < MAP) {
    const j1 = Math.floor((contact.y + r) / TILE);
    for (let j = Math.max(0, Math.floor((contact.y - r) / TILE)); j <= Math.min(MAP - 1, j1); j++) {
      const key = TILES + j * MAP + ir;
      if (
        edgeStops(sim, key, who) &&
        !(corners && goesOn(sim, key, MAP, contact.y - j * TILE, who)) &&
        box(ir * TILE - HALF, j * TILE, ir * TILE + HALF, j * TILE + TILE, r, corners)
      )
        contact.edge = key;
    }
  }
}

/** The same for a cell of furniture: one more cell beside it hides the corner that points at the circle. */
function hides(solid: Uint8Array, i: number, j: number, who: WhoId): boolean {
  const { x, y } = contact;
  const dx = x < i * SUB ? -1 : x > i * SUB + SUB ? 1 : 0;
  const dy = y < j * SUB ? -1 : y > j * SUB + SUB ? 1 : 0;
  const at = j * SUBS + i;
  return (dx !== 0 && solidStops(solid[at + dx], who)) || (dy !== 0 && solidStops(solid[at + dy * SUBS], who));
}

function solids(sim: Sim, r: number, who: WhoId, corners: boolean): void {
  const { solid } = sim.world;
  const i1 = Math.min(SUBS - 1, Math.floor((contact.x + r) / SUB));
  const j1 = Math.min(SUBS - 1, Math.floor((contact.y + r) / SUB));
  for (let j = Math.max(0, Math.floor((contact.y - r) / SUB)); j <= j1; j++)
    for (let i = Math.max(0, Math.floor((contact.x - r) / SUB)); i <= i1; i++)
      if (
        solidStops(solid[j * SUBS + i], who) &&
        !(corners && hides(solid, i, j, who)) &&
        box(i * SUB, j * SUB, i * SUB + SUB, j * SUB + SUB, r, corners)
      )
        contact.solid = true;
  const { tile } = sim.grid;
  const tx1 = Math.min(MAP - 1, Math.floor((contact.x + r) / TILE));
  const ty1 = Math.min(MAP - 1, Math.floor((contact.y + r) / TILE));
  for (let ty = Math.max(0, Math.floor((contact.y - r) / TILE)); ty <= ty1; ty++)
    for (let tx = Math.max(0, Math.floor((contact.x - r) / TILE)); tx <= tx1; tx++) {
      const id = tile[ty * MAP + tx];
      if (id === 0) continue;
      const st = sim.s.structures[id - 1];
      if (
        st &&
        STRUCTURES[st.kind].solid &&
        box(tx * TILE + 2, ty * TILE + 2, tx * TILE + 14, ty * TILE + 14, r, corners)
      )
        contact.solid = true;
    }
}

/** Is there room for a circle here? */
export function isFree(sim: Sim, x: number, y: number, r: number, who: WhoId): boolean {
  if (x < 12 || y < 12 || x > SIZE - 12 || y > SIZE - 12) return false;
  settle(sim, x, y, r, who);
  return Math.abs(contact.x - x) < 0.01 && Math.abs(contact.y - y) < 0.01;
}

/** A body is led aside this far at most, and out of a niche no wider than that. */
const LEAD = 7;
const NICHE = 9;
/** Round something no wider than himself he gets from anywhere: from side to side it takes him this much. */
const POST = 18;
/** Beside the edge it has to be free this far ahead, or he would only be led into the next niche. */
const BEYOND = 9;
/** Whoever slides along the wall faster than this share of his push does not mean what lies behind him. */
const SLANT = 0.45;

/** Steps to one side until the way ahead is free, and until that side itself is closed; 0 for not within reach. */
const side = { open: 0, end: 0 };

/** Feels along the wall in steps of (sx, sy) for a place from which it goes on towards (ax, ay). */
function feel(
  sim: Sim,
  x: number,
  y: number,
  sx: number,
  sy: number,
  ax: number,
  ay: number,
  r: number,
  who: WhoId,
): void {
  side.open = side.end = 0;
  for (let k = 1; k <= POST; k++) {
    settle(sim, x + sx, y + sy, r, who);
    // A corner gives way a little, a wall does not.
    if ((contact.x - x) * sx + (contact.y - y) * sy < 0.2) {
      side.end = k;
      return;
    }
    x = contact.x;
    y = contact.y;
    let open = true;
    for (let d = BEYOND / 3; open && d <= BEYOND; d += BEYOND / 3)
      open = isFree(sim, x + ax * d, y + ay * d, r, who);
    if (open) {
      side.open = k;
      return;
    }
  }
}

/** Does the step from the tile at (x, y) towards (ax, ay) lead through the frame of a door? */
function isDoorway(sim: Sim, x: number, y: number, ax: number, ay: number): boolean {
  const tile = Math.floor(y / TILE) * MAP + Math.floor(x / TILE);
  return EDGE_IS_DOOR[edgeKind(sim.world, edgeBetween(tile, tile + ay * MAP + ax))] === 1;
}

/**
 * Somebody at (x, y) pushes towards (wx, wy) against the edge of an opening, a post or a corner. Returns the way round
 * it across the axis he pushes along most, in pixels with their sign, or 0 when it takes more than a small step. An
 * open door draws him from further off: whoever pushes against the wall right beside it means the door.
 */
export function wayRound(sim: Sim, x: number, y: number, wx: number, wy: number, r: number, who: WhoId): number {
  const level = Math.abs(wx) > Math.abs(wy);
  const across = level ? wy : wx;
  const ahead = level ? wx : wy;
  const by = across < 0 ? -1 : 1;
  const on = ahead < 0 ? -1 : 1;
  const [sx, sy, ax, ay] = level ? [0, by, on, 0] : [by, 0, 0, on];
  feel(sim, x, y, sx, sy, ax, ay, r, who);
  const { open, end } = side;
  feel(sim, x, y, -sx, -sy, ax, ay, r, who);
  const back = side.open;
  // Against his push only when that is nearly straight, for a hair's breadth, or out of a niche that would hold him.
  const straight = Math.abs(across) <= SLANT * Math.abs(ahead);
  const may = straight || (back > 0 && back <= 2) || (end > 0 && end + back <= NICHE);
  const way = back > 0 && may && (open === 0 || back < open) ? -back : open;
  const near = Math.abs(way) <= LEAD || (open > 0 && back > 0 && open + back <= POST);
  const door = (way > 0 || (way < 0 && straight)) && isDoorway(sim, x + sx * way, y + sy * way, ax, ay);
  return near || door ? way * by : 0;
}
