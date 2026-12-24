import { dcos, dsin, TAU } from '../../core/dmath.ts';
import { hash2f } from '../../core/rng.ts';
import type { Mix } from '../../data/happenings.ts';
import { PROPS, type PropDef } from '../../data/props.ts';
import { REGION_KEYS, REGIONS, type RegionKey } from '../../data/regions.ts';
import { MAP, SIZE, TILE, type Spot, type World } from '../../world/grid.ts';
import { isFree } from '../collide.ts';
import { hiddenSpot } from '../director.ts';
import { FAR } from '../flow.ts';
import { Who } from '../gridmap.ts';
import type { Sim } from '../sim.ts';
import { countAlive, spawnGroup } from '../spawn.ts';
import { ZFlag, ZState } from '../state.ts';

export interface Point {
  x: number;
  y: number;
}

export const tileOf = (x: number, y: number): number => Math.floor(y / TILE) * MAP + Math.floor(x / TILE);

export const near = (a: Point, x: number, y: number, r: number): boolean =>
  (a.x - x) * (a.x - x) + (a.y - y) * (a.y - y) < r * r;

/** Region of a point; open country belongs to the region whose border is nearest. */
export function regionOf(w: World, x: number, y: number): RegionKey {
  const own = REGION_KEYS[w.region[tileOf(x, y)] - 1];
  if (own) return own;
  let best: RegionKey = 'forest';
  let score = Infinity;
  for (const a of w.areas) {
    const dx = Math.max(a.x * TILE - x, 0, x - (a.x + a.w) * TILE);
    const dy = Math.max(a.y * TILE - y, 0, y - (a.y + a.l) * TILE);
    if (dx * dx + dy * dy >= score) continue;
    score = dx * dx + dy * dy;
    best = a.key;
  }
  return best;
}

/** The name of the region around a point as a value for a text. */
export const regionName = (sim: Sim, x: number, y: number): string => `@region.${regionOf(sim.world, x, y)}`;

export const dangerOf = (w: World, x: number, y: number): number => REGIONS[regionOf(w, x, y)].danger;

/** Can somebody walk from here to the base? Says yes as long as the map of ways is not finished. */
export function isLinked(sim: Sim, x: number, y: number): boolean {
  const { base } = sim.flow;
  return !base.ready || base.at(Math.floor(x / TILE), Math.floor(y / TILE)) !== FAR;
}

/** Free ground under the open sky that can be reached on foot. */
export function isOpen(sim: Sim, x: number, y: number): boolean {
  if (x < 40 || y < 40 || x > SIZE - 40 || y > SIZE - 40) return false;
  return sim.world.building[tileOf(x, y)] === 0 && isFree(sim, x, y, 6, Who.Friend) && isLinked(sim, x, y);
}

/** Is there room to stand beside a thing, indoors or out, that can be reached on foot? */
export function isOpenNear(sim: Sim, x: number, y: number): boolean {
  for (let dy = -2; dy <= 2; dy++)
    for (let dx = -2; dx <= 2; dx++) {
      if (dx === 0 && dy === 0) continue;
      const px = x + dx * 12;
      const py = y + dy * 12;
      if (px < 24 || py < 24 || px > SIZE - 24 || py > SIZE - 24) continue;
      if (isFree(sim, px, py, 5, Who.Friend) && isLinked(sim, px, py)) return true;
    }
  return false;
}

/** Looks for open ground around a point, always in the same order for the same salt. */
export function openPlace(
  sim: Sim,
  x: number,
  y: number,
  from: number,
  to: number,
  salt: number,
  ok: (x: number, y: number) => boolean = () => true,
): Point | null {
  const { seed } = sim.s;
  for (let k = 0; k < 90; k++) {
    const a = hash2f(salt, k * 2, seed) * TAU;
    const d = from + (to - from) * hash2f(salt, k * 2 + 1, seed);
    const px = Math.round(x + dcos(a) * d);
    const py = Math.round(y + dsin(a) * d);
    if (isOpen(sim, px, py) && ok(px, py)) return { x: px, y: py };
  }
  return null;
}

