import { edgeBetween, edgeCentre, edgeKind, edgeStops, Who } from '../../sim/gridmap.ts';
import type { Sim } from '../../sim/sim.ts';
import { EDGE_IS_DOOR, MAP, TILE, type World } from '../../world/grid.ts';

export interface Door {
  /** Middle of the doorway. */
  x: number;
  y: number;
}

const tileOf = (x: number, y: number): number => Math.floor(y / TILE) * MAP + Math.floor(x / TILE);

/** The tiles a place belongs to: a door or a window lies between two of them. */
function tilesAt(x: number, y: number): number[] {
  const at = tileOf(x, y);
  return [at, ...(x % TILE === 0 ? [at - 1] : []), ...(y % TILE === 0 ? [at - MAP] : [])];
}

/** Can the player get through here? A shut door can be opened, but not one with his own planks before it. */
const passable = (sim: Sim, key: number): boolean =>
  (EDGE_IS_DOOR[edgeKind(sim.world, key)] === 1 && sim.grid.edge[key] === 0) || !edgeStops(sim, key, Who.Friend);

/** Walks through the house until it meets the place, or else every way out, and remembers the first door of the best. */
function search(sim: Sim, from: number, x: number, y: number): Door | null {
  const { world } = sim;
  const house = world.building[from];
  if (house === 0) return null;
  const goals = tilesAt(x, y).filter(q => world.building[q] === house);
  const came = new Map([[from, { back: from, steps: 0 }]]);
  let end = -1;
  let out = -1;
  let best = Infinity;
  for (const [tile, { steps }] of came) {
    if (goals.includes(tile)) {
      end = tile;
      out = -1;
      break;
    }
    for (const next of [tile - 1, tile + 1, tile - MAP, tile + MAP]) {
      const key = edgeBetween(tile, next);
      if (came.has(next) || !passable(sim, key)) continue;
      if (world.building[next] === house) {
        came.set(next, { back: tile, steps: steps + 1 });
        continue;
      }
      // Outside it goes on as the crow flies.
      const [ex, ey] = edgeCentre(key);
      const far = steps * TILE + Math.hypot(ex - x, ey - y);
      if (goals.length > 0 || far >= best) continue;
      best = far;
      end = tile;
      out = key;
    }
  }
  let door = EDGE_IS_DOOR[edgeKind(world, Math.max(0, out))] === 1 ? out : -1;
  for (let tile = end; tile >= 0 && tile !== from;) {
    const { back } = came.get(tile)!;
    const key = edgeBetween(back, tile);
    if (EDGE_IS_DOOR[edgeKind(world, key)] === 1) door = key;
    tile = back;
  }
  if (door < 0) return null;
  const [dx, dy] = edgeCentre(door);
  return { x: dx, y: dy };
}

const last = { world: null as World | null, from: -1, x: NaN, y: NaN, version: -1, door: null as Door | null };

/** The middle of the tile will do, but a place on the line between two tiles stays there. */
const about = (k: number): number => (k % TILE === 0 ? k : (Math.floor(k / TILE) + 0.5) * TILE);

/**
 * The next door on the way to a place, for somebody inside a house. Null when nothing but floor lies in between, when
 * no way leads there, and outdoors. It is asked for in every frame, so the last answer is kept.
 */
export function nextDoor(sim: Sim, goalX: number, goalY: number): Door | null {
  const { player: p } = sim.s;
  const { world, grid } = sim;
  const from = tileOf(p.x, p.y);
  const [x, y] = [about(goalX), about(goalY)];
  const known = last.world === world && last.from === from && last.x === x && last.y === y;
  if (!known || last.version !== grid.version)
    Object.assign(last, { world, from, x, y, version: grid.version, door: search(sim, from, x, y) });
  return last.door;
}
