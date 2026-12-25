import { describe, expect, it } from 'vitest';
import type { ItemId } from '../../src/data/items.ts';
import { slotOrders } from '../../src/input/index.ts';
import { Btn, idleInput } from '../../src/sim/input.ts';
import type { Sim } from '../../src/sim/sim.ts';
import { HOUSE, run, testSim } from '../helpers.ts';

/** A wounded player with a crowbar in the hand and this in the second slot. */
function wounded(id: ItemId): Sim {
  const sim = testSim();
  const { player: p } = sim.s;
  p.x = p.px = (HOUSE.x + 4) * 16;
  p.y = p.py = (HOUSE.y + 3) * 16;
  p.slots.fill(null);
  p.slots[0] = { id: 'crowbar', n: 1, hp: 1 } as never;
  p.slots[1] = { id, n: 2 };
  Object.assign(p, { hot: 0, hp: 40, food: 30, water: 30, infection: 30 });
  return sim;
}

/** One touch on a quick slot. */
const touch = (sim: Sim, i: number): void => run(sim, 1, { ...idleInput(), cmds: slotOrders(sim, i) });

describe('a touch on a quick slot', () => {
  it('puts on a bandage at once and leaves the weapon in the hand', () => {
    const sim = wounded('bandage');
    const { player: p } = sim.s;
    touch(sim, 1);
    run(sim, 110);
    expect(p.hp).toBeGreaterThan(60);
    expect([p.hot, p.slots[1]?.n]).toEqual([0, 1]);
  });

  it('eats, drinks and lights the torch the same way', () => {
    for (const id of ['food', 'water', 'antibiotic', 'torch'] as const) {
      const sim = wounded(id);
      const { player: p } = sim.s;
      const before = [p.food, p.water, p.infection, p.torch];
      touch(sim, 1);
      run(sim, 110);
      expect(p.hot, id).toBe(0);
      expect(
        [p.food, p.water, p.infection, p.torch].some((v, i) => Math.abs(v - before[i]) > 5),
        id,
      ).toBe(true);
    }
  });

  it('comes before the work of the hands, and a second touch does not begin once more', () => {
    const sim = wounded('bandage');
    const { player: p } = sim.s;
    p.action = { kind: 'deed:search', id: 0, t: 0, total: 9, slot: -1 };
    p.mode = 'act';
    touch(sim, 1);
    expect(p.action?.kind).toBe('use');
    run(sim, 40);
    const { t } = p.action!;
    touch(sim, 1);
    expect(p.action!.t).toBeGreaterThan(t);
  });

  it('leaves the work of the hands alone when it would be of no use', () => {
    const sim = wounded('bandage');
    const { player: p } = sim.s;
    p.hp = 100;
    p.action = { kind: 'build', id: 0, t: 0.5, total: 9, slot: -1 };
    p.mode = 'act';
    touch(sim, 1);
    expect(p.action?.kind).toBe('build');
    expect(sim.s.news.map(n => n.key)).toContain('why.healthy');
  });

  it('counts in the middle of a roll as well', () => {
    const sim = wounded('bandage');
    const { player: p } = sim.s;
    run(sim, 1, { mx: 1, buttons: Btn.Roll });
    expect(p.mode).toBe('roll');
    touch(sim, 1);
    run(sim, 130);
    expect(p.hp).toBeGreaterThan(60);
    expect(p.slots[1]?.n).toBe(1);
  });

  it('is taken back by a roll, and nothing is used up', () => {
    const sim = wounded('medkit');
    const { player: p } = sim.s;
    touch(sim, 1);
    run(sim, 30);
    expect(p.action?.kind).toBe('use');
    run(sim, 1, { mx: 1, buttons: Btn.Roll });
    expect([p.mode, p.action]).toEqual(['roll', null]);
    run(sim, 200);
    expect([p.hp, p.slots[1]?.n]).toEqual([40, 2]);
  });

  it('takes a weapon and whatever is thrown into the hand', () => {
    for (const id of ['pistol', 'molotov', 'flare'] as const) {
      const sim = wounded(id);
      touch(sim, 1);
      expect(sim.s.player.hot, id).toBe(1);
      expect(sim.s.player.slots[1]?.n, id).toBe(2);
    }
    expect(slotOrders(wounded('food'), 4)).toEqual([{ type: 'slot', i: 4 }]);
  });
});
