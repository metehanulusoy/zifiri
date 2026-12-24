import { describe, expect, it } from 'vitest';
import { AutoSwitch } from '../../src/app/autoswitch.ts';
import { AUTO_SWITCH } from '../../src/data/player.ts';
import { spawnZombie } from '../../src/sim/spawn.ts';
import { ZFlag, ZState } from '../../src/sim/state.ts';
import type { Sim } from '../../src/sim/sim.ts';
import { power } from '../../src/sim/power.ts';
import { HOUSE, order, place, run, testSim } from '../helpers.ts';

/** A yard with a running generator and one dark floodlight. */
function yard(): { sim: Sim; lit: () => boolean; pass: (seconds: number) => void; auto: AutoSwitch } {
  const sim = testSim({}, [power]);
  const { base, player: p } = sim.s;
  Object.assign(base, { x: (HOUSE.x + 2) * 16, y: (HOUSE.y + 2) * 16 });
  Object.assign(p, { x: base.x, y: base.y });
  place(sim, 'generator', HOUSE.x + 1, HOUSE.y + 9, 0, { fuel: 20, on: true });
  const lamp = place(sim, 'projector', HOUSE.x + 4, HOUSE.y + 9, 0, { on: false });
  const auto = new AutoSwitch();
  const pass = (seconds: number): void => {
    for (let k = 0; k < seconds * 60; k++) {
      const press = auto.work(sim);
      run(sim, 1, press ? { cmds: [press] } : {}, [power]);
    }
  };
  pass(0.5);
  return { sim, lit: () => lamp.on, pass, auto };
}

describe('the automatic switch', () => {
  it('lights the lamps after the horn, keeps them while the wave is there and puts them out afterwards', () => {
    const { sim, lit, pass } = yard();
    const { night, zombies: z, base } = sim.s;
    expect(lit()).toBe(false);
    night.warned = 1;
    pass(AUTO_SWITCH.on - 1);
    expect(lit()).toBe(false);
    pass(1.5);
    expect(lit()).toBe(true);
    const i = spawnZombie(sim, base.x + 200, base.y, 'walker', ZState.Wander, ZFlag.Wave);
    pass(AUTO_SWITCH.wait + 10);
    expect(lit()).toBe(true);
    z.alive[i] = 0;
    pass(AUTO_SWITCH.off + 1);
    expect(lit()).toBe(false);
  });

  it('lights them again when a slow wave arrives after all', () => {
    const { sim, lit, pass } = yard();
    sim.s.night.warned = 1;
    pass(AUTO_SWITCH.wait + AUTO_SWITCH.off + 1);
    expect(lit()).toBe(false);
    spawnZombie(sim, sim.s.base.x + 200, sim.s.base.y, 'walker', ZState.Wander, ZFlag.Wave);
    pass(AUTO_SWITCH.on + 1);
    expect(lit()).toBe(true);
  });

  it('leaves the switch to the player who touches it, until the next horn', () => {
    const { sim, lit, pass } = yard();
    sim.s.night.warned = 1;
    pass(AUTO_SWITCH.on + 1);
    expect(lit()).toBe(true);
    order(sim, { type: 'master' }, [power]);
    expect(lit()).toBe(false);
    spawnZombie(sim, sim.s.base.x + 200, sim.s.base.y, 'walker', ZState.Wander, ZFlag.Wave);
    pass(10);
    expect(lit()).toBe(false);
    sim.s.night.warned = 2;
    pass(AUTO_SWITCH.on + 1);
    expect(lit()).toBe(true);
  });
});
