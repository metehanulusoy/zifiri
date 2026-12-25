import { POPULATION, REGION_KEYS, REGIONS, type RegionKey } from '../data/regions.ts';
import { ZOMBIES, ZOMBIE_KINDS, type ZombieKind } from '../data/zombies.ts';
import { MAP, SIZE, TILE, type RegionArea, type Spot } from '../world/grid.ts';
import { Ev } from './bus.ts';
import { isFree } from './collide.ts';
import { Who } from './gridmap.ts';
import type { Sim, System } from './sim.ts';
import { countAlive, OFFSCREEN, spawnZombie } from './spawn.ts';
import { ZFlag, ZState, type GameState } from './state.ts';
import { isNight, Part, partOf, partProgress } from './time.ts';

let nests: Spot[][] = [];

/** Phones let fewer of them live at once. */
const isSmall = (sim: Sim): boolean => sim.s.cap < 200;

/** The quarter of the town around a point; none in the open country. */
export function regionAt(sim: Sim, x: number, y: number): RegionKey | undefined {
  return REGION_KEYS[sim.world.region[Math.floor(y / TILE) * MAP + Math.floor(x / TILE)] - 1];
}

/** How many live in a quarter. The slider of the custom game counts by day as well. */
export function regionTotal(s: GameState, id: number): number {
  const key = REGION_KEYS[id - 1];
  return key ? Math.round(POPULATION.byDanger[REGIONS[key].danger] * s.custom.count) : 0;
}

/** Pixels from the player to the nearest border of a region. */
function away(sim: Sim, a: RegionArea): number {
  const { player: p } = sim.s;
  const dx = Math.max(a.x * TILE - p.x, 0, p.x - (a.x + a.w) * TILE);
  const dy = Math.max(a.y * TILE - p.y, 0, p.y - (a.y + a.l) * TILE);
  return Math.sqrt(dx * dx + dy * dy);
}

/** Who lives here: mostly walkers, and with days and danger the others. */
export function resident(sim: Sim, danger: number): ZombieKind {
  const { s, rng } = sim;
  const weights = ZOMBIE_KINDS.map(k => {
    const def = ZOMBIES[k];
    if (def.weight === 0 || def.firstDay > s.day + Math.max(0, danger - 2)) return 0;
    if (k === 'giant') return danger >= 4 ? 1 : 0;
    if (k === 'walker') return 60;
    return def.weight * (0.4 + danger * 0.25);
  });
  return ZOMBIE_KINDS[Math.max(0, rng.ai.weighted(weights))];
}

/** Further from the player than this, in pixels? */
function beyond(sim: Sim, x: number, y: number, r: number): boolean {
  const { player: p } = sim.s;
  return (x - p.x) ** 2 + (y - p.y) ** 2 > r * r;
}

function findBed(sim: Sim, id: number): Spot | null {
  const list = nests[id] ?? [];
  for (let tries = 0; tries < 10 && list.length > 0; tries++) {
    const at = sim.rng.ai.pick(list);
    if (beyond(sim, at.x, at.y, OFFSCREEN)) return at;
  }
  return null;
}

/** Puts one resident near a nest, out of the player's sight. */
function settleOne(sim: Sim, id: number, asleep: boolean): boolean {
  const { ai } = sim.rng;
  const nest = findBed(sim, id);
  if (!nest) return false;
  const danger = REGIONS[REGION_KEYS[id - 1]].danger;
  for (let tries = 0; tries < 8; tries++) {
    const wide = 6 + tries * 5;
    const x = nest.x + ai.range(-wide, wide);
    const y = nest.y + ai.range(-wide, wide);
    if (!isFree(sim, x, y, 5, Who.Zombie)) continue;
    const kind = resident(sim, danger);
    const lying = asleep && ai.chance(0.4) ? ZFlag.Lying : 0;
    return spawnZombie(sim, x, y, kind, asleep ? ZState.Sleep : ZState.Wander, lying, id) >= 0;
  }
  return false;
}

