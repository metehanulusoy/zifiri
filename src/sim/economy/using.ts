import { BAG, ITEMS, type ItemId } from '../../data/items.ts';
import { HANDS } from '../../data/loot.ts';
import { LIGHTS, NEEDS } from '../../data/player.ts';
import { THROWN } from '../../data/weapons.ts';
import { bagSize, fitBag, makeStack } from '../bag.ts';
import { Ev } from '../bus.ts';
import { maxHealth } from '../fitness.ts';
import { flareHeat } from '../glare.ts';
import { From, makeNoise } from '../noise.ts';
import { say, tally } from '../say.ts';
import type { Sim } from '../sim.ts';
import type { Action, Patch, Stack } from '../state.ts';
import { begin } from './acts.ts';
import { handOver, inFront } from './drops.ts';
import { armedSlot, rearm, select } from './hand.ts';
import { ITEM_IDS, itemIndex } from './ids.ts';
import { fitOn } from './smith.ts';
import { isUsedTorch, moveStack } from './slots.ts';

/** Why using this now would be a waste, or an empty text. */
export function useless(sim: Sim, id: ItemId): string {
  const { player: p } = sim.s;
  const def = ITEMS[id];
  switch (id) {
    case 'bandage':
    case 'medkit':
      return p.hp >= maxHealth(sim.s) && p.bleed <= 0 ? 'why.healthy' : '';
    case 'antibiotic':
      return p.infection <= 0 ? 'why.noFever' : '';
    case 'flashcell':
      if (!p.light.owned) return 'why.noLight';
      return p.light.charge > LIGHTS.flashlight.life * HANDS.chargeBelow ? 'why.charged' : '';
    case 'tea':
      return p.water > HANDS.full && p.sleep > HANDS.full && p.wet <= 0 ? 'why.notThirsty' : '';
    default:
      if (def.food && p.food > HANDS.full) return 'why.notHungry';
      if (def.water && p.water > HANDS.full) return 'why.notThirsty';
      return '';
  }
}

/** Uses the thing in a slot: eats it, puts it on, lights it or takes it into the hand. */
export function useSlot(sim: Sim, i: number): void {
  const { s } = sim;
  const { player: p } = s;
  const stack = p.slots[i];
  if (!stack || p.mode === 'dead' || p.mode === 'sleep') return;
  const def = ITEMS[stack.id];
  if (def.use > 0) {
    const why = useless(sim, stack.id);
    if (why) say(sim, why);
    // Asked for in the middle of a roll, it comes as soon as he is on his feet again.
    else if (p.mode === 'roll') sim.later.push({ type: 'use', i });
    else begin(sim, 'use', itemIndex(stack.id), def.use, i);
    return;
  }
  switch (def.group) {
    case 'weapon':
      takeInHand(sim, i);
      return;
    case 'thrown':
      if (stack.id === 'flare' || stack.id === 'clock') setDown(sim, i, stack.id);
      else takeInHand(sim, i);
      return;
    case 'light':
      if (stack.id === 'torch') torch(sim, stack);
      else setDown(sim, i, 'candle');
      return;
    case 'mod':
      fitOn(sim, i === p.hot ? armedSlot(s) : p.hot, i);
      if (!p.slots[i]) rearm(s, i);
      return;
    case 'gear':
      wear(sim, i, stack.id);
      if (!p.slots[i]) rearm(s, i);
      return;
    default:
      say(sim, `why.use.${def.group === 'quest' ? stack.id : def.group}`);
  }
}

function takeInHand(sim: Sim, i: number): void {
  const { player: p } = sim.s;
  p.reload = 0;
  if (i < BAG.hot) select(sim.s, i);
  else moveStack(p.slots, i, p.slots, p.hot);
}

/** One less in the slot. What was held for it is done, or gone: the weapon comes back into the hand. */
function spend(sim: Sim, i: number, done = false): void {
  const { slots } = sim.s.player;
  const stack = slots[i]!;
  stack.n--;
  if (stack.n <= 0) slots[i] = null;
  if (done || !slots[i]) rearm(sim.s, i);
}

