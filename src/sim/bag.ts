import { BAG, ITEMS, MATERIALS, type Cost, type ItemId } from '../data/items.ts';
import { WEAPONS, type WeaponId } from '../data/weapons.ts';
import { BASE_LEVELS } from '../data/structures.ts';
import type { GameState, Slots, Stack } from './state.ts';

/** Fresh stack; weapons start loaded and in the given condition. */
export function makeStack(id: ItemId, n = 1, q = 1): Stack {
  if (ITEMS[id].group !== 'weapon') return { id, n };
  const w = WEAPONS[id as WeaponId];
  return w.type === 'gun' ? { id, n: 1, q, mag: 0, mods: [] } : { id, n: 1, q };
}

/** Puts a stack into slots, first onto equal ones. Returns how many did not fit. */
export function putStack(slots: Slots, stack: Stack, from = 0): number {
  const max = ITEMS[stack.id].stack;
  let left = stack.n;
  if (max > 1)
    for (let i = from; i < slots.length && left > 0; i++) {
      const s = slots[i];
      if (!s || s.id !== stack.id || s.n >= max) continue;
      const k = Math.min(left, max - s.n);
      s.n += k;
      left -= k;
    }
  for (let i = from; i < slots.length && left > 0; i++) {
    if (slots[i]) continue;
    const k = Math.min(left, max);
    slots[i] = { ...stack, n: k };
    left -= k;
  }
  return left;
}

/** Gives the player an item. Weapons and useful things go to free quick slots first, material to the bag. */
export function give(s: GameState, stack: Stack): number {
  const { slots } = s.player;
  const { group } = ITEMS[stack.id];
  const quick = group === 'weapon' || group === 'medical' || group === 'thrown';
  const left = putStack(slots, stack, quick ? 0 : BAG.hot);
  if (left === 0 || quick) return left;
  return putStack(slots, { ...stack, n: left }, 0);
}

export function countIn(slots: Slots, id: ItemId): number {
  let n = 0;
  for (const s of slots) if (s?.id === id) n += s.n;
  return n;
}

/** Removes up to n and returns how many were taken. */
export function takeFrom(slots: Slots, id: ItemId, n: number): number {
  let need = n;
  for (let i = slots.length - 1; i >= 0 && need > 0; i--) {
    const s = slots[i];
    if (s?.id !== id) continue;
    const k = Math.min(need, s.n);
    s.n -= k;
    need -= k;
    if (s.n === 0) slots[i] = null;
  }
  return n - need;
}

export function inBase(s: GameState, x = s.player.x, y = s.player.y): boolean {
  const dx = x - s.base.x;
  const dy = y - s.base.y;
  return dx * dx + dy * dy < BASE_LEVELS.radius * BASE_LEVELS.radius;
}

/** The bag first, then every chest of the base while the player is at home. */
export function supplies(s: GameState): Slots[] {
  const list = [s.player.slots];
  if (inBase(s))
    for (const st of s.structures) if (st?.store && inBase(s, st.x * 16, st.y * 16)) list.push(st.store);
  return list;
}

export function owned(s: GameState, id: ItemId): number {
  let n = 0;
  for (const slots of supplies(s)) n += countIn(slots, id);
  return n;
}

export function canPay(s: GameState, cost: Cost, times = 1): boolean {
  return MATERIALS.every(m => !cost[m] || owned(s, m) >= cost[m] * times);
}

/** Takes the material, from the bag first. Check canPay before. */
export function pay(s: GameState, cost: Cost, times = 1): void {
  for (const m of MATERIALS) {
    let need = (cost[m] ?? 0) * times;
    for (const slots of supplies(s)) {
      if (need <= 0) break;
      need -= takeFrom(slots, m, need);
    }
  }
}

/** Takes finished items from the bag and the base chests. */
export function takeOwned(s: GameState, id: ItemId, n: number): number {
  let need = n;
  for (const slots of supplies(s)) {
    if (need <= 0) break;
    need -= takeFrom(slots, id, need);
  }
  return n - need;
}

export function bagSize(s: GameState): number {
  const { bag, skills } = s.player;
  const base = bag === 'bag36' ? BAG.sizes[2] : bag === 'bag28' ? BAG.sizes[1] : BAG.sizes[0];
  return base + (skills.includes('packMule') ? BAG.skillSlots : 0);
}

/** Grows the slot list after a better bag or a skill. Never shrinks it. */
export function fitBag(s: GameState): void {
  const want = BAG.hot + bagSize(s);
  while (s.player.slots.length < want) s.player.slots.push(null);
}

/** Share of the bag that is taken, 0..1. */
export function load(s: GameState): number {
  const { slots } = s.player;
  let used = 0;
  for (let i = BAG.hot; i < slots.length; i++) if (slots[i]) used++;
  return used / Math.max(1, slots.length - BAG.hot);
}

export function isHeavy(s: GameState): boolean {
  return load(s) > BAG.heavyAt;
}

export function hasSkill(s: GameState, id: string): boolean {
  return s.player.skills.includes(id);
}
