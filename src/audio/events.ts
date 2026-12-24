/** Every event of the simulation finds its sound here, or is named as one that has none. */
import { Ev, type EvCode } from '../sim/bus.ts';
import { FIGHT } from './events-fight.ts';
import { WORLD } from './events-world.ts';
import type { Stage } from './stage.ts';

export type Reactions = Partial<Record<number, (st: Stage, e: number) => void>>;

/** Known, and meant to be silent. */
export const SILENT: ReadonlySet<EvCode> = new Set<EvCode>([
  // A radius for zombie ears; whatever made it is heard by its own event.
  Ev.Noise,
  // A door or a wall changed; the door event speaks for it.
  Ev.WorldChanged,
  // A line of text on the screen.
  Ev.News,
]);

export const HEARD: Reactions = { ...FIGHT, ...WORLD };

/** Goes through the events of this frame. The bus is emptied by the game loop, not here. */
export function react(st: Stage): void {
  const { bus } = st.sim;
  for (let e = 0; e < bus.n; e++) HEARD[bus.type[e]]?.(st, e);
}
