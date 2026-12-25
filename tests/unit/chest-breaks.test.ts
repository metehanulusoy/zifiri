import { describe, expect, it } from 'vitest';
import { BAG, ITEMS, type ItemId } from '../../src/data/items.ts';
import { BASE_LEVELS } from '../../src/data/structures.ts';
import { makeStack } from '../../src/sim/bag.ts';
import { isOpenTo } from '../../src/sim/economy/places.ts';
import { hurtStructure } from '../../src/sim/hurt.ts';
import { interact } from '../../src/sim/interact.ts';
import { TILE } from '../../src/world/grid.ts';
import { place, testSim } from '../helpers.ts';

describe('a full chest the horde breaks', () => {
  it('leaves everything on this side of the walls, wherever it stood', () => {
    const all = Object.keys(ITEMS) as ItemId[];
    const ids = Array.from({ length: BAG.chest + 2 * BASE_LEVELS.chestSlots }, (_, k) => all[k % all.length]);
    // The four corners of the test house, each with a wall on two sides.
    for (const [x, y] of [
      [100, 100],
      [107, 100],
      [100, 105],
      [107, 105],
    ]) {
      const sim = testSim({}, [interact]);
      const { player: p, drops } = sim.s;
      const st = place(sim, 'chest', x, y, 0, { store: ids.map(id => makeStack(id)) });
      hurtStructure(sim, st, 9999);
      expect(drops.map(d => d.stack.id)).toEqual(ids);
      p.x = 103.5 * TILE;
      p.y = 103 * TILE;
      const hidden = drops.filter(d => !isOpenTo(sim, d.x, d.y));
      expect(hidden, `chest on ${x},${y}`).toEqual([]);
    }
  });
});
