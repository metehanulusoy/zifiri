import { describe, expect, it } from 'vitest';
import { NIGHTS } from '../../src/data/nights.ts';
import { PACK } from '../../src/data/pack.ts';
import { Ev } from '../../src/sim/bus.ts';
import type { Sim } from '../../src/sim/sim.ts';
import { ZFlag } from '../../src/sim/state.ts';
import { nightBudget, nightTime, planNight } from '../../src/sim/waves.ts';
import { zombies } from '../../src/sim/zombies.ts';
import { run } from '../helpers.ts';
import { dusk, NIGHT } from './night-kit.ts';

const WALKING = [...NIGHT, zombies];
const SCREAM = PACK.at[PACK.wave];

/** How far those who wait for the scream are from the bed. */
function waiting({ s }: Sim): number[] {
  const { zombies: z, base } = s;
  const out: number[] = [];
  for (let i = 0; i < z.n; i++)
    if (z.alive[i] === 1 && (z.flags[i] & ZFlag.Gathering) !== 0)
      out.push(Math.hypot(z.x[i] - base.x, z.y[i] - base.y));
  return out;
}

/** Runs until so many seconds after nightfall and counts the screams from out there in the ring. */
function until(sim: Sim, second: number): number {
  const { bus, s } = sim;
  let n = 0;
  while (nightTime(s) < second) {
    run(sim, 1, {}, WALKING);
    for (let e = 0; e < bus.n; e++)
      if (bus.type[e] === Ev.Scream && Math.hypot(bus.x(e) - s.base.x, bus.y(e) - s.base.y) > PACK.ring[0] - 20)
        n++;
    bus.clear();
  }
  return n;
}

describe('the eighth night', () => {
  it('spends its own budget on a third wave from all sides', () => {
    const sim = dusk(PACK.night);
    planNight(sim);
    const { waves } = sim.s.night;
    expect(waves.reduce((a, w) => a + w.budget, 0)).toBeCloseTo(1, 5);
    expect(waves.map(w => w.ways.length)).toEqual([2, 2, PACK.ways, 2, 2]);
    expect(nightBudget(sim.s)).toBe(NIGHTS[PACK.night - 1].budget);
    // The others keep the common shape.
    const other = dusk(PACK.night - 1);
    planNight(other);
    for (const w of other.s.night.waves) expect(w.ways).toHaveLength(2);
  });

  it('lets them stand around the house and wait until one of them screams', () => {
    const sim = dusk(PACK.night);
    until(sim, SCREAM - 1);
    const ring = waiting(sim);
    expect(ring.length).toBeGreaterThan(15);
    // They are there, and nobody has come any closer.
    expect(ring.filter(d => d < PACK.ring[1] + 40).length).toBeGreaterThan(ring.length * 0.7);
    expect(Math.min(...ring)).toBeGreaterThan(PACK.ring[0] - 20);
    expect(until(sim, SCREAM + 0.5)).toBe(1);
    expect(waiting(sim)).toHaveLength(0);
  });
});
