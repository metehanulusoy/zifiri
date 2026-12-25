import { readdirSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { GAME } from '../../src/data/game.ts';

interface Package {
  version: string;
  packages?: Record<string, { version: string }>;
}
const read = (file: string): Package => JSON.parse(readFileSync(file, 'utf8')) as Package;

it('has one version, in the game and in its package', () => {
  const lock = read('package-lock.json');
  expect([read('package.json').version, lock.version, lock.packages?.[''].version]).toEqual(
    Array(3).fill(GAME.version),
  );
});

it('is tested and published with the version of node that .nvmrc names', () => {
  const dir = '.github/workflows';
  const steps = readdirSync(dir).flatMap(f => readFileSync(`${dir}/${f}`, 'utf8').split(/^ +- /m));
  const setups = steps.filter(s => s.includes('actions/setup-node'));
  expect(setups.length).toBeGreaterThan(1);
  for (const s of setups) expect(s).toContain('node-version-file: .nvmrc');
});
