import { describe, expect, it } from 'vitest';
import { ITEMS, type ItemId } from '../../src/data/items.ts';
import { HANDS } from '../../src/data/loot.ts';
import { STRUCTURES } from '../../src/data/structures.ts';
import { makeStack } from '../../src/sim/bag.ts';
import { build } from '../../src/sim/build.ts';
import { layDown } from '../../src/sim/economy/drops.ts';
import { interact } from '../../src/sim/interact.ts';
import type { Sim } from '../../src/sim/sim.ts';
import { place, run, testSim } from '../helpers.ts';

const LIST = [interact, build];
const heaps = (sim: Sim, id: ItemId): number[] => sim.s.drops.filter(d => d.stack.id === id).map(d => d.stack.n);

describe('heaps on the ground', () => {
  it('hold no more than a stack, however much is laid down', () => {
    const sim = testSim({}, LIST);
    const { stack } = ITEMS.wood;
    layDown(sim, 900, 900, makeStack('wood', stack - 3));
    layDown(sim, 902, 900, makeStack('wood', stack * 2 + 5));
    expect(heaps(sim, 'wood')).toEqual([stack, stack, stack, 2]);
    // All of them can be seen, and one reach takes them all.
    const at = sim.s.drops.map(d => `${d.x.toFixed(1)} ${d.y.toFixed(1)}`);
    expect(new Set(at).size).toBe(at.length);
    for (const d of sim.s.drops) expect(Math.hypot(d.x - 900, d.y - 900)).toBeLessThan(HANDS.heap);
  });

  it('take all the nails of a turret that is taken down', () => {
    const sim = testSim({}, LIST);
    sim.s.player.slots.fill(null);
    const st = place(sim, 'turret', 104, 110, 0, { fuel: 157.4 });
    run(sim, 1, { cmds: [{ type: 'dismantle', id: st.id }] }, LIST);
    run(sim, STRUCTURES.turret.time * 60, {}, LIST);
    expect(sim.s.structures[st.id]).toBeNull();
    expect(heaps(sim, 'nails')).toEqual([80, 77]);
  });

  it('are forgotten when there are too many, but never a thing there is only one of', () => {
    const sim = testSim({}, LIST);
    const { drops } = sim.s;
    for (let k = 0; k < HANDS.mostDrops; k++) layDown(sim, 500 + k * 20, 500, makeStack('tyre'));
    layDown(sim, 500, 700, makeStack('carBattery'));
    expect(heaps(sim, 'tyre')).toHaveLength(HANDS.mostDrops);
    expect(heaps(sim, 'carBattery')).toEqual([1]);
    layDown(sim, 500, 900, makeStack('axe'));
    expect(drops.length).toBe(HANDS.mostDrops + 1);
  });
});
