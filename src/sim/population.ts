import { POPULATION, REGION_KEYS, REGIONS, type RegionKey } from '../data/regions.ts';
import { ZOMBIES, ZOMBIE_KINDS, type ZombieKind } from '../data/zombies.ts';
import { MAP, TILE, type RegionArea, type Spot } from '../world/grid.ts';
import { Ev } from './bus.ts';
import { isFree } from './collide.ts';
import { Who } from './gridmap.ts';
import type { Sim, System } from './sim.ts';
import { countAlive, spawnZombie } from './spawn.ts';
import { ZFlag, ZState } from './state.ts';
import { isNight, Part, partOf, partProgress } from './time.ts';

let nests: Spot[][] = [];

/** Phones let fewer of them live at once. */
const isSmall = (sim: Sim): boolean => sim.s.cap < 200;

/** The quarter of the town around a point; none in the open country. */
export function regionAt(sim: Sim, x: number, y: number): RegionKey | undefined {
  return REGION_KEYS[sim.world.region[Math.floor(y / TILE) * MAP + Math.floor(x / TILE)] - 1];
}

export function regionTotal(id: number): number {
  const key = REGION_KEYS[id - 1];
  return key ? POPULATION.byDanger[REGIONS[key].danger] : 0;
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

function findBed(sim: Sim, id: number, seen: number): Spot | null {
  const list = nests[id] ?? [];
  const { player: p } = sim.s;
  for (let tries = 0; tries < 10 && list.length > 0; tries++) {
    const at = sim.rng.ai.pick(list);
    if ((at.x - p.x) ** 2 + (at.y - p.y) ** 2 > seen * seen) return at;
  }
  return null;
}

/** Puts one resident near a nest, out of the player's sight. */
function settleOne(sim: Sim, id: number, asleep: boolean, seen: number): boolean {
  const { ai } = sim.rng;
  const nest = findBed(sim, id, seen);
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

function wakeRegion(sim: Sim, id: number): void {
  const r = sim.s.regions[id];
  r.live = true;
  const share = isSmall(sim) ? 0.55 : 1;
  const put = (n: number, asleep: boolean): void => {
    for (let k = 0; k < Math.round(n * share); k++) settleOne(sim, id, asleep, 260);
  };
  put(r.asleep, true);
  put(r.awake, false);
  // Numbers of a living region are kept for the part a phone cannot show.
  r.asleep -= Math.round(r.asleep * share);
  r.awake -= Math.round(r.awake * share);
}

/** Folds a region that lies far behind the player back into two numbers. */
function restRegion(sim: Sim, id: number): void {
  const { s } = sim;
  const { zombies: z, player: p } = s;
  const r = s.regions[id];
  for (let i = 0; i < z.n; i++) {
    if (z.alive[i] === 0 || z.region[i] !== id || (z.flags[i] & (ZFlag.Wave | ZFlag.Old | ZFlag.Migrating)) !== 0)
      continue;
    if ((z.x[i] - p.x) ** 2 + (z.y[i] - p.y) ** 2 < 500 * 500) continue;
    z.alive[i] = 0;
    if (z.state[i] === ZState.Sleep) r.asleep++;
    else r.awake++;
  }
  r.live = false;
}

function livingIn(sim: Sim, id: number): number {
  const { zombies: z } = sim.s;
  let n = 0;
  for (let i = 0; i < z.n; i++) if (z.alive[i] === 1 && z.region[i] === id) n++;
  return n;
}

/** Every dawn some wander back in from the hills, and most lie down again. */
function refill(sim: Sim): void {
  const { s } = sim;
  for (let id = 1; id < s.regions.length; id++) {
    const r = s.regions[id];
    const total = regionTotal(id);
    const missing = total - r.asleep - r.awake - livingIn(sim, id);
    if (missing > 0) {
      const back = Math.round(missing * POPULATION.refill);
      if (!r.live) r.asleep += back;
      else for (let k = 0; k < back; k++) settleOne(sim, id, true, 420);
    }
    if (r.live) continue;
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
      const total = regionTotal(id);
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
    for (const a of world.areas) {
      const r = s.regions[a.id];
      if (!r) continue;
      const d = away(sim, a);
      if (!r.live && d < range && r.asleep + r.awake > 0 && countAlive(sim) < s.cap) wakeRegion(sim, a.id);
      else if (r.live && d > range + 220) restRegion(sim, a.id);
      if (
        r.live &&
        r.asleep + r.awake === 0 &&
        r.cleared !== s.day &&
        regionTotal(a.id) > 0 &&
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
