import { datan2, dcos, dsin, TAU } from '../../core/dmath.ts';
import { PACE, WATCH } from '../../data/who.ts';
import { castRay, sees } from '../../world/cast.ts';
import { Edge, EDGE_BLOCKS, EDGE_OPAQUE, MAP, TILE } from '../../world/grid.ts';
import { isFree } from '../collide.ts';
import { edgeBetween, edgeKind, edgeStops, Who } from '../gridmap.ts';
import type { Sim } from '../sim.ts';
import { ZState, type Person } from '../state.ts';
import { isNight } from '../time.ts';
import type { Hearth, Mind, Post } from './mind.ts';
import { buildingAt } from './roster.ts';

const SIDES = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
] as const;

const middle = (tile: number): number => tile * TILE + TILE / 2;

/** How far one sees from here on average, looking out to the front and to both sides. */
function viewFrom(sim: Sim, x: number, y: number, nx: number, ny: number): number {
  let sum = 0;
  for (const turn of [-0.5, 0, 0.5]) {
    const a = datan2(ny, nx) + turn;
    sum += castRay(sim.world, x, y, dcos(a), dsin(a), 200, EDGE_OPAQUE) / 3;
  }
  return sum;
}

/** Room behind a window from where one can still shoot through it, up to three tiles back. */
function behind(sim: Sim, x: number, y: number, nx: number, ny: number, home: number): { bx: number; by: number } {
  for (let k = 3; k > 0; k--) {
    const bx = x - nx * TILE * k;
    const by = y - ny * TILE * k;
    if (buildingAt(sim.world, bx, by) !== home || !isFree(sim, bx, by, PACE.radius, Who.Friend)) continue;
    if (sees(sim.world, x, y, bx, by, EDGE_BLOCKS)) return { bx, by };
  }
  return { bx: x, by: y };
}

/** Beside a closed door or gate, outside. The step back leads into the house, and the door falls shut. */
function doorstep(sim: Sim, h: Hearth, i: number, j: number, nx: number, ny: number): void {
  for (const side of [14, -14]) {
    const x = middle(i + nx) - ny * side;
    const y = middle(j + ny) + nx * side;
    if (!isFree(sim, x, y, PACE.radius, Who.Friend) || buildingAt(sim.world, x, y) !== 0) continue;
    if (h.posts.some(p => p.out && (p.x - x) ** 2 + (p.y - y) ** 2 < WATCH.apart ** 2)) return;
    const deep = isFree(sim, middle(i - nx), middle(j - ny), PACE.radius, Who.Friend) ? 1 : 0;
    const back = { bx: middle(i - nx * deep), by: middle(j - ny * deep) };
    h.posts.push({ x, y, nx, ny, view: viewFrom(sim, x, y, nx, ny), gap: false, out: true, ...back });
    return;
  }
}

/** Windows, shop fronts and open doors in the outer wall of one tile become posts, closed doors as well. */
export function openings(sim: Sim, h: Hearth, i: number, j: number, home: number): void {
  const { world } = sim;
  for (const [nx, ny] of SIDES) {
    if (world.building[(j + ny) * MAP + i + nx] === home) continue;
    const key = edgeBetween(j * MAP + i, (j + ny) * MAP + i + nx);
    const kind = edgeKind(world, key);
    if (kind === Edge.Door || kind === Edge.Garage) doorstep(sim, h, i, j, nx, ny);
    if (EDGE_OPAQUE[kind] === 1) continue;
    // A step back from a doorway, or the door could never be closed.
    const back = EDGE_BLOCKS[kind] === 1 ? 0 : TILE;
    const x = middle(i) - nx * back;
    const y = middle(j) - ny * back;
    if (!isFree(sim, x, y, PACE.radius, Who.Friend)) continue;
    const view = viewFrom(sim, x, y, nx, ny);
    const gap = !edgeStops(sim, key, Who.Zombie);
    h.posts.push({ x, y, nx, ny, view, gap, out: false, ...behind(sim, x, y, nx, ny, home) });
  }
}

