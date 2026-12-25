import { createState, openSim, sealState, type NewGame } from '../sim/create.ts';
import { SYSTEMS } from '../sim/index.ts';
import { canGoOn, goOn } from '../sim/quest/endings.ts';
import type { Sim } from '../sim/sim.ts';
import type { GameState } from '../sim/state.ts';
import { generateTown } from '../world/town.ts';

/** A new game in a new town. */
export const found = (o: NewGame): Sim => openSim(createState(o), generateTown(o.seed), SYSTEMS, true);

/** A game that has a past. `cap` is how many zombies this machine can keep awake. */
export function reopen(state: GameState, cap: number): Sim {
  state.cap = cap;
  return openSim(state, generateTown(state.seed, state.town), SYSTEMS, false);
}

/** From an ending into the endless game, opened like a saved one: so the sound, the saves and the pages begin anew too. */
export function onward(sim: Sim | null): Sim | null {
  if (!sim || !canGoOn(sim.s)) return null;
  const state = sealState(sim);
  goOn(state);
  return reopen(state, state.cap);
}
