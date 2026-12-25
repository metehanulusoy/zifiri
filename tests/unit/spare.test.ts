import { beforeEach, describe, expect, it } from 'vitest';
import type { SaveStore } from '../../src/app/contracts.ts';
import { Keeper } from '../../src/app/keeper.ts';
import { createSaveStore, SPARE } from '../../src/app/saves.ts';
import { clearSuspend } from '../../src/app/suspend.ts';
import { clock } from '../../src/sim/clock.ts';
import type { Sim } from '../../src/sim/sim.ts';
import { resume } from '../../src/ui/screens/start.ts';
import type { Ui } from '../../src/ui/types.ts';
import { fakeDisk, settled } from '../fake-db.ts';
import { run, testSim } from '../helpers.ts';

let saves: SaveStore;
let keeper: Keeper;

beforeEach(async () => {
  fakeDisk();
  saves = await createSaveStore();
  keeper = new Keeper(saves);
});

async function play(sim: Sim, slot: number, times: number): Promise<void> {
  keeper.open(sim, slot);
  for (let k = 0; k < times; k++) {
    run(sim, 60, {}, [clock]);
    expect(await keeper.save(sim, () => '')).toBe(true);
  }
  run(sim, 60, {}, [clock]);
  keeper.putAside(sim);
  await settled();
}

describe('the game of the developer address', () => {
  it('leaves the three of the player as they are', async () => {
    await play(testSim({ seed: 777 }, [clock]), 0, 1);
    const before = await saves.list();
    expect(before.map(s => s?.seed)).toEqual([777, undefined, undefined]);

    clearSuspend(SPARE);
    await play(testSim({ seed: 1234, day: 5 }, [clock]), SPARE, 4);
    expect(await saves.list()).toEqual(before);
    expect((await saves.read(0))?.state).toMatchObject({ seed: 777, tick: 120 });
    expect((await saves.read(SPARE))?.state).toMatchObject({ seed: 1234, day: 5 });
  });

  it('starts a lost night again in its own place', async () => {
    const asked: number[] = [];
    const app = { slot: SPARE, resume: (slot: number) => Promise.resolve(asked.push(slot) > 0) };
    expect(await resume({ app } as unknown as Ui)).toBe(true);
    expect(asked).toEqual([SPARE]);
  });
});
