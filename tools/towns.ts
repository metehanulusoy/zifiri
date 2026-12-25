/**
 * Writes down which town everybody gets on the first hundred days of 2027, as a short digest for each day.
 *   node tools/towns.ts [--check]
 * With --check it only compares and ends with an error when a town has changed. The browser tests build the same
 * towns in every engine. Write a new list after a change of the map that is meant to be there; if it changes
 * without one, players no longer share the town of the day.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dailySeed } from '../src/ui/screens/start.ts';
import { LIST, towns } from '../tests/towns.ts';

const DAYS = 100;
const known: Record<string, string> = existsSync(LIST)
  ? (JSON.parse(readFileSync(LIST, 'utf8')) as Record<string, string>)
  : {};
const seeds = Array.from({ length: DAYS }, (_, i) => dailySeed(new Date(2027, 0, 1 + i)));
const now = towns(seeds);
const other = seeds.filter(s => known[s] !== now[s]);
if (!process.argv.includes('--check')) {
  writeFileSync(LIST, JSON.stringify(now, null, 1) + '\n');
  console.log(`${LIST}: ${DAYS} towns, ${other.length} of them new`);
} else if (other.length > 0) {
  console.error(`${other.length} of ${DAYS} towns are not the ones in ${LIST}, the first is ${other[0]}.`);
  console.error('If the change of the map is meant to be there, "node tools/towns.ts" writes a new list.');
  process.exitCode = 1;
}
