import { describe, expect, it } from 'vitest';
import { LOOT, SEARCH } from '../../src/data/loot.ts';
import { countIn } from '../../src/sim/bag.ts';
import { clock } from '../../src/sim/clock.ts';
import { Btn } from '../../src/sim/input.ts';
import { interact } from '../../src/sim/interact.ts';
import { items } from '../../src/sim/items.ts';
import { containerOf, loot } from '../../src/sim/loot.ts';
import { sees } from '../../src/world/cast.ts';
import { EDGE_BLOCKS, MAP, TILE, type World } from '../../src/world/grid.ts';
import { strollable } from '../../src/world/reach.ts';
import { generateTown } from '../../src/world/town.ts';
import { run, testSim } from '../helpers.ts';

const SYSTEMS = [clock, interact, items, loot];

interface Granary {
  prop: number;
  /** Middle of a tile one can walk to from the bed, with the granary at arm's length; NaN without one. */
  x: number;
  y: number;
}

function granaries(w: World): Granary[] {
  const start = w.spots.find(q => q.kind === 'start')!;
  const feet = strollable(w, Math.floor(start.y / TILE) * MAP + Math.floor(start.x / TILE));
  const out: Granary[] = [];
  w.props.forEach((p, prop) => {
    if (p.kind !== 'serender') return;
    const place: Granary = { prop, x: NaN, y: NaN };
    for (let k = 0; k < 49; k++) {
      const tx = Math.floor(p.x / TILE) + (k % 7) - 3;
      const ty = Math.floor(p.y / TILE) + Math.floor(k / 7) - 3;
      const x = tx * TILE + 8;
      const y = ty * TILE + 8;
      const gap = Math.max(Math.abs(x - p.x), Math.abs(y - p.y)) - 20;
      if (feet[ty * MAP + tx] > 0 && gap < SEARCH.reach - 6 && sees(w, x, y, p.x, p.y, EDGE_BLOCKS))
        Object.assign(place, { x, y });
    }
    out.push(place);
  });
  return out;
}

describe('the granaries on stilts', () => {
  it('stand in the old gardens and at the tea, and one can walk up to each of them', () => {
    // In the last three the rows of tea are thickest at the granary.
    for (const seed of [1, 2, 3, 4, 5, 35, 43, 49]) {
      const w = generateTown(seed);
      const list = granaries(w);
      expect(list, `seed ${seed}`).toHaveLength(3);
      for (const { prop, x } of list) {
        expect(containerOf(w, prop)).toBe('granary');
        expect(x, `seed ${seed}, granary at ${w.props[prop].x},${w.props[prop].y}`).toBeGreaterThan(0);
      }
    }
  });

  it('are shut in the first edition of the town, where nobody even gets to some of them', () => {
    for (const seed of [1, 608, 668]) {
      const w = generateTown(seed, 1);
      const list = granaries(w);
      expect(list, `seed ${seed}`).toHaveLength(3);
      for (const { prop } of list) expect(containerOf(w, prop)).toBeNull();
    }
  });

  it('are searched like any other store and hold something to eat more often than not', () => {
    const w = generateTown(1);
    const { prop, x, y } = granaries(w)[0];
    let fed = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const sim = testSim({ seed }, SYSTEMS, w);
      const { player } = sim.s;
      Object.assign(player, { x, y, px: x, py: y });
      run(sim, 4, {}, SYSTEMS);
      expect(player.focus?.label).toBe('do.search.granary');
      run(sim, Math.ceil(LOOT.granary.time * 60) + 4, { buttons: Btn.Interact }, SYSTEMS);
      expect(player.box).toEqual({ kind: 'prop', id: prop });
      if (countIn(sim.s.boxes.get(prop)!.items, 'food') > 0) fed++;
    }
    expect(fed).toBeGreaterThan(20);
  });
});
