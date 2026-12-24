import type { ItemId } from '../../src/data/items.ts';
import type { Job, Role } from '../../src/data/people.ts';
import { WHO } from '../../src/data/who.ts';
import { makeStack } from '../../src/sim/bag.ts';
import { clock } from '../../src/sim/clock.ts';
import { Btn } from '../../src/sim/input.ts';
import { setEdgeKind } from '../../src/sim/gridmap.ts';
import { interact } from '../../src/sim/interact.ts';
import { people } from '../../src/sim/people.ts';
import { stored } from '../../src/sim/people/stores.ts';
import { bringHome } from '../../src/sim/people/roster.ts';
import type { Sim, System } from '../../src/sim/sim.ts';
import type { GameState, Person } from '../../src/sim/state.ts';
import { dayLength, NIGHT_START } from '../../src/sim/time.ts';
import { Edge, MAP, TILE, type World } from '../../src/world/grid.ts';
import { order, place, run, testSim, testWorld } from '../helpers.ts';

export const SYSTEMS: readonly System[] = [clock, interact, people];

/** A place in tiles, as pixels of its middle. */
export const at = (tile: number): number => (tile + 0.5) * TILE;

export function mark(w: World, kind: string, x: number, y: number): void {
  w.spots.push({ kind, x: at(x), y: at(y), region: 3, building: 0, n: 0, angle: 0 });
}

/** The test meadow with the given people waiting on it, each at a tile. */
export function meadow(spots: Partial<Record<Role, readonly [number, number]>> = {}): World {
  const w = testWorld();
  for (const [role, [x, y]] of Object.entries(spots)) mark(w, `person:${role}`, x, y);
  return w;
}

export const start = (world: World = meadow(), systems: readonly System[] = SYSTEMS): Sim =>
  testSim({}, systems, world);

export const tick = (sim: Sim, n: number, systems: readonly System[] = SYSTEMS): void => run(sim, n, {}, systems);
export const tell = (sim: Sim, cmd: Parameters<typeof order>[1], systems: readonly System[] = SYSTEMS): void =>
  order(sim, cmd, systems);

/** Presses the interact key as long as it takes. */
export function use(sim: Sim, ticks = 1, systems: readonly System[] = SYSTEMS): void {
  run(sim, ticks, { buttons: Btn.Interact }, systems);
  run(sim, 1, {}, systems);
}

/** Leads the player straight to a point, a little slower than he can walk. */
export function walk(sim: Sim, x: number, y: number, systems: readonly System[] = SYSTEMS): void {
  const { player: p } = sim.s;
  for (let k = 0; k < 4000; k++) {
    const dx = x - p.x;
    const dy = y - p.y;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d < 1.5) return;
    p.x += (dx / d) * 1.4;
    p.y += (dy / d) * 1.4;
    run(sim, 1, {}, systems);
  }
}

/** Somebody who lives in the base already. */
export const resident = (sim: Sim, who: number, job?: Job): Person =>
  bringHome(sim, who, at(103) + who, at(102), job)!;

export const whoIs = (role: Role): number => WHO.findIndex(w => w.role === role);

/** A chest in the corner of the test house. */
export function chest(sim: Sim, goods: Partial<Record<ItemId, number>>): void {
  const store = new Array(24).fill(null);
  Object.entries(goods).forEach(([id, n], k) => (store[k] = { ...makeStack(id as ItemId), n }));
  place(sim, 'chest', 106, 101, 0, { store });
}

export const has = (s: GameState, id: ItemId): number => stored(s, id);

/** A light on the table that never burns down. */
export function candle(sim: Sim): void {
  sim.s.patches.push({ kind: 'candle', x: at(104), y: at(103), radius: 4, t: 9999, total: 9999 });
}

/** Closes the door in the northern wall that stands open, so that nothing can simply walk in. */
export const shut = (sim: Sim): void => setEdgeKind(sim, 100 * MAP + 102, Edge.Door);

/** Goes on until this tick of the day is reached. */
export function until(sim: Sim, t: number, systems: readonly System[] = SYSTEMS): void {
  const { s } = sim;
  if (s.t >= t) tick(sim, dayLength(s) - s.t, systems);
  tick(sim, t - s.t, systems);
}

export const nextDawn = (sim: Sim, systems: readonly System[] = SYSTEMS): void => until(sim, 0, systems);
export const nightfall = (sim: Sim, systems: readonly System[] = SYSTEMS): void => until(sim, NIGHT_START, systems);

export const told = (s: GameState, key: string): boolean => s.news.some(n => n.key === key);
export const spoken = (s: GameState): string[] =>
  s.news.filter(n => n.key === 'people.says').map(n => String(n.args.line).slice(1));
