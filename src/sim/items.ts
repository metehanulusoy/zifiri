import { BAG, ITEMS } from '../data/items.ts';
import { HANDS, SEARCH } from '../data/loot.ts';
import { advance, cancel, carryOn, rememberAct } from './economy/acts.ts';
import { layDown, inFront, nearestDrop, pickUp, walkOver } from './economy/drops.ts';
import { fitOn, service, takeOff } from './economy/smith.ts';
import { boxPlace, boxSlots, mindTorch, moveStack, receive, stow, tidy } from './economy/slots.ts';
import { burnTorch, finishUse, useSlot } from './economy/using.ts';
import { gunDef } from './economy/ids.ts';
import { Cause, CAUSE_KIND, Ev } from './bus.ts';
import type { Place } from './input.ts';
import { say } from './say.ts';
import type { Deed, Sim, System } from './sim.ts';
import type { Slots } from './state.ts';

const inRange = (i: number, slots: Slots): boolean => Number.isInteger(i) && i >= 0 && i < slots.length;

function slotsOf(sim: Sim, place: Place): Slots | null {
  return place === 'bag' ? sim.s.player.slots : boxSlots(sim.s);
}

/** A gun that changes hands stops being loaded. */
function steadyHands(sim: Sim, ...touched: number[]): void {
  const { player: p } = sim.s;
  if (touched.includes(p.hot)) p.reload = 0;
}

function select(sim: Sim, i: number): void {
  const { player: p } = sim.s;
  if (i === p.hot) return;
  p.hot = i;
  p.reload = 0;
}

/** Closes the open chest or cupboard when the player has walked away from it, or when it is gone. */
function watchBox(sim: Sim): void {
  const { player: p } = sim.s;
  if (!p.box || p.box.kind === 'trade') return;
  const at = boxPlace(sim);
  const reach = SEARCH.leave + (p.box.kind === 'chest' ? 0 : 24);
  if (!at || p.mode === 'dead' || (at.x - p.x) ** 2 + (at.y - p.y) ** 2 > reach * reach) p.box = null;
}

function quickMove(sim: Sim, from: Place, i: number): void {
  const { player: p } = sim.s;
  const slots = slotsOf(sim, from);
  if (!slots || !inRange(i, slots) || !slots[i]) return;
  const stack = slots[i];
  if (from === 'bag') {
    steadyHands(sim, i);
    const box = boxSlots(sim.s);
    let left: number;
    if (box) left = stow(box, stack);
    else if (i < BAG.hot) left = stow(slots, stack, BAG.hot);
    else left = stow(slots, stack, 0, BAG.hot);
    settle(slots, i, left);
    if (box && left > 0) say(sim, 'say.boxFull');
    return;
  }
  const left = receive(sim, stack);
  settle(slots, i, left);
  if (left > 0) say(sim, 'say.bagFull');
  else if (p.box?.kind === 'prop' && slots.every(q => !q)) p.box = null;
}

/** Leaves in the slot what found no room elsewhere. */
function settle(slots: Slots, i: number, left: number): void {
  if (left <= 0) slots[i] = null;
  else slots[i]!.n = left;
}

function takeAll(sim: Sim): void {
  const { player: p } = sim.s;
  const box = boxSlots(sim.s);
  if (!box) return;
  let full = false;
  box.forEach((stack, i) => {
    if (!stack) return;
    const left = receive(sim, stack);
    settle(box, i, left);
    if (left > 0) full = true;
  });
  if (full) say(sim, 'say.bagFull');
  else if (p.box?.kind === 'prop') p.box = null;
}

/** Puts the bag into the chest. Quick slots stay, and so does ammunition for the weapons that are carried. */
function storeAll(sim: Sim): void {
  const { s } = sim;
  const { slots } = s.player;
  const box = boxSlots(s);
  if (!box) return;
  const needed = new Set(slots.map(q => (q ? gunDef(q.id)?.ammo : undefined)));
  let full = false;
  for (let i = BAG.hot; i < slots.length; i++) {
    const stack = slots[i];
    if (!stack || (ITEMS[stack.id].group === 'ammo' && needed.has(stack.id as never))) continue;
    const left = stow(box, stack);
    settle(slots, i, left);
    if (left > 0) full = true;
  }
  if (full) say(sim, 'say.boxFull');
}

