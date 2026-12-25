import { describe, expect, it } from 'vitest';
import { AutoSwitch } from '../../src/app/autoswitch.ts';
import { AUTO_SWITCH } from '../../src/data/player.ts';
import { spawnZombie } from '../../src/sim/spawn.ts';
import { ZFlag, ZState } from '../../src/sim/state.ts';
import type { Sim } from '../../src/sim/sim.ts';
import { power } from '../../src/sim/power.ts';
import { HOUSE, order, place, run, testSim } from '../helpers.ts';

/** A yard with a running generator and one dark floodlight. */
function yard(): { sim: Sim; lit: () => boolean; pass: (seconds: number) => void; horde: (on: boolean) => void } {
  const sim = testSim({}, [power]);
  const { base, player: p, zombies: z } = sim.s;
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
  let one = -1;
  const horde = (on: boolean): void => {
    if (on) one = spawnZombie(sim, base.x + 200, base.y, 'walker', ZState.Wander, ZFlag.Wave);
    else z.alive[one] = 0;
  };
  pass(1);
  return { sim, lit: () => lamp.on, pass, horde };
}

describe('the automatic switch', () => {
  it('lights the lamps for a wave, keeps them while it is there and puts them out afterwards', () => {
    const { lit, pass, horde } = yard();
    expect(lit()).toBe(false);
    horde(true);
    pass(AUTO_SWITCH.on - 1);
    expect(lit()).toBe(false);
    pass(1.5);
    expect(lit()).toBe(true);
    pass(30);
    expect(lit()).toBe(true);
    horde(false);
    pass(AUTO_SWITCH.off + 1);
    expect(lit()).toBe(false);
  });

  it('waits for the current when the generator stands still', () => {
    const { sim, lit, pass, horde } = yard();
    const engine = sim.s.structures.find(st => st?.kind === 'generator')!;
    engine.on = false;
    horde(true);
    pass(AUTO_SWITCH.on + 5);
    expect(lit()).toBe(false);
    engine.on = true;
    pass(1);
    expect(lit()).toBe(true);
  });

  it('leaves the switch to the player who touches it, until the yard changes', () => {
    const { sim, lit, pass, horde } = yard();
    horde(true);
    pass(AUTO_SWITCH.on + 1);
    order(sim, { type: 'master' }, [power]);
    pass(10);
    expect(lit()).toBe(false);
    horde(false);
    pass(AUTO_SWITCH.off + 1);
    expect(lit()).toBe(false);
    horde(true);
    pass(AUTO_SWITCH.on + 1);
    expect(lit()).toBe(true);
  });

  it('waits for a blown fuse to be changed', () => {
    const { sim, lit, pass, horde } = yard();
    sim.s.base.fuse = true;
    horde(true);
    pass(AUTO_SWITCH.on + 5);
    expect(lit()).toBe(false);
    expect(sim.s.news).toEqual([]);
    sim.s.base.fuse = false;
    pass(1);
    expect(lit()).toBe(true);
  });

  it('does nothing twice when the player was faster', () => {
    const { sim, lit, pass, horde } = yard();
    horde(true);
    order(sim, { type: 'master' }, [power]);
    pass(AUTO_SWITCH.on + 2);
    expect(lit()).toBe(true);
  });
});
