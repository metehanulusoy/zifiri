import { Ev } from './bus.ts';
import type { System } from './sim.ts';
import { chop, stepChop } from './nature/chop.ts';
import { forage, tea } from './nature/gather.ts';
import { sweep } from './nature/marks.ts';
import { fish, hintAtPools, water } from './nature/water.ts';

export { findsNear } from './nature/gather.ts';
export { floatOf } from './nature/water.ts';

/** What the valley gives to those who go out: wood, water, tea, fish and what still grows in the gardens. */
export const nature: System = {
  name: 'nature',
  step(sim) {
    stepChop(sim);
    if (sim.s.tick % 30 === 0) hintAtPools(sim);
  },
  on: {
    [Ev.Phase](sim, e) {
      if (sim.bus.a(e) === 0) sweep(sim.s);
    },
  },
  deeds: [chop, tea, forage, water, fish],
};
