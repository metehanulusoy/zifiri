import { describe, expect, it } from 'vitest';
import { ITEMS, MATERIALS, type Cost, type ItemId } from '../../src/data/items.ts';
import { BUILD, STRUCTURES, type StructureKind } from '../../src/data/structures.ts';
import { countIn, makeStack } from '../../src/sim/bag.ts';
import { build, costOf, refundOf } from '../../src/sim/build.ts';
import { interact } from '../../src/sim/interact.ts';
import { items } from '../../src/sim/items.ts';
import type { Sim } from '../../src/sim/sim.ts';
import type { Person } from '../../src/sim/state.ts';
import { place, run, testSim } from '../helpers.ts';

const LIST = [interact, items, build];
const SPOT = { x: 104, y: 110, rot: 0 } as const;

/** The player stands on the meadow with this material and a good work bench beside him. */
function game(cost: Cost = {}): Sim {
  const sim = testSim({}, LIST);
  const { slots } = sim.s.player;
  slots.fill(null);
  let k = 0;
  for (const m of MATERIALS)
    for (let n = cost[m] ?? 0; n > 0; n -= ITEMS[m].stack) slots[k++] = makeStack(m, Math.min(n, ITEMS[m].stack));
  place(sim, 'workbench', 101, 109, 0, { level: 3 });
  return sim;
}

const has = (sim: Sim, id: ItemId): number =>
  countIn(sim.s.player.slots, id) + sim.s.drops.reduce((n, d) => n + (d.stack.id === id ? d.stack.n : 0), 0);

function takeDown(sim: Sim, id: number): void {
  const { kind } = sim.s.structures[id]!;
  run(sim, 1, { cmds: [{ type: 'dismantle', id }] }, LIST);
  run(sim, STRUCTURES[kind].time * 60, {}, LIST);
  expect(sim.s.structures[id]).toBeNull();
}

describe('what a machine gives back', () => {
  const mechanic = { role: 'mechanic', state: 'base', x: 0, y: 0 } as Person;
  const full = { metal: 60, parts: 40 };

  function raise(sim: Sim, kind: StructureKind): number {
    run(sim, 1, { cmds: [{ type: 'build', kind, ...SPOT }] }, LIST);
    run(sim, STRUCTURES[kind].time * 60 + 2, {}, LIST);
    const st = sim.s.structures.find(q => q?.kind === kind);
    expect(st).toBeTruthy();
    return st!.id;
  }

  it.each(['turret', 'generator'] as const)('is never more than was paid for a %s', kind => {
    const sim = game(full);
    const helper = { ...mechanic };
    sim.s.people.push(helper);
    sim.s.player.skills.push('salvager');
    for (let round = 0; round < 3; round++) {
      helper.state = 'base';
      const id = raise(sim, kind);
      // He is out when it is taken down.
      helper.state = 'away';
      takeDown(sim, id);
      expect([has(sim, 'metal'), has(sim, 'parts')]).toEqual([full.metal, full.parts]);
    }
  });

  it('is measured at the price of the day it was built', () => {
    const { cost } = STRUCTURES.turret;
    const share = (n = 0): number => Math.round(n * BUILD.refund);
    const sim = game(full);
    const st = sim.s.structures[raise(sim, 'turret')]!;
    sim.s.people.push({ ...mechanic });
    expect(costOf(sim.s, 'turret').metal).toBeLessThan(cost.metal!);
    // While the hammer is warm everything comes back, but never more than was paid.
    expect(refundOf(sim.s, st)).toEqual({ metal: cost.metal, parts: cost.parts });
    sim.s.tick += BUILD.fresh * 60;
    expect(refundOf(sim.s, st)).toEqual({ metal: share(cost.metal), parts: share(cost.parts) });
  });
});

describe('what waits in a thing that is taken down', () => {
  it.each([
    ['garden', 'food'],
    ['rainCatcher', 'water'],
  ] as const)('the %s hands over its %s', (kind, item) => {
    const sim = game();
    takeDown(sim, place(sim, kind, 104, 110, 0, { uses: 6 }).id);
    expect(has(sim, item)).toBe(6);
    expect(has(sim, 'wood')).toBe(Math.round(STRUCTURES[kind].cost.wood! * BUILD.refund));
  });

  it('falls to the feet of somebody whose bag is full', () => {
    const sim = game();
    const { slots } = sim.s.player;
    slots.forEach((_, i) => (slots[i] = makeStack('crowbar')));
    takeDown(sim, place(sim, 'garden', 104, 110, 0, { uses: 6 }).id);
    const food = sim.s.drops.filter(d => d.stack.id === 'food').map(d => d.stack.n);
    expect(food).toEqual([3, 3]);
    expect(sim.s.news.at(-1)?.key).toBe('say.bagFull');
  });
});
