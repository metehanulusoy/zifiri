import { datan2, dcos, dsin, turnTo } from '../../core/dmath.ts';
import { STRUCTURES } from '../../data/structures.ts';
import { GAIT, SPECIAL, ZOMBIES, ZOMBIE_KINDS } from '../../data/zombies.ts';
import { Edge, EDGE_HP, MAP, TILE } from '../../world/grid.ts';
import type { FlowField } from '../flow.ts';
import {
  edgeBetween,
  edgeCentre,
  edgeKind,
  edgeStops,
  edgeStructure,
  structureAt,
  TILES,
  Who,
  type WhoId,
} from '../gridmap.ts';
import { openLine } from '../reach.ts';
import type { Sim } from '../sim.ts';
import { ZFlag, type Vehicle } from '../state.ts';
import { DT } from '../time.ts';

const CRAWLER = ZOMBIE_KINDS.indexOf('crawler');

export function walker(kind: number): WhoId {
  return kind === CRAWLER ? Who.Crawler : Who.Zombie;
}

/** What each of them wants to break: goal value -> how many are at it. */
const claims = new Map<number, number>();

export function countClaims(sim: Sim): void {
  const { zombies: z } = sim.s;
  claims.clear();
  for (let i = 0; i < z.n; i++)
    if (z.alive[i] === 1 && z.goal[i] !== 0) claims.set(z.goal[i], (claims.get(z.goal[i]) ?? 0) + 1);
}

/** Below this a goal stands for a vehicle, further up for a structure. */
const CARS = -60000;

export const carGoal = (id: number): number => CARS - id;

/** The vehicle somebody wants to break, or undefined when he is after something else. */
export const carOf = (sim: Sim, goal: number): Vehicle | undefined =>
  goal > CARS ? undefined : sim.s.vehicles.find(v => v.id === CARS - goal);

/** One of the three places at a thing to break. False when all are taken. */
export function take(sim: Sim, i: number, goal: number): boolean {
  const { goal: goals } = sim.s.zombies;
  if (goals[i] === goal) return true;
  const n = claims.get(goal) ?? 0;
  if (n >= SPECIAL.maxPerEdge) return false;
  if (goals[i] !== 0) claims.set(goals[i], (claims.get(goals[i]) ?? 1) - 1);
  claims.set(goal, n + 1);
  goals[i] = goal;
  return true;
}

function breakable(sim: Sim, key: number, who: WhoId): boolean {
  return edgeStops(sim, key, who) && (edgeStructure(sim, key) !== null || EDGE_HP[edgeKind(sim.world, key)] > 0);
}

function setPoint(sim: Sim, i: number, x: number, y: number): void {
  const { zombies: z } = sim.s;
  z.gx[i] = x;
  z.gy[i] = y;
}

/** Stays where it is and lets go of whatever it was about to break. */
export function halt(sim: Sim, i: number): void {
  const { zombies: z } = sim.s;
  z.goal[i] = 0;
  setPoint(sim, i, z.x[i], z.y[i]);
}

/** Shuffles about while others are busy at the only way in. */
function mill(sim: Sim, i: number): void {
  const { zombies: z } = sim.s;
  const { ai } = sim.rng;
  z.goal[i] = 0;
  if (ai.chance(0.3)) setPoint(sim, i, z.x[i] + ai.range(-16, 16), z.y[i] + ai.range(-16, 16));
}

/** Three at a time work on one piece of wall; the others try the pieces beside it. */
function breakThrough(sim: Sim, i: number, key: number, who: WhoId): void {
  const { zombies: z } = sim.s;
  const along = key < TILES ? 1 : MAP;
  let at = take(sim, i, key + 1) ? key : -1;
  for (let d = 1; d <= 3 && at < 0; d++)
    for (const k of [key + d * along, key - d * along])
      if (at < 0 && breakable(sim, k, who) && take(sim, i, k + 1)) at = k;
  if (at < 0) {
    mill(sim, i);
    return;
  }
  const [ex, ey] = edgeCentre(at);
  const off = ZOMBIES[ZOMBIE_KINDS[z.kind[i]]].radius + 3;
  const side = ((i % 3) - 1) * 5;
  if (at < TILES) setPoint(sim, i, ex + side, ey + (z.y[i] < ey ? -off : off));
  else setPoint(sim, i, ex + (z.x[i] < ex ? -off : off), ey + side);
}

function isSolid(sim: Sim, tile: number): number {
  const id = sim.grid.tile[tile];
  if (id === 0) return 0;
  const st = structureAt(sim, id - 1);
  return st && STRUCTURES[st.kind].solid ? id : 0;
}

