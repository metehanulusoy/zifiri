import { clock } from '../../src/sim/clock.ts';
import { fields } from '../../src/sim/fields.ts';
import { glare } from '../../src/sim/glare.ts';
import { noise } from '../../src/sim/noise.ts';
import { NIGHT_START } from '../../src/sim/time.ts';
import { waves } from '../../src/sim/waves.ts';
import type { Sim } from '../../src/sim/sim.ts';
import type { World } from '../../src/world/grid.ts';
import { run, testSim } from '../helpers.ts';

/** Without the zombies' own system the horde appears and stands still: enough to count it, and quick. */
export const NIGHT = [clock, fields, glare, noise, waves];

/** Watches the bus while the game runs and returns the events of one kind. */
export function watch(
  sim: Sim,
  ticks: number,
  type: number,
  systems = NIGHT,
): { t: number; a: number; b: number }[] {
  const seen: { t: number; a: number; b: number }[] = [];
  for (let k = 0; k < ticks; k++) {
    run(sim, 1, {}, systems);
    const { bus } = sim;
    for (let e = 0; e < bus.n; e++) if (bus.type[e] === type) seen.push({ t: sim.s.t, a: bus.a(e), b: bus.b(e) });
    bus.clear();
  }
  return seen;
}

export function dusk(day: number, more = {}, world?: World): Sim {
  const sim = testSim(more, NIGHT, world);
  sim.debug.god = true;
  sim.s.day = day;
  sim.s.t = NIGHT_START - 30;
  return sim;
}
