import { ITEMS } from '../data/items.ts';
import { AIM } from '../data/weapons.ts';
import { say } from './say.ts';
import type { Sim } from './sim.ts';
import type { Player, Stack } from './state.ts';

/** The weapon in the hand, or null for bare hands and things. */
export function heldWeapon(p: Player): Stack | null {
  const s = p.slots[p.hot];
  return s && ITEMS[s.id].group === 'weapon' ? s : null;
}

export function wear(sim: Sim, stack: Stack, by: number): void {
  const before = stack.q ?? 1;
  stack.q = Math.max(0, before - by);
  if (before >= AIM.worn && stack.q < AIM.worn) say(sim, 'say.worn', { item: `@item.${stack.id}` });
}
