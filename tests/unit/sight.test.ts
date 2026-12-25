import { describe, expect, it } from 'vitest';
import { PI } from '../../src/core/dmath.ts';
import { BUILD } from '../../src/data/structures.ts';
import { power } from '../../src/sim/power.ts';
import type { Sim } from '../../src/sim/sim.ts';
import { litAround } from '../../src/sim/sight.ts';
import type { Structure } from '../../src/sim/state.ts';
import { NIGHT_START } from '../../src/sim/time.ts';
import { place, run, testSim } from '../helpers.ts';

const LIST = [power];

/** A turret on the meadow in front of the house at one in the morning, with all the power it wants. */
function yard(): { sim: Sim; turret: Structure } {
  const sim = testSim({}, LIST);
  sim.s.t = NIGHT_START + 3 * 3600;
  place(sim, 'generator', 104, 108, 0, { fuel: BUILD.generatorTank });
  const turret = place(sim, 'turret', 104, 112, 0, { fuel: BUILD.turretNails });
  run(sim, 30, {}, LIST);
  return { sim, turret };
}

describe('what a turret sees', () => {
  it('is nothing in the dark', () => {
    const { sim, turret } = yard();
    expect(turret.powered).toBe(true);
    expect(litAround(sim, turret)).toBe(0);
  });

  it('is a part of the ground beside a floodlight', () => {
    const { sim, turret } = yard();
    const lamp = place(sim, 'projector', 106, 110, 0, { angle: PI / 2 });
    run(sim, 30, {}, LIST);
    expect(lamp.powered).toBe(true);
    expect(litAround(sim, turret)).toBe(1);
    lamp.on = false;
    run(sim, 30, {}, LIST);
    expect(litAround(sim, turret)).toBe(0);
  });

  it('is everything by day', () => {
    const { sim, turret } = yard();
    sim.s.t = 12 * 3600;
    expect(litAround(sim, turret)).toBe(2);
  });
});
