import { describe, expect, it } from 'vitest';
import { generateTown } from '../../src/world/town.ts';
import { digest } from './town-kit.ts';

/**
 * Whoever goes on with a game of the first edition must find every wall, every room and every number of a piece
 * of furniture where it was. These fingerprints were taken from that edition and must never change.
 */
const FIRST: readonly (readonly [seed: number, print: number])[] = [
  [1, 420774337],
  [7, 3545130199],
  [42, 3409239127],
  // The tea has closed up around the granary here.
  [608, 709966477],
  [2024, 419507446],
  [20261224, 395038504],
];

describe('editions of the town', () => {
  it('builds the first one exactly as it was published', () => {
    expect(FIRST.map(([seed]) => [seed, digest(generateTown(seed, 1))])).toEqual(FIRST);
  });
});
