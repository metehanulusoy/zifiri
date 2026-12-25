import { BAG, ITEMS, type ItemId } from '../../data/items.ts';
import { TILE } from '../../world/grid.ts';
import { give, putStack } from '../bag.ts';
import { Ev } from '../bus.ts';
import type { Sim } from '../sim.ts';
import type { GameState, Slots, Stack } from '../state.ts';
import { itemIndex } from './ids.ts';

/** Content of the open chest, trunk or cupboard. A trader's goods are not for taking. */
export function boxSlots(s: GameState): Slots | null {
  const { box } = s.player;
  if (!box) return null;
  if (box.kind === 'chest') return s.structures[box.id]?.store ?? null;
  if (box.kind === 'vehicle') return s.vehicles.find(v => v.id === box.id)?.store ?? null;
  if (box.kind === 'prop') return s.boxes.get(box.id)?.items ?? null;
  return null;
}

/** Where the open thing stands, or null for a trader. */
export function boxPlace(sim: Sim): { x: number; y: number } | null {
  const { s, world } = sim;
  const { box } = s.player;
  if (box?.kind === 'chest') {
    const st = s.structures[box.id];
    return st?.store ? { x: st.x * TILE + TILE / 2, y: st.y * TILE + TILE / 2 } : null;
  }
  if (box?.kind === 'vehicle') return s.vehicles.find(v => v.id === box.id) ?? null;
  if (box?.kind === 'prop') return world.props[box.id] ?? null;
  return null;
}

/** A torch that has burned for a while keeps to itself, otherwise mixing it with new ones would mend it. */
const isStarted = (stack: Stack): boolean => stack.left !== undefined && ITEMS[stack.id].stack > 1;

/** Puts a stack into the slots from `from` up to `to`. Returns how many did not fit. */
export function stow(slots: Slots, stack: Stack, from = 0, to = slots.length): number {
  if (!isStarted(stack) && to === slots.length) return putStack(slots, stack, from);
  const most = ITEMS[stack.id].stack;
  let left = stack.n;
  if (!isStarted(stack) && most > 1)
    for (let i = from; i < to && left > 0; i++) {
      const s = slots[i];
      if (!s || s.id !== stack.id || s.n >= most) continue;
      const k = Math.min(left, most - s.n);
      s.n += k;
      left -= k;
    }
  for (let i = from; i < to && left > 0; i++) {
    if (slots[i]) continue;
    slots[i] = { ...stack, n: Math.min(left, most) };
    left -= Math.min(left, most);
  }
  return left;
}

/** Hands the player a stack and says so. Returns how many did not fit; the stack itself is not changed. */
export function receive(sim: Sim, stack: Stack): number {
  const { s, bus } = sim;
  const { player: p } = s;
  let left: number;
  if (isStarted(stack)) {
    left = stow(p.slots, stack, BAG.hot);
    if (left > 0) left = stow(p.slots, stack, 0);
  } else left = give(s, stack);
  if (left < stack.n) bus.emit(Ev.Pickup, p.x, p.y, itemIndex(stack.id), stack.n - left);
  return left;
}

/** The torch that is or was in the hand; at most one of them has burned for a while. */
export const isUsedTorch = (q: Stack | null): boolean => q?.id === 'torch' && q.left !== undefined;

const holdsTorch = (s: GameState): boolean => s.player.slots.some(isUsedTorch);

/** Does something to the bag. Whoever gives his burning torch away with it holds no light any more. */
export function mindTorch(s: GameState, work: () => void): void {
  const burning = s.player.torch > 0 && holdsTorch(s);
  work();
  if (burning && !holdsTorch(s)) s.player.torch = 0;
}

const joins = (a: Stack, b: Stack): boolean =>
  a.id === b.id && ITEMS[a.id].stack > 1 && (a.left === undefined || b.left === undefined);

/**
 * Moves a stack or a part of it: onto equal things it is added, into a free slot it is laid, anything else
 * changes places with it. Returns false when nothing moved.
 */
export function moveStack(from: Slots, i: number, to: Slots, j: number, n?: number): boolean {
  const a = from[i];
  if (!a || !(j in to) || (from === to && i === j)) return false;
  const want = Math.max(1, Math.min(a.n, Math.floor(n ?? a.n) || 1));
  const b = to[j];
  if (b && joins(a, b)) {
    const k = Math.min(want, ITEMS[a.id].stack - b.n);
    if (k <= 0) return false;
    b.n += k;
    a.n -= k;
    if (a.n > 0) return true;
    if (a.left !== undefined) b.left = a.left;
    from[i] = null;
    return true;
  }
  if (want < a.n) {
    if (b) return false;
    // The torch that has been burning stays behind.
    to[j] = { id: a.id, n: want };
    a.n -= want;
    return true;
  }
  to[j] = a;
  from[i] = b;
  return true;
}

const GROUPS = ['weapon', 'ammo', 'medical', 'food', 'light', 'thrown', 'mod', 'gear', 'quest', 'material'];

const place = (id: ItemId): number => GROUPS.indexOf(ITEMS[id].group) * 100 + itemIndex(id);

/** Joins split stacks and lays equal things side by side, from slot `from` on. */
export function tidy(slots: Slots, from = 0): void {
  const list = slots.slice(from).filter(s => s !== null);
  list.sort((a, b) => place(a.id) - place(b.id) || (b.q ?? 1) - (a.q ?? 1) || b.n - a.n);
  slots.fill(null, from);
  for (const stack of list) stow(slots, stack, from);
}

/** Free slots from `from` on. */
export function roomIn(slots: Slots, from = 0): number {
  let n = 0;
  for (let i = from; i < slots.length; i++) if (!slots[i]) n++;
  return n;
}
