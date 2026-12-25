import { BAG, ITEMS } from '../../data/items.ts';
import type { GameState, Stack } from '../state.ts';

/** Flag: the quick slot that last held a weapon in the hand, counted from 1. */
const ARMED = 'armed';

const isWeapon = (q: Stack | null | undefined): boolean => !!q && ITEMS[q.id].group === 'weapon';

/** Takes another quick slot into the hand. A gun that is put away stops being loaded. */
export function select(s: GameState, i: number): void {
  const { player: p, story } = s;
  if (i === p.hot) return;
  if (isWeapon(p.slots[p.hot])) story.flags[ARMED] = p.hot + 1;
  p.hot = i;
  p.reload = 0;
}

/** The quick slot with the weapon that was held last, or with any other; -1 without one. */
export function armedSlot({ player: p, story }: GameState): number {
  if (isWeapon(p.slots[p.hot])) return p.hot;
  const last = (story.flags[ARMED] ?? 0) - 1;
  return isWeapon(p.slots[last]) ? last : p.slots.findIndex((q, k) => k < BAG.hot && isWeapon(q));
}

/**
 * The thing in the hand has done its work. The weapon comes back by itself, because nobody has a finger free for it in
 * the middle of a fight.
 */
export function rearm(s: GameState, slot: number): void {
  const i = armedSlot(s);
  if (slot === s.player.hot && i >= 0) select(s, i);
}
