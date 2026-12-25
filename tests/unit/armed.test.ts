import { describe, expect, it } from 'vitest';
import { ITEMS, type ItemId } from '../../src/data/items.ts';
import { makeStack } from '../../src/sim/bag.ts';
import { combat } from '../../src/sim/combat.ts';
import { Btn } from '../../src/sim/input.ts';
import { items } from '../../src/sim/items.ts';
import type { Sim } from '../../src/sim/sim.ts';
import { order, run, testSim } from '../helpers.ts';

const LIST = [items, combat];

/** Bare belt but for a crowbar, a pistol in the hand and something else in the fourth slot. */
function belt(id: ItemId, n = 1): Sim {
  const sim = testSim({}, LIST);
  const { player: p } = sim.s;
  p.slots.fill(null);
  p.slots[0] = makeStack('crowbar');
  p.slots[1] = makeStack('pistol');
  p.slots[3] = { ...makeStack(id), n };
  p.hp = 40;
  p.hot = 1;
  order(sim, { type: 'slot', i: 3 }, LIST);
  return sim;
}

/** Presses the trigger once and waits. */
function press(sim: Sim, seconds: number): void {
  run(sim, 2, { buttons: Btn.Fire, ax: 60, ay: 0 }, LIST);
  run(sim, seconds * 60, { ax: 60, ay: 0 }, LIST);
}

describe('the weapon that was put away for something else', () => {
  it('is back in the hand after the bandage, even if there are more of them', () => {
    const sim = belt('bandage', 3);
    const { player: p } = sim.s;
    press(sim, ITEMS.bandage.use - 0.5);
    expect([p.hot, p.slots[3]!.n]).toEqual([3, 3]);
    run(sim, 60, {}, LIST);
    expect([p.hot, p.slots[3]!.n]).toEqual([1, 2]);
    expect(p.hp).toBeGreaterThan(40);
  });

  it('comes back after the last bottle, not before', () => {
    const sim = belt('molotov', 2);
    const { player: p } = sim.s;
    press(sim, 1);
    expect([p.hot, p.slots[3]!.n]).toEqual([3, 1]);
    press(sim, 1);
    expect([p.hot, p.slots[3]]).toEqual([1, null]);
  });

  it('gets the part that is held against it', () => {
    const sim = belt('silencer');
    const { player: p } = sim.s;
    press(sim, 0.5);
    expect(p.slots[1]!.mods).toEqual(['silencer']);
    expect([p.hot, p.slots[3]]).toEqual([1, null]);
  });

  it('is another one when that one has gone, and nothing changes without any', () => {
    const sim = belt('clock');
    const { player: p } = sim.s;
    p.slots[1] = null;
    press(sim, 0.5);
    expect(p.hot).toBe(0);
    const bare = belt('clock');
    bare.s.player.slots[0] = bare.s.player.slots[1] = null;
    press(bare, 0.5);
    expect([bare.s.player.hot, bare.s.player.slots[3]]).toEqual([3, null]);
  });

  it('stays away when something was used from another slot', () => {
    const sim = belt('wood');
    const { player: p } = sim.s;
    p.slots[4] = makeStack('bandage');
    order(sim, { type: 'use', i: 4 }, LIST);
    run(sim, 60 * (ITEMS.bandage.use + 0.5), {}, LIST);
    expect([p.hot, p.slots[4]]).toEqual([3, null]);
  });
});
