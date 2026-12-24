/** Checks for furnished buildings, shared by the tests of the interiors. */
import type { ContainerKind } from '../../src/data/loot-def.ts';
import { PLAYER } from '../../src/data/player.ts';
import { PROPS, type PropDef } from '../../src/data/props.ts';
import {
  Edge,
  edgeOf,
  MAP,
  Side,
  SUBS,
  type Building,
  type Room,
  type SideId,
  type World,
} from '../../src/world/grid.ts';
import { findProp, isOpenRoom } from '../../src/world/rooms.ts';

export const defs = PROPS as Record<string, PropDef | undefined>;
export const SIDES = [Side.N, Side.E, Side.S, Side.W] as const;

export function crowd(w: World, x: number, y: number): number {
  const q = y * 2 * SUBS + x * 2;
  const { solid } = w;
  return (solid[q] ? 1 : 0) + (solid[q + 1] ? 1 : 0) + (solid[q + SUBS] ? 1 : 0) + (solid[q + SUBS + 1] ? 1 : 0);
}

export function eachTile(b: Building, run: (x: number, y: number) => void): void {
  for (let y = b.y; y < b.y + b.l; y++) for (let x = b.x; x < b.x + b.w; x++) run(x, y);
}

const STEP = 4;
/** Openings somebody with hands gets through. Behind a lock there is a bonus, never a duty. */
const WAYS: ReadonlySet<number> = new Set([Edge.None, Edge.Door, Edge.DoorOpen, Edge.DoorBroken, Edge.Garage]);
/** Openings that a room has to keep joined, windows and shop panes to climb through included. */
const LEADS: ReadonlySet<number> = new Set([
  ...[Edge.Door, Edge.DoorOpen, Edge.DoorLocked, Edge.DoorBroken, Edge.Garage],
  ...[Edge.Window, Edge.WindowBroken, Edge.Shop, Edge.Boarded, Edge.Bars],
]);

/**
 * Walks a circle of the player's size through a building, in steps of four pixels from the inside of
 * every outer door. Returns whether a position was reached, counted from the north-western corner.
 */
function stroll(w: World, b: Building, more: readonly number[] = []): (x: number, y: number) => boolean {
  const cols = (b.w * 16) / STEP;
  const rows = (b.l * 16) / STEP;
  const pass = (e: number): boolean => WAYS.has(e) || more.includes(e);
  const r = PLAYER.radius;
  /** Is the wall on this side of a tile, `ex` by `ey` pixels long, solid and closer than the radius? */
  const touches = (x: number, y: number, side: SideId, ex: number, ey: number, px: number, py: number): boolean => {
    const dx = Math.max(x * 16 - px, 0, px - x * 16 - ex);
    const dy = Math.max(y * 16 - py, 0, py - y * 16 - ey);
    return dx * dx + dy * dy < r * r && !pass(edgeOf(w, x, y, side));
  };
  const stuck = (i: number, j: number): boolean => {
    const px = b.x * 16 + i * STEP;
    const py = b.y * 16 + j * STEP;
    for (let cy = Math.floor((py - r) / 8); cy <= Math.floor((py + r) / 8); cy++)
      for (let cx = Math.floor((px - r) / 8); cx <= Math.floor((px + r) / 8); cx++) {
        if (w.solid[cy * SUBS + cx] === 0) continue;
        const dx = Math.max(cx * 8 - px, 0, px - cx * 8 - 8);
        const dy = Math.max(cy * 8 - py, 0, py - cy * 8 - 8);
        if (dx * dx + dy * dy < r * r) return true;
      }
    const tx = Math.floor(px / 16);
    const ty = Math.floor(py / 16);
    for (let y = ty - 1; y <= ty + 1; y++)
      for (let x = tx - 1; x <= tx + 1; x++)
        if (touches(x, y, Side.N, 16, 0, px, py) || touches(x, y, Side.W, 0, 16, px, py)) return true;
    return false;
  };
  const seen = new Uint8Array(cols * rows);
  const queue: number[] = [];
  const visit = (i: number, j: number): void => {
    if (i < 0 || j < 0 || i >= cols || j >= rows || seen[j * cols + i] !== 0) return;
    seen[j * cols + i] = 1;
    if (stuck(i, j)) return;
    seen[j * cols + i] = 2;
    queue.push(j * cols + i);
  };
  eachTile(b, (x, y) => {
    for (const side of SIDES) {
      const out = w.building[(y + [-1, 0, 1, 0][side]) * MAP + x + [0, 1, 0, -1][side]] !== b.id;
      const e = edgeOf(w, x, y, side);
      if (out && (WAYS.has(e) || e === Edge.DoorLocked)) visit((x - b.x) * 4 + 2, (y - b.y) * 4 + 2);
    }
  });
  while (queue.length > 0) {
    const k = queue.pop()!;
    const [i, j] = [k % cols, Math.floor(k / cols)];
    visit(i + 1, j);
    visit(i - 1, j);
    visit(i, j + 1);
    visit(i, j - 1);
  }
  return (x, y) => {
    const i = Math.round((x - b.x * 16) / STEP);
    const j = Math.round((y - b.y * 16) / STEP);
    return i >= 0 && j >= 0 && i < cols && j < rows && seen[j * cols + i] === 2;
  };
}