/** Lights the torch or puts it out. It stays in its slot while it burns, so the slot also puts it out. */
function torch(sim: Sim, stack: Stack): void {
  const { player: p } = sim.s;
  if (p.torch > 0) p.torch = 0;
  else {
    const started = p.slots.find(isUsedTorch);
    const own = started ?? stack;
    own.left ??= LIGHTS.torch.life;
    p.torch = own.left;
  }
  sim.bus.emit(Ev.LightSwitch, p.x, p.y, p.torch > 0 ? 1 : 0);
}

/** Keeps the slot in step with the torch in the hand and takes it away when it is burnt down. */
export function burnTorch(sim: Sim): void {
  const { player: p } = sim.s;
  const i = p.slots.findIndex(isUsedTorch);
  if (i < 0) return;
  const stack = p.slots[i]!;
  if (p.torch > 0) {
    stack.left = p.torch;
    return;
  }
  if (stack.left! > 0.05) return;
  delete stack.left;
  spend(sim, i);
  say(sim, 'say.torchOut');
}

const LANDED = { clock: 2, flare: 3, candle: -1 } as const;

/** Lights a flare or a candle, or winds up the clock, and sets it on the ground in front. */
function setDown(sim: Sim, i: number, id: 'candle' | 'flare' | 'clock'): void {
  const { s, bus } = sim;
  const { player: p } = s;
  if (p.vehicle >= 0) return;
  const at = inFront(sim, HANDS.candleGap);
  const seconds = id === 'candle' ? LIGHTS.candle.life : THROWN[id].time;
  const patch: Patch = { kind: id, ...at, radius: 4, t: seconds, total: seconds };
  s.patches.push(patch);
  spend(sim, i);
  if (id === 'candle') bus.emit(Ev.LightSwitch, at.x, at.y, 1);
  else bus.emit(Ev.Landed, at.x, at.y, LANDED[id]);
  if (id !== 'flare') return;
  flareHeat(sim, at.x, at.y);
  makeNoise(sim, at.x, at.y, THROWN.flare.noise, From.Weapon);
}

/** Clothes and bags are worn at once; what was worn before goes back into the bag. */
function wear(sim: Sim, i: number, id: ItemId): void {
  const { s, bus } = sim;
  const { player: p } = s;
  const isBag = id === 'bag28' || id === 'bag36';
  const old = isBag ? p.bag : p.gear;
  if (old === id) {
    say(sim, 'why.worn');
    return;
  }
  if (isBag && p.bag === 'bag36') {
    say(sim, 'why.bagSmaller');
    return;
  }
  if (isBag) p.bag = id;
  else p.gear = id;
  p.slots[i] = null;
  fitBag(s);
  if (old) handOver(sim, makeStack(old));
  bus.emit(Ev.Pickup, p.x, p.y, itemIndex(id), 1);
  if (isBag) say(sim, 'say.bag', { n: bagSize(s) });
}

/** The time is up: the thing does what it is good for. */
export function finishUse(sim: Sim, a: Action): void {
  const { s, bus } = sim;
  const { player: p } = s;
  const id = ITEM_IDS[a.id];
  // The bag may have been rearranged meanwhile.
  const i = p.slots[a.slot]?.id === id ? a.slot : p.slots.findIndex(q => q?.id === id);
  if (i < 0) return;
  const def = ITEMS[id];
  spend(sim, i, true);
  if (def.heal) {
    const before = p.hp;
    p.hp = Math.min(maxHealth(s), p.hp + def.heal);
    p.bleed = 0;
    bus.emit(Ev.Healed, p.x, p.y, Math.round(p.hp - before));
    return;
  }
  p.food = Math.min(100, p.food + (def.food ?? 0));
  p.water = Math.min(100, p.water + (def.water ?? 0));
  p.sleep = Math.min(100, p.sleep + (def.sleep ?? 0));
  p.wet = Math.max(0, p.wet - (def.warmth ?? 0));
  if (id === 'antibiotic') {
    p.infection = Math.max(0, p.infection - NEEDS.antibiotic);
    bus.emit(Ev.Ate, p.x, p.y, 3);
  } else if (id === 'flashcell') {
    p.light.charge = LIGHTS.flashlight.life;
    bus.emit(Ev.LightSwitch, p.x, p.y, p.light.on ? 1 : 0);
    say(sim, 'say.charged');
  } else if (id === 'book') {
    p.picks++;
    tally(sim, 'books');
    say(sim, 'say.book');
  } else bus.emit(Ev.Ate, p.x, p.y, id === 'tea' ? 2 : def.water ? 1 : 0);
}