const drop: Deed = {
  kind: 'drop',
  find(sim, _x, _y, reach) {
    const i = nearestDrop(sim, reach);
    if (i < 0) return null;
    const d = sim.s.drops[i];
    return { kind: 'drop', id: i, x: d.x, y: d.y, label: 'do.pick', arg: `@item.${d.stack.id}`, hold: 0, rank: 2 };
  },
  done(sim) {
    pickUp(sim, 34);
  },
};

/** The bag and everything in it. */
export const items: System = {
  name: 'items',
  init: rememberAct,
  step(sim) {
    const done = advance(sim, 'use');
    if (done) finishUse(sim, done);
    rememberAct(sim);
    burnTorch(sim);
    watchBox(sim);
    if (sim.s.tick % 6 === 0) walkOver(sim);
  },
  on: {
    [Ev.Hurt](sim, e) {
      const cause = sim.bus.c(e);
      carryOn(sim, cause);
      const { player: p } = sim.s;
      // Somebody is at the player's throat: the lid falls shut, the hands are needed.
      if (p.box && cause % CAUSE_KIND === Cause.Zombie) p.box = null;
    },
  },
  commands: {
    slot(sim, { i }) {
      if (Number.isInteger(i) && i >= 0 && i < BAG.hot) select(sim, i);
    },
    cycle(sim, { by }) {
      const { player: p } = sim.s;
      for (let k = 1; k < BAG.hot; k++) {
        const i = (p.hot + (by > 0 ? k : -k) + BAG.hot) % BAG.hot;
        if (!p.slots[i]) continue;
        select(sim, i);
        return;
      }
    },
    use(sim, { i }) {
      if (inRange(i, sim.s.player.slots)) useSlot(sim, i);
    },
    drop(sim, { i, n }) {
      const { player: p } = sim.s;
      if (!inRange(i, p.slots) || p.mode === 'dead') return;
      const stack = p.slots[i];
      if (!stack) return;
      const k = Math.max(1, Math.min(stack.n, Math.floor(n ?? stack.n) || 1));
      const at = inFront(sim, HANDS.candleGap);
      steadyHands(sim, i);
      if (k < stack.n) {
        layDown(sim, at.x, at.y, { id: stack.id, n: k }, true);
        stack.n -= k;
        return;
      }
      layDown(sim, at.x, at.y, stack, true);
      mindTorch(sim.s, () => (p.slots[i] = null));
    },
    move(sim, { from, i, to, j, n }) {
      const a = slotsOf(sim, from);
      const b = slotsOf(sim, to);
      if (!a || !b || !inRange(i, a) || !inRange(j, b)) return;
      if (from === 'bag') steadyHands(sim, i);
      if (to === 'bag') steadyHands(sim, j);
      mindTorch(sim.s, () => moveStack(a, i, b, j, n));
    },
    quickMove(sim, { from, i }) {
      mindTorch(sim.s, () => quickMove(sim, from, i));
    },
    takeAll,
    storeAll(sim) {
      mindTorch(sim.s, () => storeAll(sim));
    },
    sort(sim, { place }) {
      const slots = slotsOf(sim, place);
      if (slots) tidy(slots, place === 'bag' ? BAG.hot : 0);
    },
    fit(sim, { i, mod }) {
      const { slots } = sim.s.player;
      if (!inRange(i, slots)) return;
      if (mod < 0) takeOff(sim, i, -mod - 1);
      else if (inRange(mod, slots)) fitOn(sim, i, mod);
    },
    service(sim, { i }) {
      if (inRange(i, sim.s.player.slots)) service(sim, i);
    },
    closeBox(sim) {
      sim.s.player.box = null;
    },
    cancel(sim) {
      cancel(sim);
    },
  },
  deeds: [drop],
};
