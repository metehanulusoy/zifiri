import { HOME } from '../../data/loot.ts';
import { owned } from '../bag.ts';
import { Ev } from '../bus.ts';
import { weather } from '../fitness.ts';
import { isIndoors } from '../light.ts';
import { say } from '../say.ts';
import type { Deed, Sim } from '../sim.ts';
import { ZState, type Structure } from '../state.ts';
import { DT } from '../time.ts';
import { damp, feeding, feedOne, nearest, offer, room } from './devices.ts';
import { canCraft, make, recipeOf } from './making.ts';
import { isHome, midX, midY, structure } from './places.ts';

const BEAT = 6;
/** Under this many seconds a fire wants wood before anything else. */
const LOW = 20;

/** Somebody who walks through the flames puts them out and takes some of them along. */
function trampled(sim: Sim, st: Structure): boolean {
  const { zombies: z } = sim.s;
  const x = midX(st);
  const y = midY(st);
  for (let i = 0; i < z.n; i++) {
    if (z.alive[i] === 0 || z.state[i] === ZState.Sleep) continue;
    if ((z.x[i] - x) ** 2 + (z.y[i] - y) ** 2 > HOME.trample ** 2) continue;
    z.burn[i] = Math.max(z.burn[i], 1.2);
    return true;
  }
  return false;
}

/** Camp fires and torch stands burn down, outdoors twice as fast in the rain. */
export function burnDown(sim: Sim): void {
  const { s } = sim;
  if (s.tick % BEAT !== 0) return;
  for (const st of s.structures) {
    if (!st || st.fuel <= 0 || (st.kind !== 'campfire' && st.kind !== 'torchStand')) continue;
    st.fuel -= BEAT * DT * (isIndoors(sim, midX(st), midY(st)) ? 1 : weather(s, 'fire'));
    if (st.kind === 'campfire' && st.fuel > 0 && trampled(sim, st)) {
      // Half of the wood lies about and can be lit again.
      st.fuel /= 2;
      damp(sim, st);
      say(sim, 'say.trampled');
    } else if (st.fuel <= 0) {
      st.fuel = 0;
      sim.bus.emit(Ev.LightSwitch, midX(st), midY(st), 0);
      if (isHome(s, st)) say(sim, `say.out.${st.kind}`);
    }
  }
}

const relight: Deed = {
  kind: 'light',
  find(sim, _x, _y, reach) {
    const cold = (st: Structure): boolean => st.fuel <= 0 && st.t > 0;
    const st = nearest(sim, 'campfire', reach, cold) ?? nearest(sim, 'torchStand', reach, cold);
    return st && offer('light', st, 'do.light', HOME.pick, 2);
  },
  done(sim, id) {
    const st = structure(sim.s, id);
    if (st && st.fuel <= 0 && st.t > 0) damp(sim, st);
  },
};

const stoke: Deed = {
  kind: 'stoke',
  find(sim, _x, _y, reach) {
    const wood = owned(sim.s, 'wood');
    const st = wood > 0 ? nearest(sim, 'campfire', reach, q => room(q) > 0) : null;
    if (!st) return null;
    return offer('stoke', st, 'do.addWood', Math.min(wood, room(st)) * HOME.pour, st.fuel < LOW ? 2 : 4);
  },
  during: feeding,
  done: feedOne,
};

/** Warm food over the open fire. */
const cook: Deed = {
  kind: 'cook',
  find(sim, _x, _y, reach) {
    const st = nearest(sim, 'campfire', reach, q => q.fuel >= LOW);
    if (!st || canCraft(sim, 'meal') !== '') return null;
    return offer('cook', st, 'do.cook', recipeOf('meal')!.time, 3);
  },
  done(sim) {
    make(sim, recipeOf('meal')!);
  },
};

const torchUp: Deed = {
  kind: 'torchUp',
  find(sim, _x, _y, reach) {
    const st = owned(sim.s, 'torch') > 0 ? nearest(sim, 'torchStand', reach, q => room(q) > 0) : null;
    return st && offer('torchUp', st, 'do.newTorch', HOME.pick, st.fuel <= 0 ? 2 : 4);
  },
  done: feedOne,
};

export const hearthDeeds: Deed[] = [relight, stoke, cook, torchUp];
