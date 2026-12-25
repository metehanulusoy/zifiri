import { beforeEach, expect, it } from 'vitest';
import type { Sim } from '../../src/sim/sim.ts';
import { Records } from '../../src/ui/records.ts';
import { disk, fakeDisk } from '../fake-db.ts';
import { testSim } from '../helpers.ts';

beforeEach(fakeDisk);

let seed = 1;
function game(...achievements: string[]): Sim {
  const sim = testSim({ mode: 'endless', seed: seed++ });
  sim.s.achievements = achievements;
  return sim;
}

it('adds up what games in two tabs have achieved', () => {
  const [one, two] = [new Records(), new Records()];
  // Both have looked before anything was there.
  expect([...one.done, ...two.done]).toEqual([]);
  one.frame(game('firstNight'));
  const long = game('tenth');
  long.s.day = 12;
  two.frame(long);
  one.frame(game('firstNight', 'redNight'));
  for (const records of [one, two, new Records()]) {
    expect([...records.done].sort()).toEqual(['firstNight', 'redNight', 'tenth']);
    expect(records.nights).toBe(11);
  }
});

it('knows its own achievements for as long as the page lives when nothing can be kept', () => {
  const records = new Records();
  disk.full = true;
  records.frame(game('firstNight'));
  records.frame(game('redNight'));
  expect([...records.done].sort()).toEqual(['firstNight', 'redNight']);
});
