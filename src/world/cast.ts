import { EDGE_OPAQUE, MAP, TILE, type World } from './grid.ts';

const EPS = 1e-9;

/** Edge that stopped the last ray, as an edge key (see sim/gridmap.ts), or -1. Reused, so read it at once. */
export const rayHit = { edge: -1 };

/**
 * Walks a ray over the tile grid and returns how far it gets before an edge of the given class
 * stops it. (dx, dy) must have length 1. Edges carry the walls, so no tile has to be sampled.
 */
export function castRay(
  w: World,
  x: number,
  y: number,
  dx: number,
  dy: number,
  max: number,
  stops: Uint8Array,
): number {
  let tx = Math.floor(x / TILE);
  let ty = Math.floor(y / TILE);
  if (tx < 0 || ty < 0 || tx >= MAP || ty >= MAP) return max;
  const sx = dx > 0 ? 1 : -1;
  const sy = dy > 0 ? 1 : -1;
  const ax = Math.abs(dx) < EPS ? Infinity : TILE / Math.abs(dx);
  const ay = Math.abs(dy) < EPS ? Infinity : TILE / Math.abs(dy);
  let nx = ax === Infinity ? Infinity : (dx > 0 ? (tx + 1) * TILE - x : x - tx * TILE) / Math.abs(dx);
  let ny = ay === Infinity ? Infinity : (dy > 0 ? (ty + 1) * TILE - y : y - ty * TILE) / Math.abs(dy);
  const { edgeN, edgeW } = w;
  rayHit.edge = -1;
  for (;;) {
    if (nx < ny) {
      if (nx >= max) return max;
      const line = dx > 0 ? tx + 1 : tx;
      if (line <= 0 || line >= MAP) return nx;
      if (stops[edgeW[ty * MAP + line]] === 1) {
        rayHit.edge = MAP * MAP + ty * MAP + line;
        return nx;
      }
      tx += sx;
      nx += ax;
    } else {
      if (ny >= max) return max;
      const line = dy > 0 ? ty + 1 : ty;
      if (line <= 0 || line >= MAP) return ny;
      if (stops[edgeN[line * MAP + tx]] === 1) {
        rayHit.edge = line * MAP + tx;
        return ny;
      }
      ty += sy;
      ny += ay;
    }
  }
}

/** True when nothing opaque stands between two points. */
export function sees(
  w: World,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  stops: Uint8Array = EDGE_OPAQUE,
): boolean {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const d = Math.sqrt(dx * dx + dy * dy);
  return d < 1 || castRay(w, x0, y0, dx / d, dy / d, d, stops) >= d;
}
