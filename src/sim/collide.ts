import { STRUCTURES } from '../data/structures.ts';
import { MAP, SIZE, SUB, SUBS, TILE, WALL_T } from '../world/grid.ts';
import { edgeStops, solidStops, TILES, type WhoId } from './gridmap.ts';
import type { Sim } from './sim.ts';

const HALF = WALL_T / 2;

/** Result of the last call to `settle`; reused so that nothing is allocated. */
export const contact = {
  x: 0,
  y: 0,
  /** Edge pushed against, -1 for none. */ edge: -1,
  /** Solid thing touched. */ solid: false,
};

/** Pushes a circle out of a box. Faces before corners, so that sliding along a wall never snags. */
function box(x0: number, y0: number, x1: number, y1: number, r: number, corners: boolean): boolean {
  const { x, y } = contact;
  if (x <= x0 - r || x >= x1 + r || y <= y0 - r || y >= y1 + r) return false;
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
  edges(sim, r, who, false);
  solids(sim, r, who, false);
  edges(sim, r, who, true);
  solids(sim, r, who, true);
}

function edges(sim: Sim, r: number, who: WhoId, corners: boolean): void {
  const reach = r + HALF;
  const jr = Math.round(contact.y / TILE);
  if (Math.abs(contact.y - jr * TILE) < reach && jr > 0 && jr < MAP) {
    const i1 = Math.floor((contact.x + r) / TILE);
    for (let i = Math.max(0, Math.floor((contact.x - r) / TILE)); i <= Math.min(MAP - 1, i1); i++) {
      const key = jr * MAP + i;
      if (
        edgeStops(sim, key, who) &&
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
        box(ir * TILE - HALF, j * TILE, ir * TILE + HALF, j * TILE + TILE, r, corners)
      )
        contact.edge = key;
    }
  }
}

function solids(sim: Sim, r: number, who: WhoId, corners: boolean): void {
  const { solid } = sim.world;
  const i1 = Math.min(SUBS - 1, Math.floor((contact.x + r) / SUB));
  const j1 = Math.min(SUBS - 1, Math.floor((contact.y + r) / SUB));
  for (let j = Math.max(0, Math.floor((contact.y - r) / SUB)); j <= j1; j++)
    for (let i = Math.max(0, Math.floor((contact.x - r) / SUB)); i <= i1; i++)
      if (solidStops(solid[j * SUBS + i], who) && box(i * SUB, j * SUB, i * SUB + SUB, j * SUB + SUB, r, corners))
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
