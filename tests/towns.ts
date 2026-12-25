import { generateTown } from '../src/world/town.ts';
import { digest } from './unit/town-kit.ts';

/** The towns that everybody has to get, written by tools/towns.ts: the seed and eight letters for each. */
export const LIST = 'tests/towns.json';

/** Runs in Node and, packed as one script, in a browser. */
export function towns(seeds: readonly number[]): Record<string, string> {
  return Object.fromEntries(seeds.map(s => [s, digest(generateTown(s)).toString(16).padStart(8, '0')]));
}
