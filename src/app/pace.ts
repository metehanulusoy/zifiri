import { DIFFICULTY } from '../data/game.ts';
import { timeScale } from '../sim/clock.ts';
import type { GameState } from '../sim/state.ts';

/** Pages behind which the world goes on, but slower for somebody who asked for an easy game. */
const HANDS_FULL: ReadonlySet<string | null> = new Set(['bag', 'build']);

/** How fast time runs against the clock on the wall: 1 is normal. `page` is the one on top, `speed` the setting. */
export function pace(s: GameState, speed: number, page: string | null, placing: boolean): number {
  const slow = placing || HANDS_FULL.has(page) ? DIFFICULTY[s.difficulty].buildSpeed : 1;
  return speed * timeScale(s) * slow;
}
