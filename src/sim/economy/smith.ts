import { ITEMS, type ItemId } from '../../data/items.ts';
import { HANDS } from '../../data/loot.ts';
import { AIM } from '../../data/weapons.ts';
import { canPay, makeStack, pay } from '../bag.ts';
import { Ev } from '../bus.ts';
import { say } from '../say.ts';
import type { Sim } from '../sim.ts';
import type { Stack } from '../state.ts';
import { handOver } from './drops.ts';
import { gunDef, itemIndex } from './ids.ts';
import { benchLevel } from './places.ts';

/** Does this extra go on that weapon? Silencers fit rifled barrels, big magazines need a magazine. */
export function fits(gun: ItemId, mod: ItemId): boolean {
  const def = gunDef(gun);
  if (!def || def.flight > 0 || def.ammo === 'fuel') return false;
  if (mod === 'silencer') return def.ammo === 'ammo9' || def.ammo === 'rifle';
  if (mod === 'bigmag') return !def.single;
  return mod === 'gunlight';
}

/** Puts the extra from one slot on the weapon in another. */
export function fitOn(sim: Sim, weapon: number, slot: number): void {
  const { s, bus } = sim;
  const { player: p } = s;
  const gun = p.slots[weapon];
  const mod = p.slots[slot];
  if (!mod || ITEMS[mod.id].group !== 'mod') return;
  if (!gun || !fits(gun.id, mod.id)) {
    say(sim, 'why.fit');
    return;
  }
  gun.mods ??= [];
  if (gun.mods.includes(mod.id)) {
    say(sim, 'why.fitted');
    return;
  }
  gun.mods.push(mod.id);
  if (mod.id === 'silencer') gun.left = mod.left ?? AIM.silencerShots;
  p.slots[slot] = null;
  if (weapon === p.hot) p.reload = 0;
  bus.emit(Ev.Crafted, p.x, p.y, itemIndex(mod.id));
}

/** Takes an extra off again. Rounds that no longer have room go back into the bag. */
export function takeOff(sim: Sim, weapon: number, which: number): void {
  const { player: p } = sim.s;
  const gun = p.slots[weapon];
  const mod = gun?.mods?.[which];
  const def = gun ? gunDef(gun.id) : null;
  if (!gun || !mod || !def) return;
  gun.mods!.splice(which, 1);
  const stack: Stack = makeStack(mod);
  if (mod === 'silencer') {
    stack.left = gun.left ?? AIM.silencerShots;
    delete gun.left;
  }
  const over = (gun.mag ?? 0) - def.mag;
  if (mod === 'bigmag' && over > 0) {
    gun.mag = def.mag;
    handOver(sim, makeStack(def.ammo, over));
  }
  if (weapon === p.hot) p.reload = 0;
  handOver(sim, stack);
}

/** Oil, a file and a bit of metal make a weapon as good as new. */
export function service(sim: Sim, i: number): void {
  const { s, bus } = sim;
  const { player: p } = s;
  const stack = p.slots[i];
  if (!stack || ITEMS[stack.id].group !== 'weapon') return;
  const cost = { metal: AIM.serviceMetal };
  if ((stack.q ?? 1) > HANDS.serviceBelow) say(sim, 'why.good');
  else if (benchLevel(s) === 0) say(sim, 'why.bench1');
  else if (!canPay(s, cost)) say(sim, 'why.material');
  else {
    pay(s, cost);
    stack.q = 1;
    bus.emit(Ev.Repairing, p.x, p.y);
  }
}
