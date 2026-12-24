import type { Sim } from '../sim.ts';
import type { Entry } from './plan.ts';

/** What makes one kind of happening. The calendar and the clock around it are the same for all of them. */
export interface Kind {
  /** At dawn: finds the place. Returns false when there is none, then the day goes without it. */
  place?(sim: Sim, e: Entry): boolean;
  /**
   * The warning is due. Returns false when it makes no sense any more, or 'wait' to be asked again next tick.
   * `e.at` is the tick at which it acts.
   */
  warn(sim: Sim, e: Entry): boolean | 'wait';
  /** Time is up. Whatever goes on afterwards leaves the stage at Acting. */
  begin(sim: Sim, e: Entry): void;
  /** Every tick from the warning on, before and after it acts. */
  step?(sim: Sim, e: Entry): void;
  /** The day is over, or the game is loaded without it; tidy up. */
  end?(sim: Sim, e: Entry): void;
  /** Stays on the list over night. */
  stays?(e: Entry): boolean;
}