/** Do whole free tiles, two cells wide, join everything that leads into this room? */
function roomy(w: World, r: Room): boolean {
  const doors: number[] = [];
  const free = new Set<number>();
  for (let y = r.y; y < r.y + r.l; y++)
    for (let x = r.x; x < r.x + r.w; x++) {
      if (crowd(w, x, y) === 0) free.add(y * MAP + x);
      if (SIDES.some(side => LEADS.has(edgeOf(w, x, y, side)))) doors.push(y * MAP + x);
    }
  const queue = doors.slice(0, 1);
  for (const i of queue) {
    if (!free.delete(i)) continue;
    const x = i % MAP;
    if (x > r.x) queue.push(i - 1);
    if (x < r.x + r.w - 1) queue.push(i + 1);
    queue.push(i - MAP, i + MAP);
  }
  return doors.every(i => !free.has(i) && crowd(w, i % MAP, Math.floor(i / MAP)) === 0);
}

/** Everything that is wrong with one furnished building. */
export function faults(w: World, b: Building): string[] {
  const out: string[] = [];
  const bad = (text: string): void => void out.push(`${b.kind} ${b.id} (${b.w} x ${b.l}): ${text}`);
  const rooms = w.rooms.filter(r => r.building === b.id);
  let floor = 0;
  for (const r of rooms) floor += r.w * r.l;
  if (floor !== b.w * b.l) bad('the rooms do not cover the floor');
  eachTile(b, (x, y) => {
    const id = w.room[y * MAP + x];
    if (w.rooms[id - 1]?.building !== b.id) bad(`no room at ${x},${y}`);
    for (const side of SIDES) {
      const e = edgeOf(w, x, y, side);
      if (e !== Edge.Wall && e !== Edge.Partition && e !== Edge.None && crowd(w, x, y) > 0)
        bad(`${x},${y} is blocked at an opening`);
    }
  });
  const locked = rooms.filter(r => !isOpenRoom(w, r));
  if (locked.length > 1) bad('more than one locked room');

  const walk = stroll(w, b);
  const open = new Set<number>();
  eachTile(b, (x, y) => {
    if (walk(x * 16 + 8, y * 16 + 8)) open.add(w.room[y * MAP + x]);
  });
  const all = locked.length > 0 ? stroll(w, b, [Edge.DoorLocked]) : walk;
  for (const r of rooms) {
    if (!locked.includes(r) && !open.has(r.id)) bad(`${r.kind} cannot be reached`);
    if (!roomy(w, r)) bad(`${r.kind} has no way of two free cells from door to door`);
  }

  let searched = 0;
  for (const p of w.props) {
    if (p.building !== b.id) continue;
    const def = defs[p.kind];
    if (!def) return [`unknown prop ${p.kind}`];
    const home = w.room[Math.floor(p.y / 16) * MAP + Math.floor(p.x / 16)];
    if (w.rooms[home - 1]?.building !== b.id) bad(`${p.kind} lies outside`);
    if (def.foot[0] > 0 && p.z === 0) {
      const [hx, hy] = p.rot & 1 ? [def.foot[1] / 2, def.foot[0] / 2] : [def.foot[0] / 2, def.foot[1] / 2];
      // Corner to corner in the same room means that no wall runs through it.
      const x0 = Math.round((p.x - hx) / 8) >> 1;
      const y0 = Math.round((p.y - hy) / 8) >> 1;
      const x1 = (Math.round((p.x + hx) / 8) - 1) >> 1;
      const y1 = (Math.round((p.y + hy) / 8) - 1) >> 1;
      if ([y0 * MAP + x0, y0 * MAP + x1, y1 * MAP + x0, y1 * MAP + x1].some(i => w.room[i] !== home))
        bad(`${p.kind} stands in a wall`);
    }
    if (def.loot === undefined) continue;
    let near = false;
    const ok = open.has(home) ? walk : all;
    for (let y = p.y - 28; y <= p.y + 28 && !near; y += 4)
      for (let x = p.x - 28; x <= p.x + 28 && !near; x += 4)
        near = (x - p.x) ** 2 + (y - p.y) ** 2 <= PLAYER.reach ** 2 && ok(x, y);
    if (!near) bad(`${p.kind} at ${p.x},${p.y} is out of reach`);
    if (near && open.has(home)) searched++;
  }
  if (searched === 0) bad('nothing to search');
  return out;
}

/** Containers this building ought to have in a room everybody can walk into, but has not. */
export function lacks(w: World, b: Building, need: readonly ContainerKind[]): string[] {
  return need
    .filter(loot =>
      findProp(w, b.id, loot).every(i => {
        const r = w.rooms[w.room[Math.floor(w.props[i].y / 16) * MAP + Math.floor(w.props[i].x / 16)] - 1];
        return !isOpenRoom(w, r);
      }),
    )
    .map(loot => `${b.kind} ${b.signs[0]?.text ?? ''} ${b.id} (${b.w} x ${b.l}): no ${loot}`);
}