function wakeRegion(sim: Sim, id: number, far: number): void {
  const { s, world } = sim;
  const full = isSmall(sim) ? 0.55 : 1;
  let n = 1;
  for (const a of world.areas) if (away(sim, a) < far) n += regionTotal(s, a.id);
  const share = Math.min(full, (s.cap * POPULATION.most) / n);
  // Only in a town the slider has filled up is the stage too small for all who live in reach. Then everybody who
  // woke before gives back what is more than the same share.
  if (share < full)
    for (const [k, q] of s.regions.entries()) {
      const shown = q.live ? livingIn(sim, k) : 0;
      makeRoom(sim, Math.round(shown - (shown + q.asleep + q.awake) * share), k);
    }
  const r = s.regions[id];
  r.live = true;
  // Whoever is not shown, or finds no place beside a horde, is kept as a number.
  const put = (n: number, asleep: boolean): number => {
    const shown = Math.round(n * share);
    let k = 0;
    for (; k < shown && countAlive(sim) < s.cap; k++) settleOne(sim, id, asleep);
    return n - k;
  };
  r.asleep = put(r.asleep, true);
  r.awake = put(r.awake, false);
}

/** Takes somebody off the stage. From now on he is only counted in a quarter. */
function fold(sim: Sim, i: number, id: number): void {
  const { zombies: z, regions } = sim.s;
  z.alive[i] = 0;
  if (z.state[i] === ZState.Sleep) regions[id].asleep++;
  else regions[id].awake++;
}

/** The horde, whoever is on a long walk and the old acquaintances take no part in the life of a quarter. */
const APART = ZFlag.Wave | ZFlag.Old | ZFlag.Migrating;

/** Folds a region back into two numbers. Whoever is closer to the player than `near` stays, and so does a fight. */
function restRegion(sim: Sim, id: number, near: number): void {
  const { zombies: z, regions } = sim.s;
  for (let i = 0; i < z.n; i++) {
    if (z.alive[i] === 0 || z.region[i] !== id || (z.flags[i] & APART) !== 0) continue;
    if (z.state[i] === ZState.Chase || z.state[i] === ZState.Attack || !beyond(sim, z.x[i], z.y[i], near)) continue;
    fold(sim, i, id);
  }
  regions[id].live = false;
}

/** The quarter whose middle is nearest. With `resting` one that exists as numbers goes before all others. */
export function nearestQuarter(sim: Sim, x: number, y: number, resting = false): RegionArea | undefined {
  let best: RegionArea | undefined;
  let score = Infinity;
  for (const a of sim.world.areas) {
    // Nobody lives at the station, and the laboratory is locked.
    if (a.key === 'station' || a.key === 'lab') continue;
    let d = ((a.x + a.w / 2) * TILE - x) ** 2 + ((a.y + a.l / 2) * TILE - y) ** 2;
    if (resting && sim.s.regions[a.id].live) d += SIZE * SIZE * 2;
    if (d >= score) continue;
    score = d;
    best = a;
  }
  return best;
}

const isQuarter = (sim: Sim, id: number): boolean => regionTotal(sim.s, id) > 0;

/** Counts somebody in his own quarter, or in the nearest one if he has none. */
export function goHome(sim: Sim, i: number): void {
  const { zombies: z } = sim.s;
  const own = z.region[i];
  const id = isQuarter(sim, own) ? own : nearestQuarter(sim, z.x[i], z.y[i], true)?.id;
  if (id !== undefined) fold(sim, i, id);
}

/** Is he only walking about, or asleep? The passing herd carries a mark of its own and is left alone. */
function isIdle(sim: Sim, i: number): boolean {
  const { zombies: z, regions } = sim.s;
  if (z.alive[i] === 0 || (z.flags[i] & (ZFlag.Wave | ZFlag.Old)) !== 0 || !regions[z.region[i]]) return false;
  return z.state[i] === ZState.Wander || z.state[i] === ZState.Sleep;
}

/**
 * Whoever was sent by the director, is left over from a night or was out when his quarter was folded belongs
 * nowhere. Out of sight and forgotten he joins a quarter, or the stage would fill up with such people.
 */
function foldStrays(sim: Sim, far: number, forgotten: number): void {
  const { zombies: z, regions } = sim.s;
  for (let i = 0; i < z.n; i++) {
    if (!isIdle(sim, i) || z.lost[i] < forgotten || !beyond(sim, z.x[i], z.y[i], far)) continue;
    const id = z.region[i];
    if (id === 0 || (z.flags[i] & ZFlag.Migrating) !== 0 || (isQuarter(sim, id) && !regions[id].live))
      goHome(sim, i);
  }
}

/**
 * A wave that finds the stage full goes first: strollers out of sight make room, the furthest ones before the
 * others. With `id` only those of one quarter.
 */
