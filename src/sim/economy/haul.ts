import { DIFFICULTY } from '../../data/game.ts';
import { ITEMS, type ItemId } from '../../data/items.ts';
import { LOOT, PROMISES, REGION_MIX, SEARCH, SHELLS_FROM } from '../../data/loot.ts';
import type { ContainerKind, LootEntry } from '../../data/loot-def.ts';
import type { RegionKey } from '../../data/regions.ts';
import { SKILLS } from '../../data/skills.ts';
import { hasSkill, makeStack } from '../bag.ts';
import type { Sim } from '../sim.ts';
import type { GameState, Stack } from '../state.ts';
import { isUnique } from './ids.ts';

/** Remembered in the player's counters, so that they are saved with everything else. */
const DRY = 'loot.dry';
const seenKey = (id: ItemId): string => 'seen.' + id;

export function hasSeen(s: GameState, id: ItemId): boolean {
  return (s.player.stats[seenKey(id)] ?? 0) > 0;
}

/** How rich this game is: the difficulty times the rule of the custom mode. */
export function richness(s: GameState): number {
  return DIFFICULTY[s.difficulty].loot * s.custom.loot;
}

/** Adds a number of things as whole stacks, and remembers weapons and clothes that turned up. */
function put(sim: Sim, out: Stack[], id: ItemId, n: number, worst: number, best: number): void {
  const { s, rng } = sim;
  if (n > 0 && isUnique(id)) s.player.stats[seenKey(id)] = 1;
  const most = ITEMS[id].stack;
  for (let left = n; left > 0; left -= most)
    out.push(makeStack(id, Math.min(most, left), Math.round(rng.loot.range(worst, best) * 100) / 100));
}

/** Rounds up or down by chance, so that the average stays exact even for single things. */
function amount(sim: Sim, e: LootEntry): number {
  const { rng } = sim;
  const x = rng.loot.between(e.n[0], e.n[1]) * richness(sim.s);
  const whole = Math.floor(x);
  const n = whole + (rng.loot.chance(x - whole) ? 1 : 0);
  return isUnique(e.id) ? Math.min(1, n) : n;
}

function weightOf(s: GameState, e: LootEntry): number {
  if (e.id === 'shells' && s.day < SHELLS_FROM) return 0;
  return isUnique(e.id) && hasSeen(s, e.id) ? e.weight * SEARCH.again : e.weight;
}

/** Draws up to `count` different things from a table, at least `least` pieces of each. */
function draw(sim: Sim, kind: ContainerKind, count: number, out: Stack[], least = 0): void {
  const { entries } = LOOT[kind];
  const weights = entries.map(e => weightOf(sim.s, e));
  for (let k = 0; k < count; k++) {
    const i = sim.rng.loot.weighted(weights);
    if (i < 0) return;
    weights[i] = 0;
    put(sim, out, entries[i].id, Math.max(least, amount(sim, entries[i])), 0.45, 0.9);
  }
}

/** The weapon that is due by now, if this is a place where one would lie. */
function promised(sim: Sim, kind: ContainerKind, out: Stack[]): void {
  const { s } = sim;
  for (const p of PROMISES) {
    if (s.day < p.day || hasSeen(s, p.id) || !p.in.includes(kind)) continue;
    put(sim, out, p.id, 1, 0.8, 0.95);
    put(sim, out, p.ammo, p.n, 1, 1);
    return;
  }
}

/**
 * What lies in a place that is opened for the first time. Fixed gifts of the world come first and are always
 * there; after two empty places in a row the third one holds something; dark rooms and the first place of a game
 * are never empty.
 */
export function contents(
  sim: Sim,
  kind: ContainerKind,
  gifts: readonly { id: ItemId; n: number }[] = [],
  dark = false,
): Stack[] {
  const { s, rng } = sim;
  const { stats } = s.player;
  const out: Stack[] = [];
  for (const g of gifts) put(sim, out, g.id, g.n, 0.85, 1);
  if (!sim.debug.noLoot) {
    promised(sim, kind, out);
    const [lo, hi] = LOOT[kind].rolls;
    const sure = dark || (stats[DRY] ?? SEARCH.dry) >= SEARCH.dry;
    const count = Math.max(rng.loot.between(lo, hi), sure ? 1 : 0) + (dark ? SEARCH.darkBonus : 0);
    draw(sim, kind, count, out);
    // A poor game may round everything away; the promise not to come up empty is stronger.
    if (sure && out.length === 0) draw(sim, kind, 1, out, 1);
  }
  stats[DRY] = out.length === 0 ? (stats[DRY] ?? 0) + 1 : 0;
  return out;
}

/** What somebody sent to a region brings home: n things, one more with the skill for good scouts. */
export function haul(sim: Sim, region: RegionKey, n: number): Stack[] {
  const mix = Object.entries(REGION_MIX[region]) as [ContainerKind, number][];
  const weights = mix.map(([, w]) => w);
  const out: Stack[] = [];
  const count = n + (hasSkill(sim.s, 'goodScouts') ? SKILLS.goodScouts.value : 0);
  for (let k = 0; k < count; k++) draw(sim, mix[sim.rng.loot.weighted(weights)][0], 1, out);
  return out;
}
