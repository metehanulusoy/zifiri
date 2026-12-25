import { dcos, dsin } from '../core/dmath.ts';
import { EDGE_BLOCKS, Edge, MAP, SUB, SUBS, TILE } from '../world/grid.ts';
import { edgeBetween, edgeKind, edgeStops, solidStops, type WhoId } from './gridmap.ts';
import type { Sim } from './sim.ts';

/** On somebody's toes, or as close as this to where the pointer rests: there is no question about the direction. */
const TOES = 6;
const POINTED = 12;

/** Cosine between where the player looks and where a thing lies: 1 straight ahead of him or under his pointer. */
export function ahead(sim: Sim, x: number, y: number): number {
  const { player: p } = sim.s;
  const { ax, ay } = sim.input;
  const dx = x - p.x;
  const dy = y - p.y;
  const d = Math.sqrt(dx * dx + dy * dy);
  if (d < TOES || (dx - ax) ** 2 + (dy - ay) ** 2 < POINTED * POINTED) return 1;
  return (dx * dcos(p.angle) + dy * dsin(p.angle)) / d;
}

/** Everything the player builds is chest high: both sides can hit each other across it. Only the house is closed. */
function closed(sim: Sim, key: number): boolean {
  const kind = edgeKind(sim.world, key);
  if (kind === Edge.WindowBroken || kind === Edge.ShopBroken || kind === Edge.Fence || kind === Edge.Chain)
    return false;
  return EDGE_BLOCKS[kind] === 1;
}

const SHUT_DOORS = new Set<number>([Edge.Door, Edge.DoorLocked, Edge.Garage]);

/** Is this a door that stands shut behind the player's own boards? Neither a blow nor a bullet gets past it. */
export const keptIn = (sim: Sim, key: number): boolean =>
  key >= 0 && sim.grid.edge[key] !== 0 && SHUT_DOORS.has(edgeKind(sim.world, key));

/** Can a blow get from one point to another a few steps away? */
export function strikes(sim: Sim, x0: number, y0: number, x1: number, y1: number): boolean {
  return march(x0, y0, x1, y1, (a, b) => !closed(sim, edgeBetween(a, b)));
}

/** Does something the player has built stand between two points a few steps apart? */
export function overWall(sim: Sim, x0: number, y0: number, x1: number, y1: number): boolean {
  return !march(x0, y0, x1, y1, (a, b) => sim.grid.edge[edgeBetween(a, b)] === 0);
}

/** Is no wall, fence or closed door on the straight line? Trees and furniture do not count. */
export function noWall(sim: Sim, x0: number, y0: number, x1: number, y1: number, who: WhoId): boolean {
  return march(x0, y0, x1, y1, (a, b) => !edgeStops(sim, edgeBetween(a, b), who));
}

/** Walks from tile to tile along a short line; `pass` is asked for every border crossed. */
function march(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  pass: (from: number, to: number) => boolean,
): boolean {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const n = Math.max(1, Math.ceil(Math.sqrt(dx * dx + dy * dy) / 4));
  let tx = Math.floor(x0 / TILE);
  let ty = Math.floor(y0 / TILE);
  for (let k = 1; k <= n; k++) {
    const nx = Math.floor((x0 + (dx * k) / n) / TILE);
    const ny = Math.floor((y0 + (dy * k) / n) / TILE);
    if (nx === tx && ny === ty) continue;
    if (nx < 0 || ny < 0 || nx >= MAP || ny >= MAP) return false;
    const from = ty * MAP + tx;
    const to = ny * MAP + nx;
    if (nx === tx || ny === ty) {
      if (!pass(from, to)) return false;
    } else {
      // Round a corner the border that the line meets first counts, so that both ends see the same.
      const ax = (Math.max(tx, nx) * TILE - x0) / dx;
      const ay = (Math.max(ty, ny) * TILE - y0) / dy;
      const via = ax < ay ? ty * MAP + nx : ny * MAP + tx;
      if (!pass(from, via) || !pass(via, to)) return false;
    }
    tx = nx;
    ty = ny;
  }
  return true;
}

/**
 * Is the straight way free for a walker? Cheap on open ground, exact near walls and furniture.
 * `half` is the body radius.
 */
export function openLine(sim: Sim, x0: number, y0: number, x1: number, y1: number, who: WhoId, half = 4): boolean {
  const { near } = sim.grid;
  const { solid } = sim.world;
  const dx = x1 - x0;
  const dy = y1 - y0;
  const d = Math.sqrt(dx * dx + dy * dy);
  if (d < 1) return true;
  const n = Math.ceil(d / 5);
  const sx = (-dy / d) * half;
  const sy = (dx / d) * half;
  let tile = Math.floor(y0 / TILE) * MAP + Math.floor(x0 / TILE);
  for (let k = 1; k <= n; k++) {
    const x = x0 + (dx * k) / n;
    const y = y0 + (dy * k) / n;
    const tx = Math.floor(x / TILE);
    const ty = Math.floor(y / TILE);
    if (tx < 0 || ty < 0 || tx >= MAP || ty >= MAP) return false;
    const t = ty * MAP + tx;
    if (near[t] === 0 && near[tile] === 0) {
      tile = t;
      continue;
    }
    if (t !== tile) {
      const px = tile % MAP;
      const py = (tile - px) / MAP;
      if (tx !== px && edgeStops(sim, edgeBetween(tile, py * MAP + tx), who)) return false;
      if (ty !== py && edgeStops(sim, edgeBetween(py * MAP + tx, t), who)) return false;
      tile = t;
    }
    if (sim.grid.tile[t] !== 0) return false;
    const left = Math.floor((y - sy) / SUB) * SUBS + Math.floor((x - sx) / SUB);
    const right = Math.floor((y + sy) / SUB) * SUBS + Math.floor((x + sx) / SUB);
    if (solidStops(solid[left] ?? 1, who) || solidStops(solid[right] ?? 1, who)) return false;
  }
  return true;
}