export function makeRoom(sim: Sim, want: number, id = 0): number {
  if (want <= 0) return 0;
  const { zombies: z, player: p } = sim.s;
  const d2 = (i: number): number => (z.x[i] - p.x) ** 2 + (z.y[i] - p.y) ** 2;
  const list: number[] = [];
  for (let i = 0; i < z.n; i++)
    if ((id === 0 || z.region[i] === id) && isIdle(sim, i) && beyond(sim, z.x[i], z.y[i], OFFSCREEN)) list.push(i);
  list.sort((a, b) => d2(b) - d2(a) || a - b);
  const go = list.slice(0, want);
  for (const i of go) goHome(sim, i);
  return go.length;
}

function livingIn(sim: Sim, id: number): number {
  const { zombies: z } = sim.s;
  let n = 0;
  for (let i = 0; i < z.n; i++) if (z.alive[i] === 1 && z.region[i] === id) n++;
  return n;
}

/**
 * Every dawn some wander back in from the hills, and most lie down again. For that the quarters around the player
 * are folded as well, as far as he cannot see it; a moment later they wake up with their sleepers.
 */
function refill(sim: Sim): void {
  const { s } = sim;
  foldStrays(sim, OFFSCREEN, 0);
  for (let id = 1; id < s.regions.length; id++) {
    const r = s.regions[id];
    if (r.live) restRegion(sim, id, OFFSCREEN);
    const total = regionTotal(s, id);
    const missing = total - r.asleep - r.awake - livingIn(sim, id);
    if (missing > 0) r.asleep += Math.round(missing * POPULATION.refill);
    const n = Math.min(Math.round(total * 1.2), r.asleep + r.awake);
    r.asleep = Math.round(n * POPULATION.asleep);
    r.awake = n - r.asleep;
  }
}

/** At night nobody sleeps. The sleepers get up one after the other while it grows dark. */
function riseAtDusk(sim: Sim): void {
  const { s, rng } = sim;
  const { zombies: z } = s;
  for (const r of s.regions) {
    if (r.live || r.asleep === 0) continue;
    const n = Math.ceil(r.asleep * 0.15);
    r.asleep -= n;
    r.awake += n;
  }
  for (let i = 0; i < z.n; i++) {
    if (z.alive[i] === 0 || z.state[i] !== ZState.Sleep || !rng.ai.chance(0.15)) continue;
    z.state[i] = ZState.Wander;
    z.flags[i] &= ~ZFlag.Lying;
  }
}

export const population: System = {
  name: 'population',
  init(sim, fresh) {
    const { s, world } = sim;
    nests = Array.from({ length: s.regions.length }, () => []);
    for (const p of world.spots) if (p.kind === 'nest') nests[p.region]?.push(p);
    if (!fresh) return;
    for (let id = 1; id < s.regions.length; id++) {
      const total = regionTotal(s, id);
      s.regions[id].asleep = Math.round(total * POPULATION.asleep);
      s.regions[id].awake = total - s.regions[id].asleep;
    }
    const first = world.spots.find(p => p.kind === 'firstZombie');
    if (first && s.day === 1) spawnZombie(sim, first.x, first.y, 'walker', ZState.Sleep, 0, first.region);
  },
  step(sim) {
    const { s, world } = sim;
    if (s.tick % 300 === 0 && (isNight(s) || (partOf(s.t) === Part.Dusk && partProgress(s) > 0.4))) riseAtDusk(sim);
    if (s.tick % 30 !== 0) return;
    const range = POPULATION.liveRange * (isSmall(sim) ? 0.67 : 1);
    const far = range + 220;
    foldStrays(sim, far, POPULATION.forgotten);
    for (const a of world.areas) {
      const r = s.regions[a.id];
      if (!r) continue;
      const d = away(sim, a);
      if (!r.live && d < range && r.asleep + r.awake > 0 && countAlive(sim) < s.cap) wakeRegion(sim, a.id, far);
      else if (r.live && d > far) restRegion(sim, a.id, 500);
      if (
        r.live &&
        r.asleep + r.awake === 0 &&
        r.cleared !== s.day &&
        isQuarter(sim, a.id) &&
        livingIn(sim, a.id) === 0
      )
        r.cleared = s.day;
    }
  },
  on: {
    [Ev.Phase](sim, e) {
      if (sim.bus.a(e) === Part.Dawn) refill(sim);
    },
  },
};
