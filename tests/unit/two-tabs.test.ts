import { beforeEach, describe, expect, it } from 'vitest';
import type { SaveStore } from '../../src/app/contracts.ts';
import { Keeper } from '../../src/app/keeper.ts';
import { createSaveStore, SPARE } from '../../src/app/saves.ts';
import { clock } from '../../src/sim/clock.ts';
import type { Sim } from '../../src/sim/sim.ts';
import { disk, fakeDisk, settled } from '../fake-db.ts';
import { run, testSim } from '../helpers.ts';

let saves: SaveStore;

beforeEach(async () => {
  fakeDisk();
  saves = await createSaveStore();
});

/** One tab with the same game as every other, `seconds` old. */
function tab(slot: number, seconds: number): { keeper: Keeper; sim: Sim } {
  const sim = testSim({}, [clock]);
  run(sim, seconds * 60, {}, [clock]);
  const keeper = new Keeper(saves);
  keeper.open(sim, slot);
  return { keeper, sim };
}

const tickOf = async (slot: number): Promise<number | undefined> => (await saves.read(slot))?.state.tick;

describe('a game that is open in two tabs', () => {
  it('goes on in the one that opened it last', async () => {
    const old = tab(0, 5);
    expect(await old.keeper.save(old.sim, () => '')).toBe(true);
    const fresh = tab(0, 20);
    expect(old.keeper.lost).toBe(true);
    expect(fresh.keeper.lost).toBe(false);
    expect(await fresh.keeper.save(fresh.sim, () => '')).toBe(true);
    run(fresh.sim, 300, {}, [clock]);
    fresh.keeper.putAside(fresh.sim);
    await settled();

    // The tab that was left behind is brought to the front, saves at dawn and is closed.
    expect(await old.keeper.save(old.sim, () => '')).toBe(false);
    old.keeper.putAside(old.sim);
    await settled();
    expect(await tickOf(0)).toBe(1500);
  });

  it('has nothing to do with the games beside it', () => {
    const first = tab(0, 1);
    const second = tab(1, 1);
    expect([first.keeper.lost, second.keeper.lost]).toEqual([false, false]);
  });

  it('is let go when a file takes its place or when it is deleted', async () => {
    const here = tab(0, 5);
    await here.keeper.save(here.sim, () => '');
    const file = await saves.exportFile(0);
    expect(here.keeper.lost).toBe(false);
    expect(await saves.importFile(0, file!)).toBe('ok');
    expect(here.keeper.lost).toBe(true);

    const again = tab(0, 9);
    await saves.remove(0);
    expect(again.keeper.lost).toBe(true);
    await settled();
    again.keeper.putAside(again.sim);
    await settled();
    expect(await saves.read(0)).toBeNull();
  });

  it('keeps its last page once it is over, even when its slot is used again', async () => {
    const done = tab(0, 5);
    done.sim.s.oneLife = true;
    done.sim.s.over = 'dead';
    done.keeper.watch(done.sim, 0.1);
    await settled();
    tab(0, 1);
    expect(done.keeper.lost).toBe(false);
  });

  it('may look into two days side by side from the developer address', () => {
    const one = tab(SPARE, 1);
    tab(SPARE, 1);
    expect(one.keeper.lost).toBe(false);
  });

  it('is not given up only because the browser forgets everything or has no room', () => {
    const here = tab(0, 1);
    localStorage.removeItem('zifiri:holder:0');
    expect(here.keeper.lost).toBe(false);
    disk.full = true;
    const full = tab(0, 1);
    expect(full.keeper.lost).toBe(false);
  });
});
