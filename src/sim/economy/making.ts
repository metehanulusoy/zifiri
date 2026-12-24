import { ITEMS, MATERIALS, type ItemId } from '../../data/items.ts';
import { CRAFT } from '../../data/loot.ts';
import { RECIPES, type Recipe } from '../../data/recipes.ts';
import { TILE } from '../../world/grid.ts';
import { canPay, makeStack, owned, pay, takeOwned } from '../bag.ts';
import { Ev } from '../bus.ts';
import { say, tally } from '../say.ts';
import type { Sim } from '../sim.ts';
import type { GameState } from '../state.ts';
import { handOver } from './drops.ts';
import { itemIndex } from './ids.ts';
import { atHome, benchLevel, hasNear } from './places.ts';

export function recipeOf(id: string): Recipe | null {
  return RECIPES.find(r => r.id === id) ?? null;
}

/** Is a fire burning within arm's reach of the cook? */
export function nearFire(s: GameState): boolean {
  const { player: p } = s;
  return s.structures.some(
    st =>
      st?.kind === 'campfire' &&
      st.fuel > 0 &&
      (st.x * TILE + 8 - p.x) ** 2 + (st.y * TILE + 8 - p.y) ** 2 < CRAFT.fireReach ** 2,
  );
}

/** What the place lacks for this recipe, or an empty text. Whatever is eaten or drunk hot needs a fire. */
function placeFor(s: GameState, r: Recipe): string {
  if (ITEMS[r.makes].group === 'food' && !nearFire(s)) return 'why.fire';
  if (r.at >= 4) {
    if (!hasNear(s, 'infirmary')) return 'why.infirmary';
    return r.at === 5 && !atHome(s, 'doctor') ? 'why.doctor' : '';
  }
  return benchLevel(s) < r.at ? `why.bench${r.at}` : '';
}

/** Is there a place in the bag for the result, if need be the one its material leaves behind? */
function hasRoom(s: GameState, r: Recipe): boolean {
  const { slots } = s.player;
  const most = ITEMS[r.makes].stack;
  if (slots.some(q => !q || (q.id === r.makes && q.n < most))) return true;
  const usedUp = (id: ItemId, n: number): boolean => {
    let i = slots.length - 1;
    while (i >= 0 && slots[i]!.id !== id) i--;
    return i >= 0 && slots[i]!.n <= n;
  };
  return (r.from !== undefined && usedUp(r.from, 1)) || MATERIALS.some(m => usedUp(m, r.cost[m] ?? 0));
}

/** Why this cannot be made here and now, as a text key; empty when it can. */
export function canCraft(sim: Sim, id: string, times = 1): string {
  const { s } = sim;
  const r = recipeOf(id);
  if (!r) return 'why.material';
  const why = placeFor(s, r);
  if (why) return why;
  if (r.from && owned(s, r.from) < times) return `why.need.${r.from}`;
  if (!canPay(s, r.cost, times)) return 'why.material';
  return hasRoom(s, r) ? '' : 'why.room';
}

/** Takes the material and hands over the result. Returns false, with a word why, when something is missing by now. */
export function make(sim: Sim, r: Recipe): boolean {
  const { s, bus } = sim;
  const { player: p } = s;
  const why = canCraft(sim, r.id);
  if (why) {
    say(sim, why);
    return false;
  }
  pay(s, r.cost);
  if (r.from) takeOwned(s, r.from, 1);
  handOver(sim, makeStack(r.makes, r.n));
  tally(sim, 'crafted');
  bus.emit(Ev.Crafted, p.x, p.y, itemIndex(r.makes));
  return true;
}
