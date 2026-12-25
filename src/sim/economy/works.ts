import { BAG, ITEMS, MATERIALS, type Cost, type MaterialId } from '../../data/items.ts';
import { PEOPLE } from '../../data/people.ts';
import { LIGHTS } from '../../data/player.ts';
import { SKILLS } from '../../data/skills.ts';
import { BASE_LEVELS, BUILD, STRUCTURES, type StructureKind } from '../../data/structures.ts';
import { WORK } from '../../data/loot.ts';
import { PI } from '../../core/dmath.ts';
import { hasSkill, owned, pay, supplies } from '../bag.ts';
import { Ev } from '../bus.ts';
import { fitBonus } from '../fitness.ts';
import { linkStructure } from '../gridmap.ts';
import { KIND_LIST } from '../hurt.ts';
import type { Sim } from '../sim.ts';
import type { GameState, Slots, Stack, Structure } from '../state.ts';
import { DT } from '../time.ts';
import { layDown } from './drops.ts';
import { atHome, isHome, midX, midY } from './places.ts';
import { receive, stow } from './slots.ts';
import { costOf, isCheap, paidFor } from './site.ts';

export const chestSize = (s: GameState): number => BAG.chest + (s.base.level - 1) * BASE_LEVELS.chestSlots;

/** What makes one kind different from a plain wall on its first day. */
function firstDay(s: GameState, kind: StructureKind): Partial<Structure> {
  switch (kind) {
    case 'chest':
      return { store: new Array<null>(chestSize(s)).fill(null) as Slots };
    case 'generator':
      return { on: false, uses: isCheap(s, kind) ? 1 : 0 };
    case 'turret':
      return { uses: isCheap(s, kind) ? 1 : 0 };
    case 'campfire':
      return { fuel: WORK.firstFire * BUILD.campfirePerWood };
    case 'torchStand':
      return { fuel: LIGHTS.torch.life };
    default:
      return {};
  }
}

/** Puts a finished structure into the world without a word about it. Free numbers are used again. */
export function setUp(
  sim: Sim,
  kind: StructureKind,
  x: number,
  y: number,
  rot: number,
  more: Partial<Structure> = {},
): Structure {
  const { s } = sim;
  let id = s.structures.indexOf(null);
  if (id < 0) id = s.structures.length;
  const st: Structure = {
    id,
    kind,
    x,
    y,
    rot: rot & 3,
    hp: STRUCTURES[kind].hp,
    on: true,
    powered: false,
    angle: (rot & 3) * (PI / 2),
    fuel: 0,
    level: 1,
    uses: 0,
    t: 0,
    store: null,
    ...firstDay(s, kind),
    ...more,
  };
  s.structures[id] = st;
  linkStructure(sim, st, true);
  return st;
}

/** The player's own work: everybody hears about it. */
export function raise(sim: Sim, kind: StructureKind, x: number, y: number, rot: number): Structure {
  const st = setUp(sim, kind, x, y, rot);
  sim.bus.emit(Ev.Built, midX(st), midY(st), st.id, KIND_LIST.indexOf(kind));
  return st;
}

/** Health points per second under the player's hammer. */
export function repairRate(s: GameState, st: Structure): number {
  const { hp } = STRUCTURES[st.kind];
  let rate = Math.min(BUILD.repairPerSecond, hp / WORK.shortest) * fitBonus(s);
  if (hasSkill(s, 'handyman')) rate *= SKILLS.handyman.value;
  if (atHome(s, 'mechanic') && isHome(s, st)) rate *= PEOPLE.mechanicRepair;
  return rate * (1 + (s.player.gifts[2] ?? 0) * WORK.perGift);
}

/** Material is owed in fractions and paid piece by piece; the rest waits for the next repair. */
const debt = (m: MaterialId): string => 'owe.' + m;

/** Everything that went into a structure, all levels of a work bench included. */
function valueOf(st: Structure): Cost {
  const cost = paidFor(st);
  const out: Cost = {};
  for (const m of MATERIALS) if (cost[m]) out[m] = cost[m] * (st.kind === 'workbench' ? st.level : 1);
  return out;
}

/** Material this repair cannot do without and the player does not have, or null. */
export function lacksFor(s: GameState, st: Structure): MaterialId | null {
  const { hp } = STRUCTURES[st.kind];
  const cost = costOf(s, st.kind);
  const share = (BUILD.repairCost * (hp - st.hp)) / hp;
  for (const m of MATERIALS)
    if (cost[m] && (s.player.stats[debt(m)] ?? 0) + cost[m] * share >= 1 && owned(s, m) < 1) return m;
  return null;
}

/** Mends by some health points and takes the material for it. Returns false when it ran out. */
export function mend(sim: Sim, st: Structure, hp: number): boolean {
  const { s } = sim;
  const { stats } = s.player;
  const full = STRUCTURES[st.kind].hp;
  const cost = costOf(s, st.kind);
  for (const m of MATERIALS) if (cost[m] && (stats[debt(m)] ?? 0) >= 1 && owned(s, m) < 1) return false;
  const gain = Math.min(hp, full - st.hp);
  st.hp += gain;
  for (const m of MATERIALS) {
    if (!cost[m]) continue;
    let owe = (stats[debt(m)] ?? 0) + (cost[m] * BUILD.repairCost * gain) / full;
    while (owe >= 1 && owned(s, m) >= 1) {
      pay(s, { [m]: 1 });
      owe--;
    }
    stats[debt(m)] = owe;
  }
  return true;
}

/** Gives material back: into the bag, then into the chests at home, then onto the ground. */
export function handBack(sim: Sim, cost: Cost, x: number, y: number): void {
  const { s } = sim;
  for (const m of MATERIALS) {
    for (let n = cost[m] ?? 0; n > 0; n -= ITEMS[m].stack) {
      const stack = { id: m, n: Math.min(n, ITEMS[m].stack) };
      stack.n = receive(sim, stack);
      for (const slots of supplies(s).slice(1)) if (stack.n > 0) stack.n = stow(slots, stack);
      if (stack.n > 0) layDown(sim, x, y, stack);
    }
  }
}

/** What is waiting to be taken from a garden or a rain catcher, or null. */
export function cropOf(st: Structure): Stack | null {
  const id = st.kind === 'garden' ? 'food' : st.kind === 'rainCatcher' ? 'water' : null;
  return id && st.uses >= 1 ? { id, n: Math.floor(st.uses) } : null;
}

/** Notes what was built last: it can be taken back whole as long as the hammer is still warm. */
export function noteBuilt(s: GameState, st: Structure): void {
  s.story.flags.built = st.id;
  s.story.flags.builtAt = s.tick;
}

export function isFresh(s: GameState, st: Structure): boolean {
  const { built, builtAt = 0 } = s.story.flags;
  return built === st.id && (s.tick - builtAt) * DT < BUILD.fresh;
}

/** Material that comes back when a structure is taken down. Damage lowers it, else rebuilding would beat repairing. */
export function refundOf(s: GameState, st: Structure): Cost {
  const usual = hasSkill(s, 'salvager') ? SKILLS.salvager.value : BUILD.refund;
  const share = (isFresh(s, st) ? 1 : usual) * (st.hp / STRUCTURES[st.kind].hp);
  const value = valueOf(st);
  const out: Cost = {};
  for (const m of MATERIALS) if (value[m]) out[m] = Math.round(value[m] * share);
  return out;
}
