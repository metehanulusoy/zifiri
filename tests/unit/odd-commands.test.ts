import { describe, expect, it } from 'vitest';
import { pack, unpack } from '../../src/core/save.ts';
import { ITEMS, type ItemId } from '../../src/data/items.ts';
import { makeStack } from '../../src/sim/bag.ts';
import { sealState } from '../../src/sim/create.ts';
import type { Command } from '../../src/sim/input.ts';
import type { Sim } from '../../src/sim/sim.ts';
import { order, place, run, testSim } from '../helpers.ts';

const ODD = [NaN, Infinity, -Infinity, 0.5, 1.5, -0.5, -1, 1e9];

/** Everything the player owns: in the bag, in the chest, in the engines and on the ground. */
function owned(sim: Sim, id: ItemId): number {
  const { s } = sim;
  const lists = [s.player.slots, ...s.structures.map(st => st?.store ?? [])];
  let n = 0;
  for (const slots of lists) for (const q of slots) if (q?.id === id) n += q.n;
  for (const d of s.drops) if (d.stack.id === id) n += d.stack.n;
  return n;
}

/** Hands and chest full, every machine of the yard within reach. */
function household(): Sim {
  const sim = testSim();
  const { player: p } = sim.s;
  p.slots.fill(null);
  (['wood', 'metal', 'nails', 'torch', 'fuel', 'bandage', 'wood'] as const).forEach(
    (id, k) => (p.slots[k] = makeStack(id, Math.min(5, ITEMS[id].stack))),
  );
  const store = [makeStack('wood', 4), makeStack('metal', 3), null, null];
  place(sim, 'chest', 104, 108, 0, { store });
  place(sim, 'generator', 102, 108, 0, { fuel: 2.5, on: false });
  place(sim, 'turret', 102, 109, 0, { fuel: 20, on: false });
  place(sim, 'campfire', 104, 109, 0, { fuel: 0 });
  place(sim, 'torchStand', 103, 110, 0, { fuel: 0 });
  p.box = { kind: 'chest', id: 0 };
  run(sim, 1);
  return sim;
}

function healthy(sim: Sim): void {
  const { s } = sim;
  for (const slots of [s.player.slots, s.structures[0]!.store!])
    for (const q of slots)
      if (q) {
        expect(Number.isInteger(q.n) && q.n >= 1, JSON.stringify(q)).toBe(true);
        expect(q.n).toBeLessThanOrEqual(ITEMS[q.id].stack);
      }
  for (const st of s.structures) if (st) expect(Number.isFinite(st.fuel) && st.fuel >= 0, st.kind).toBe(true);
  expect(typeof unpack(pack(sealState(sim)))).toBe('object');
}

describe('commands with numbers nobody means', () => {
  const orders = (n: number): Command[] => [
    { type: 'move', from: 'bag', i: 0, to: 'box', j: 0, n },
    { type: 'move', from: 'bag', i: 0, to: 'box', j: 2, n },
    { type: 'move', from: 'bag', i: 0, to: 'bag', j: 6, n },
    { type: 'move', from: 'bag', i: n, to: 'box', j: n },
    { type: 'drop', i: 0, n },
    { type: 'drop', i: n },
    { type: 'use', i: n },
    { type: 'slot', i: n },
    { type: 'quickMove', from: 'box', i: n },
    { type: 'fit', i: n, mod: n },
    { type: 'fit', i: 0, mod: n },
    { type: 'service', i: n },
  ];

  it('lose nothing and double nothing in the bag', () => {
    for (const n of ODD)
      for (const cmd of orders(n)) {
        const sim = household();
        const before = (['wood', 'metal', 'nails'] as const).map(id => owned(sim, id));
        order(sim, cmd);
        healthy(sim);
        expect((['wood', 'metal', 'nails'] as const).map(id => owned(sim, id))).toEqual(before);
      }
  });

  it('put whole pieces into an engine and take whole ones out', () => {
    for (const n of ODD)
      for (const id of [1, 2, 3, 4]) {
        const sim = household();
        const item = (['fuel', 'nails', 'wood', 'torch'] as const)[id - 1];
        const had = owned(sim, item);
        const st = sim.s.structures[id]!;
        const { fuel } = st;
        order(sim, { type: 'fuel', id, n });
        healthy(sim);
        const moved = had - owned(sim, item);
        expect(Number.isInteger(moved), `${st.kind} ${n}`).toBe(true);
        if (id < 3) expect(st.fuel).toBeCloseTo(fuel + moved, 5);
        if (Number.isNaN(n) || Math.abs(n) < 1) expect([moved, st.fuel]).toEqual([0, fuel]);
      }
  });

  it('build what was asked for on a whole tile or nothing', () => {
    for (const n of ODD) {
      const sites: Command[] = [
        { type: 'build', kind: 'barbed', x: 103 + n, y: 107, rot: 0 },
        { type: 'build', kind: 'barbed', x: 103, y: 107 + n, rot: 0 },
        { type: 'build', kind: 'campfire', x: 103, y: 107, rot: n },
      ];
      for (const cmd of sites) {
        const sim = household();
        const count = sim.s.structures.length;
        const { kind, x, y } = cmd as Extract<Command, { type: 'build' }>;
        order(sim, cmd);
        run(sim, 900);
        healthy(sim);
        const built = sim.s.structures.slice(count).filter(st => st !== null);
        for (const st of built) expect([st.kind, st.x, st.y]).toEqual([kind, x, y]);
      }
    }
  });
});
