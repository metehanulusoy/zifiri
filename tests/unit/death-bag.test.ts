import { describe, expect, it } from 'vitest';
import { BAG } from '../../src/data/items.ts';
import { bagSize } from '../../src/sim/bag.ts';
import { clock } from '../../src/sim/clock.ts';
import { openSim } from '../../src/sim/create.ts';
import { death } from '../../src/sim/death.ts';
import { hurtPlayer } from '../../src/sim/hurt.ts';
import { order, run, testSim } from '../helpers.ts';

const ONLY = [clock, death];

describe('the bag after a death', () => {
  it.each([[[]], [['packMule' as const]]])('has the room the skills %j promise', skills => {
    const sim = testSim({}, ONLY);
    const { player: p } = sim.s;
    p.skills.push(...skills);
    hurtPlayer(sim, 999, 1, 0, 0);
    run(sim, 150, {}, ONLY);
    order(sim, { type: 'wake' }, ONLY);
    expect(p.mode).toBe('free');
    expect(p.slots).toHaveLength(BAG.hot + bagSize(sim.s));
    expect(p.slots.length - BAG.hot).toBe(BAG.sizes[0] + skills.length * BAG.skillSlots);
  });

  it('gets its places back in a game that was saved without them', () => {
    const { s, world } = testSim({}, ONLY);
    s.player.skills.push('packMule');
    openSim(s, world, ONLY, false);
    expect(s.player.slots).toHaveLength(BAG.hot + BAG.sizes[0] + BAG.skillSlots);
  });
});