/** Follows a field a few steps ahead. Returns false when it knows no way from here. */
export function follow(sim: Sim, i: number, f: FlowField): boolean {
  const { zombies: z } = sim.s;
  const who = walker(z.kind[i]);
  const tx = Math.floor(z.x[i] / TILE);
  const ty = Math.floor(z.y[i] / TILE);
  const t = ty * MAP + tx;
  let at = f.next(source(sim), tx, ty);
  if (at < 0) return false;
  const straight = at === t + 1 || at === t - 1 || at === t + MAP || at === t - MAP;
  z.flags[i] &= ~ZFlag.Climbing;
  if (straight) {
    const key = edgeBetween(t, at);
    if (edgeStops(sim, key, who)) {
      if (breakable(sim, key, who)) breakThrough(sim, i, key, who);
      else mill(sim, i);
      return true;
    }
    const kind = edgeKind(sim.world, key);
    if (kind === Edge.WindowBroken || kind === Edge.ShopBroken) z.flags[i] |= ZFlag.Climbing;
  }
  const block = isSolid(sim, at);
  if (block !== 0) {
    if (take(sim, i, -block)) setPoint(sim, i, (at % MAP) * TILE + 8, Math.floor(at / MAP) * TILE + 8);
    else mill(sim, i);
    return true;
  }
  z.goal[i] = 0;
  for (let k = 0, cur = at; k < 5; k++) {
    const x = cur % MAP;
    const y = (cur - x) / MAP;
    const n = f.next(source(sim), x, y);
    if (n < 0 || isSolid(sim, n) !== 0) break;
    if (!openLine(sim, z.x[i], z.y[i], (n % MAP) * TILE + 8, Math.floor(n / MAP) * TILE + 8, who)) break;
    at = cur = n;
  }
  // A small personal offset keeps them from walking in single file.
  const loose = sim.grid.near[at] === 0 ? ((z.look[i] & 7) - 3.5) * 1.6 : 0;
  setPoint(sim, i, (at % MAP) * TILE + 8 + loose, Math.floor(at / MAP) * TILE + 8 - loose);
  return true;
}

const src = {
  world: null as unknown as Sim['world'],
  grid: null as unknown as Sim['grid'],
  structures: [] as Sim['s']['structures'],
};

/** What the flow fields read; one object, filled in again on every use. */
export function source(sim: Sim): typeof src {
  src.world = sim.world;
  src.grid = sim.grid;
  src.structures = sim.s.structures;
  return src;
}

const FAN = [0, 0.45, -0.45, 0.9, -0.9, 1.4, -1.4, 2, -2, 2.6, -2.6];

/** Walks towards a point without a map: straight on, else along whatever is in the way. */
export function roam(sim: Sim, i: number, x: number, y: number): void {
  const { zombies: z } = sim.s;
  const who = walker(z.kind[i]);
  const dx = x - z.x[i];
  const dy = y - z.y[i];
  const d = Math.sqrt(dx * dx + dy * dy);
  z.goal[i] = 0;
  z.flags[i] &= ~ZFlag.Climbing;
  if (d < 6) {
    setPoint(sim, i, z.x[i], z.y[i]);
    return;
  }
  const a = datan2(dy, dx);
  const step = Math.min(d, 36);
  const side = (z.look[i] & 1) === 0 ? 1 : -1;
  for (const turn of FAN) {
    const b = a + turn * side;
    const gx = z.x[i] + dcos(b) * step;
    const gy = z.y[i] + dsin(b) * step;
    if (!openLine(sim, z.x[i], z.y[i], gx, gy, who)) continue;
    setPoint(sim, i, gx, gy);
    return;
  }
  setPoint(sim, i, z.x[i], z.y[i]);
}

/** Turns the legs towards the point they are to reach; whoever was hit slides first. */
export function stride(sim: Sim, i: number, speed: number): void {
  const { zombies: z } = sim.s;
  const dx = z.gx[i] - z.x[i];
  const dy = z.gy[i] - z.y[i];
  const d = Math.sqrt(dx * dx + dy * dy);
  let wx = 0;
  let wy = 0;
  if (d > 1.2 && speed > 0) {
    const v = Math.min(speed, d / DT);
    wx = (dx / d) * v;
    wy = (dy / d) * v;
    z.angle[i] = turnTo(z.angle[i], datan2(dy, dx), GAIT.turn * DT);
  }
  const grip = z.push[i] > 0 ? 0.05 : 0.18;
  z.vx[i] += (wx - z.vx[i]) * grip;
  z.vy[i] += (wy - z.vy[i]) * grip;
}

export function face(sim: Sim, i: number, x: number, y: number): void {
  const { zombies: z } = sim.s;
  const dx = x - z.x[i];
  const dy = y - z.y[i];
  if (dx !== 0 || dy !== 0) z.angle[i] = turnTo(z.angle[i], datan2(dy, dx), GAIT.turn * 1.6 * DT);
}