/** A base without a house is watched from all around the bed. */
export function ring(sim: Sim, h: Hearth): void {
  const { base } = sim.s;
  for (let k = 0; k < 8; k++) {
    const nx = dcos((k * TAU) / 8);
    const ny = dsin((k * TAU) / 8);
    for (const r of [70, 50, 34]) {
      const x = base.x + nx * r;
      const y = base.y + ny * r;
      if (!isFree(sim, x, y, PACE.radius, Who.Friend)) continue;
      const back = { bx: base.x + nx * 18, by: base.y + ny * 18 };
      h.posts.push({ x, y, nx, ny, view: 100 + r, gap: false, out: false, ...back });
      break;
    }
  }
}

/** Which way trouble comes from: the sides the current wave was announced for, else null. */
function sideOf(sim: Sim, k: number): number | null {
  const { night } = sim.s;
  const w = night.waves[night.warned - 1];
  return w && w.ways.length > 0 ? w.ways[k % w.ways.length] : null;
}

/** Nobody goes to a place where they are already: out in the yard, or on the same side of the wall. */
function isHot(sim: Sim, post: Post): boolean {
  const { zombies: z } = sim.s;
  const house = buildingAt(sim.world, post.x, post.y);
  const range = post.out ? WATCH.hot : WATCH.keep;
  for (let i = 0; i < z.n; i++)
    if (
      z.alive[i] === 1 &&
      z.state[i] !== ZState.Sleep &&
      (z.x[i] - post.x) ** 2 + (z.y[i] - post.y) ** 2 < range * range &&
      buildingAt(sim.world, z.x[i], z.y[i]) === house
    )
      return true;
  return false;
}

const facing = (a: Post, b: Post | undefined): number => (b ? Math.max(0, a.nx * b.nx + a.ny * b.ny) : 0);

/** Does another guard have an eye on this opening already? */
const isWatched = (h: Hearth, m: Mind, q: Post): boolean =>
  h.minds.some(o => {
    const at = o && o !== m ? h.posts[o.post] : undefined;
    return at !== undefined && (at.x - q.x) ** 2 + (at.y - q.y) ** 2 < WATCH.apart ** 2;
  });

/** Chooses a post: towards the horde, with a good view, preferably behind a wall, and not taken by another guard. */
export function choosePost(sim: Sim, h: Hearth, p: Person, m: Mind): Post | null {
  const { s } = sim;
  if (s.tick - m.posted < WATCH.move * 60) return h.posts[m.post] ?? null;
  m.posted = s.tick;
  let rank = 0;
  for (const q of s.people) if (q.state === 'base' && q.job === 'guard' && q.id < p.id) rank++;
  const side = sideOf(sim, rank);
  // At dusk he may look out before the door; when night falls he is in the house.
  const night = isNight(s);
  let best = -1;
  let score = -Infinity;
  for (let k = 0; k < h.posts.length; k++) {
    const q = h.posts[k];
    if (q.out && night) continue;
    if (h.minds.some(o => o && o !== m && o.post === k) || isHot(sim, q)) continue;
    const d = Math.sqrt((q.x - p.x) ** 2 + (q.y - p.y) ** 2);
    let v = q.view * 0.4 - d * 0.12 + (k === m.post ? 12 : 0) - (q.out ? WATCH.open : 0);
    if (q.gap && !isWatched(h, m, q)) v += WATCH.weak;
    if (side !== null) v += (q.nx * dcos(side) + q.ny * dsin(side)) * 60;
    // Without a warning the guards spread out over different sides.
    else for (const o of h.minds) if (o && o !== m && o.post >= 0) v -= facing(q, h.posts[o.post]) * 25;
    if (v <= score) continue;
    score = v;
    best = k;
  }
  m.post = best;
  return h.posts[best] ?? null;
}