const marks = new WeakMap<World, { n: number; by: Map<string, Spot[]> }>();

/** All marked places of a kind. The town never moves them, so they are sorted once. */
export function spotsOf(w: World, kind: string): readonly Spot[] {
  let m = marks.get(w);
  if (m?.n !== w.spots.length) {
    m = { n: w.spots.length, by: new Map() };
    marks.set(w, m);
    for (const p of w.spots) {
      const list = m.by.get(p.kind);
      if (list) list.push(p);
      else m.by.set(p.kind, [p]);
    }
  }
  return m.by.get(kind) ?? NONE;
}
const NONE: readonly Spot[] = [];

/** One of the marked places of a kind; which one depends on the salt alone. */
export function pickSpot(
  sim: Sim,
  kind: string,
  salt: number,
  ok: (spot: Spot) => boolean = () => true,
): Spot | null {
  let best: Spot | null = null;
  let score = Infinity;
  spotsOf(sim.world, kind).forEach((spot, i) => {
    if (!ok(spot)) return;
    const v = hash2f(salt, i, sim.s.seed);
    if (v >= score) return;
    score = v;
    best = spot;
  });
  return best;
}

/** Nearest point of a prop's footprint, drawn a little inwards, so that hands can reach it across its edge. */
export function touchPoint(w: World, prop: number, x: number, y: number): Point {
  const p = w.props[prop];
  const def = (PROPS as Record<string, PropDef | undefined>)[p.kind];
  const foot = def?.foot ?? [16, 16];
  const [fw, fl] = p.rot & 1 ? [foot[1], foot[0]] : foot;
  const qx = Math.max(p.x - fw / 2, Math.min(p.x + fw / 2, x));
  const qy = Math.max(p.y - fl / 2, Math.min(p.y + fl / 2, y));
  const l = Math.sqrt((p.x - qx) ** 2 + (p.y - qy) ** 2);
  const k = l > 8 ? 8 / l : 1;
  return { x: qx + (p.x - qx) * k, y: qy + (p.y - qy) * k };
}

/** Calls `tell` for every zombie that `spawn` puts into the world. Returns their number. */
export function newcomers(sim: Sim, spawn: () => void, tell: (i: number) => void): number {
  const { zombies: z } = sim.s;
  const before = z.alive.slice(0, z.n);
  spawn();
  let n = 0;
  for (let i = 0; i < z.n; i++) {
    if (z.alive[i] === 0 || before[i] === 1) continue;
    tell(i);
    n++;
  }
  return n;
}

/** Puts a mixed group on one spot, as far as the crowd limit allows. */
export function spawnMix(sim: Sim, at: Point, mix: Mix, share: number, flags: number, region = 0): void {
  const { s } = sim;
  for (const [kind, n, day] of mix) {
    const want = Math.min(Math.round(n * share), s.cap - countAlive(sim));
    if (s.day >= day && want > 0) spawnGroup(sim, at.x, at.y, kind, want, flags, ZState.Wander, region);
  }
}

/**
 * A group comes from out of sight and has a look at a point. Returns how many set out;
 * nobody comes when the crowd is at its limit or no dark corner is left.
 */
export function sendGroup(sim: Sim, at: Point, from: readonly number[], mix: Mix, share = 1): number {
  const start = hiddenSpot(sim, at.x, at.y, from[0], from[1]);
  if (!start) return 0;
  const { zombies: z } = sim.s;
  return newcomers(
    sim,
    () => spawnMix(sim, start, mix, share, ZFlag.Lured),
    i => {
      z.state[i] = ZState.Investigate;
      z.tx[i] = at.x + sim.rng.ai.range(-30, 30);
      z.ty[i] = at.y + sim.rng.ai.range(-30, 30);
    },
  );
}
