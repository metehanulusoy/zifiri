import { expect, it } from 'vitest';
import { Keeper } from '../../src/app/keeper.ts';
import { createSaveStore } from '../../src/app/saves.ts';
import { clock } from '../../src/sim/clock.ts';
import { disk, fakeDisk } from '../fake-db.ts';
import { run, testSim } from '../helpers.ts';

it('says so when the game of a file finds no room, and keeps the old one', async () => {
  fakeDisk();
  const saves = await createSaveStore();
  const keeper = new Keeper(saves);
  const sim = testSim({}, [clock]);
  keeper.open(sim, 0);
  run(sim, 300, {}, [clock]);
  expect(await keeper.save(sim, () => '')).toBe(true);
  const file = await saves.exportFile(0);
  run(sim, 600, {}, [clock]);
  await keeper.save(sim, () => '');

  disk.full = true;
  expect(await saves.importFile(0, file!)).toBe('full');
  expect((await saves.read(0))?.state.tick).toBe(900);
});
