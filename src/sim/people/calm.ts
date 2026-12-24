import { CARDS } from '../../data/who.ts';
import type { Sim } from '../sim.ts';
import { ZState } from '../state.ts';

/** Questions and cards stop the game, so they wait until nobody is at the player's throat. */
export function isCalm(sim: Sim): boolean {
  const { player: p, zombies: z, dialog, over } = sim.s;
  if (p.mode !== 'free' || p.vehicle >= 0 || p.box || dialog || over !== '') return false;
  for (let i = 0; i < z.n; i++) {
    if (z.alive[i] === 0 || (z.state[i] !== ZState.Chase && z.state[i] !== ZState.Attack)) continue;
    if ((z.x[i] - p.x) ** 2 + (z.y[i] - p.y) ** 2 < CARDS.calm ** 2) return false;
  }
  return true;
}
