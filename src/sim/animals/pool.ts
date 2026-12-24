import { dcos, dsin, TAU } from '../../core/dmath.ts';
import { hash2, hash2f } from '../../core/rng.ts';
import { ANIMALS, HERDS, type AnimalKind } from '../../data/nature.ts';
import type { RegionKey } from '../../data/regions.ts';
import { TILE, type Building } from '../../world/grid.ts';
import { isFree } from '../collide.ts';
import { Who, type WhoId } from '../gridmap.ts';
import { isIndoors } from '../light.ts';
import { daysSince } from '../nature/marks.ts';
import type { Sim } from '../sim.ts';
import { isNight } from '../time.ts';

export type Stance = 'stand' | 'feed' | 'walk' | 'run' | 'sit' | 'lie' | 'fly' | 'glide' | 'dead';

/** One animal, for the simulation and for the picture alike. */
export interface Animal {
  /** The same all day long and also after loading. */
  id: number;
  kind: AnimalKind;
  x: number;
  y: number;
  px: number;
  py: number;
  /** Height above the ground: leaps and flight. */
  z: number;
  angle: number;
  stance: Stance;
  /** Grows with the way walked or the wings beaten; every whole number is another picture. */
  phase: number;
  /** Coat and size, 0..3. */
  look: number;
  hp: number;
  /** Animals of one group share this number, -1 for birds that only pass through. */
  herd: number;
  homeX: number;
  homeY: number;
  /** Where it walks to, or for a bird on the wing the direction of its flight. */
  toX: number;
  toY: number;
  /** Seconds left of resting, of running away, and of being gone. */
  rest: number;
  fear: number;
  gone: number;
  /** Counter of its own dice, so that the saved random streams stay untouched. */
  dice: number;
}

export interface Pool {
  /** Everything the picture may show. */
  list: Animal[];
  /** Birds that are out of sight until they come back. */
  away: Animal[];
  seed: number;
  /** Where the player's blow was in the last tick. */
  swing: number;
}

const pools = new WeakMap<Sim, Pool>();

export function poolOf(sim: Sim): Pool {
  let p = pools.get(sim);
  if (!p) pools.set(sim, (p = { list: [], away: [], seed: sim.s.seed, swing: 1 }));
  return p;
}

/** A number from 0 to 1 out of the animal's own dice. */
export function roll(pool: Pool, a: Animal): number {
  return hash2f(a.id, a.dice++, pool.seed);
}

export function between(pool: Pool, a: Animal, range: readonly [number, number]): number {
  return range[0] + (range[1] - range[0]) * roll(pool, a);
}

export const onWing = (a: Animal): boolean => a.stance === 'fly' || a.stance === 'glide';

/** Small ones slip under cars and through fences. */
export const passes = (kind: AnimalKind): WhoId => (kind === 'deer' ? Who.Zombie : Who.Crawler);

export function create(id: number, kind: AnimalKind, x: number, y: number, herd: number, seed: number): Animal {
  const a: Animal = {
    id,
    kind,
    x,
    y,
    px: x,
    py: y,
    z: 0,
    angle: hash2f(id, 1, seed) * TAU,
    stance: 'stand',
    phase: 0,
    look: hash2(id, 2, seed) % 4,
    hp: ANIMALS[kind].hp,
    herd,
    homeX: x,
    homeY: y,
    toX: x,
    toY: y,
    rest: hash2f(id, 3, seed) * ANIMALS[kind].rest[1],
    fear: 0,
    gone: 0,
    dice: 4,
  };
  return a;
}

const at = { x: 0, y: 0 };

/** Looks for standing room under the open sky around a point; the result is in `at`. */
function room(sim: Sim, kind: AnimalKind, x: number, y: number, wide: number, dice: number, seed: number): boolean {
  for (let k = 0; k < 12; k++) {
    const a = hash2f(dice, k, seed) * TAU;
    const r = wide * (0.2 + 0.8 * hash2f(dice, k, seed + 1));
    at.x = x + dcos(a) * r;
    at.y = y + dsin(a) * r;
    if (!isIndoors(sim, at.x, at.y) && isFree(sim, at.x, at.y, ANIMALS[kind].radius + 1, passes(kind))) return true;
  }
  return false;
}

const count = (range: readonly [number, number], k: number, seed: number): number =>
  range[0] + (hash2(k, 9, seed) % (range[1] - range[0] + 1));

/** A place in the open next to a house. */
function doorstep(sim: Sim, houses: readonly Building[], k: number, seed: number): boolean {
  for (let i = 0; i < 40 && houses.length > 0; i++) {
    const b = houses[hash2(k, i, seed) % houses.length];
    const x = (b.x - 2 + hash2f(k, i, seed + 1) * (b.w + 4)) * TILE;
    const y = (b.y - 2 + hash2f(k, i, seed + 2) * (b.l + 4)) * TILE;
    if (isIndoors(sim, x, y) || !isFree(sim, x, y, ANIMALS.cat.radius + 1, passes('cat'))) continue;
    at.x = x;
    at.y = y;
    return true;
  }
  return false;
}

/** Animals keep their numbers from day to day: spot * 8 + head, cats behind all of them. */
const CATS = 1 << 16;

/** Who lives where today. The same seed and day always give the same animals. */
export function populate(sim: Sim): Animal[] {
  const { s, world } = sim;
  const seed = s.seed + s.day * 7919;
  const list: Animal[] = [];
  // Clearings are dealt out in turn from a random start, so both kinds of game are there every day.
  let turn = hash2f(5, 0, seed);
  world.spots.forEach((q, i) => {
    let kind: AnimalKind;
    let n: number;
    if (q.kind === 'game') {
      turn = (turn + HERDS.deerShare) % 1;
      kind = turn < HERDS.deerShare ? 'deer' : 'rabbit';
      n = count(kind === 'deer' ? HERDS.deer : HERDS.rabbits, i, seed);
    } else if ((q.kind === 'crow' || q.kind === 'fish') && !isNight(s)) {
      kind = q.kind === 'crow' ? 'crow' : 'gull';
      n = count(kind === 'crow' ? HERDS.crows : HERDS.gulls, i, seed);
    } else return;
    for (let k = 0; k < n; k++) {
      const id = i * 8 + k;
      if (daysSince(s, `hunt${id}`) < HERDS.back) continue;
      if (room(sim, kind, q.x, q.y, HERDS.spread, id, seed)) list.push(create(id, kind, at.x, at.y, i, seed));
    }
  });
  // Cats are at home where they always were.
  for (let k = 0; k < HERDS.cats; k++) {
    const key: RegionKey = HERDS.catsLive[k % HERDS.catsLive.length];
    const region = world.areas.find(r => r.key === key)?.id;
    const houses = world.buildings.filter(b => b.region === region);
    if (doorstep(sim, houses, k, s.seed)) list.push(create(CATS + k, 'cat', at.x, at.y, CATS + k, s.seed));
  }
  return list;
}

/** A new day brings new animals, but nothing pops up or vanishes before the player's eyes. */
export function newDay(sim: Sim): void {
  const pool = poolOf(sim);
  const { player: p } = sim.s;
  const far = (a: Animal): boolean => (a.x - p.x) ** 2 + (a.y - p.y) ** 2 > HERDS.unseen ** 2;
  const stay = pool.list.filter(a => a.stance !== 'dead' && a.herd >= 0 && !far(a));
  const ids = new Set(stay.map(a => a.id));
  pool.seed = sim.s.seed + sim.s.day * 7919;
  pool.away = [];
  pool.list = [...stay, ...populate(sim).filter(a => far(a) && !ids.has(a.id))];
}
