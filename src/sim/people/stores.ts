import { ITEMS, type ItemId } from '../../data/items.ts';
import { countIn, takeFrom } from '../bag.ts';
import { layDown } from '../economy/drops.ts';
import { isHome } from '../economy/places.ts';
import { stow } from '../economy/slots.ts';
import type { Sim } from '../sim.ts';
import type { GameState, Slots, Stack, Structure } from '../state.ts';

/** People only take from the chests of the house, never from the player's bag. */
export function chests(s: GameState): Slots[] {
  const list: Slots[] = [];
  for (const st of s.structures) if (st?.store && isHome(s, st)) list.push(st.store);
  return list;
}

export function stored(s: GameState, id: ItemId): number {
  let n = 0;
  for (const slots of chests(s)) n += countIn(slots, id);
  return n;
}

/** Takes up to n pieces out of the chests and returns how many there were. */
export function fetch(s: GameState, id: ItemId, n: number): number {
  let need = n;
  for (const slots of chests(s)) {
    if (need <= 0) break;
    need -= takeFrom(slots, id, need);
  }
  return n - need;
}

/** Puts a stack into the chests; what does not fit is laid down next to whoever brought it. */
export function putAway(sim: Sim, stack: Stack, x: number, y: number): void {
  let left = stack.n;
  for (const slots of chests(sim.s)) if (left > 0) left = stow(slots, { ...stack, n: left });
  for (const most = ITEMS[stack.id].stack; left > 0; left -= most)
    layDown(sim, x, y, { ...stack, n: Math.min(left, most) });
}

/** The best structure of a kind in the house, highest level first, or null. */
export function ownStructure(s: GameState, kind: Structure['kind']): Structure | null {
  let best: Structure | null = null;
  for (const st of s.structures)
    if (st?.kind === kind && isHome(s, st) && (!best || st.level > best.level)) best = st;
  return best;
}
