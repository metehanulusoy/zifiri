import { BASE_LEVELS } from '../../data/structures.ts';
import { PACE } from '../../data/who.ts';
import { Edge, MAP, TILE } from '../../world/grid.ts';
import { isFree } from '../collide.ts';
import { edgeKind, edgeStructure, TILES, Who } from '../gridmap.ts';
import type { Sim } from '../sim.ts';
import type { Person } from '../state.ts';
import { DT, isNight } from '../time.ts';
import { findBeds } from './beds.ts';
import { loseWay, mindOf, type Hearth, type Mind } from './mind.ts';
import { openings, ring } from './posts.ts';
import { buildingAt, bySeniority } from './roster.ts';
import { isLost, walkTo } from './walk.ts';

/** Tiles around the bed that belong to the home when it is a big building. */
const HOME = 10;
/** Body radius that a comfortable place leaves free. */
const ELBOW = 6;
const DOORS = new Set<number>([Edge.Door, Edge.DoorOpen, Edge.DoorLocked]);

/** Does a door open onto this tile? Nobody settles there, in everybody's way. */
const isDoorway = (sim: Sim, t: number): boolean =>
  [t, t + MAP, TILES + t, TILES + t + 1].some(
    key => DOORS.has(edgeKind(sim.world, key)) || edgeStructure(sim, key)?.kind === 'gate',
  );

/** Looks over the house again after something was built, broken or moved. */
export function survey(sim: Sim, h: Hearth): void {
  const { s, grid } = sim;
  const { x, y } = s.base;
  const same = h.x === x && h.y === y;
  if (same && (h.version === grid.version || s.tick - h.made < 120)) return;
  h.version = grid.version;
  h.made = s.tick;
  h.x = x;
  h.y = y;
  h.spots.length = 0;
  h.posts.length = 0;
  for (const m of h.minds) if (m) m.post = -1;
  const home = buildingAt(sim.world, x, y);
  const tx = Math.floor(x / TILE);
  const ty = Math.floor(y / TILE);
  for (let j = Math.max(1, ty - HOME); j <= Math.min(MAP - 2, ty + HOME); j++)
    for (let i = Math.max(1, tx - HOME); i <= Math.min(MAP - 2, tx + HOME); i++) {
      if (sim.world.building[j * MAP + i] !== home) continue;
      const px = i * TILE + TILE / 2;
      const py = j * TILE + TILE / 2;
      const free = isFree(sim, px, py, ELBOW - 2, Who.Friend) && !isDoorway(sim, j * MAP + i);
      if (free && (px - x) ** 2 + (py - y) ** 2 > 14 * 14) h.spots.push(px, py);
      if (home !== 0) openings(sim, h, i, j, home);
    }
  if (h.posts.length === 0) ring(sim, h);
  findBeds(sim, h);
  // The best windows first; two guards never share one.
  h.posts.sort((a, b) => b.view - a.view || a.y - b.y || a.x - b.x);
  if (h.spots.length === 0) for (const p of h.posts) h.spots.push(p.x, p.y);
}

/** Is this person further from home than anybody should be? After the base moved, for example. */
export function isAstray(sim: Sim, p: Person): boolean {
  const { base } = sim.s;
  return (p.x - base.x) ** 2 + (p.y - base.y) ** 2 > (BASE_LEVELS.radius + 60) ** 2;
}

/** A place in the house, by number. */
export function spotAt(h: Hearth, k: number): { x: number; y: number } | null {
  const n = h.spots.length / 2;
  if (n === 0) return null;
  const i = (((k % n) + n) % n) * 2;
  return { x: h.spots[i], y: h.spots[i + 1] };
}

/** Free time: a walk to another corner of the house now and then, less often at night. */
export function idle(sim: Sim, h: Hearth, p: Person, m: Mind, speed: number): void {
  const { s, rng } = sim;
  const night = isNight(s);
  if (m.moving) {
    if (walkTo(sim, h, p, m, p.tx, p.ty, speed) || isLost(m)) {
      m.moving = false;
      m.fails = 0;
      m.timer = rng.ai.range(PACE.idle[0], PACE.idle[1]) * (night ? 3 : 1);
    }
    m.doing = 'stand';
    return;
  }
  m.doing = p.hurt ? 'lie' : night ? 'sit' : 'stand';
  m.timer -= DT;
  if (m.timer > 0) return;
  const spot = spotAt(h, rng.ai.int(4096));
  if (!spot) {
    m.timer = 5;
    return;
  }
  p.tx = spot.x;
  p.ty = spot.y;
  m.moving = true;
  loseWay(m);
}

/** Night's rest, and the days of the wounded: in the own bed when there is one, else in some corner. */
export function rest(sim: Sim, h: Hearth, p: Person, m: Mind, speed: number): void {
  const bed = h.beds[m.bed];
  if (!bed || Number.isNaN(bed.sx)) {
    idle(sim, h, p, m, speed);
    return;
  }
  m.moving = false;
  if (isLost(m)) {
    // No way to the bed tonight: sit down where he is and try again later.
    m.doing = 'sit';
    if (sim.s.tick % 600 === 0) m.fails = 0;
    return;
  }
  m.asleep = walkTo(sim, h, p, m, bed.sx, bed.sy, speed);
  m.doing = m.asleep ? 'lie' : 'stand';
}

/** Whoever moved in first has the first bed. The player's own is not among them. */
export function shareBeds(sim: Sim, h: Hearth): void {
  bySeniority(sim.s).forEach((p, k) => {
    mindOf(h, p).bed = k < h.beds.length ? k : -1;
  });
}

/** Whoever may turn waits as far from the others as the house allows, with the door shut. */
export function backRoom(sim: Sim, h: Hearth, p: Person, m: Mind, speed: number): void {
  const { base } = sim.s;
  if (!m.moving) {
    let score = -1;
    for (let k = 0; k < h.spots.length; k += 2) {
      const d2 = (h.spots[k] - base.x) ** 2 + (h.spots[k + 1] - base.y) ** 2;
      if (d2 <= score) continue;
      score = d2;
      p.tx = h.spots[k];
      p.ty = h.spots[k + 1];
    }
    m.moving = true;
  }
  const there = walkTo(sim, h, p, m, p.tx, p.ty, speed, 5);
  m.doing = there || isLost(m) ? 'sit' : 'stand';
}
