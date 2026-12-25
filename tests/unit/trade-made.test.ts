import { describe, expect, it } from 'vitest';
import type { ItemId } from '../../src/data/items.ts';
import { RECIPES } from '../../src/data/recipes.ts';
import { makeStack } from '../../src/sim/bag.ts';
import { priceOf, worth } from '../../src/sim/happenings/trader.ts';

const one = (id: ItemId, n: number): number => worth(makeStack(id, n));

describe('what the pedlar gives for things made at home', () => {
  it.each(RECIPES.map(r => [r.makes, r] as const))('is no more than for what goes into them: %s', (_, r) => {
    let parts = r.from ? one(r.from, 1) : 0;
    for (const [id, n] of Object.entries(r.cost)) parts += one(id as ItemId, n);
    expect(one(r.makes, r.n)).toBeLessThanOrEqual(parts);
    // He knows well what it is worth to somebody who needs it.
    expect(priceOf(makeStack(r.makes, r.n))).toBeGreaterThan(one(r.makes, r.n));
  });
});
