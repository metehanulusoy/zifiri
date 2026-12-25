import { PEOPLE } from '../../data/people.ts';
import { SPECIAL } from '../../data/zombies.ts';
import type { Sim } from '../sim.ts';
import { airTime } from '../throw.ts';

/** Does a gob of acid come down here in a moment? Nobody sees it any sooner. */
function isSpatAt(sim: Sim, x: number, y: number, range: number): boolean {
  for (const q of sim.s.shots) {
    if (q.kind !== 'acid') continue;
    const left = airTime(q);
    if (left > PEOPLE.heed) continue;
    if ((q.x + q.vx * left - x) ** 2 + (q.y + q.vy * left - y) ** 2 < (SPECIAL.acidSplash + range) ** 2)
      return true;
  }
  return false;
}

/** Is there acid or fire on the ground within so many pixels of this spot, or acid just about to land there? */
export function isFoul(sim: Sim, x: number, y: number, range: number): boolean {
  for (const q of sim.s.patches)
    if ((q.kind === 'acid' || q.kind === 'fire') && (q.x - x) ** 2 + (q.y - y) ** 2 < (q.radius + range) ** 2)
      return true;
  return isSpatAt(sim, x, y, range);
}
