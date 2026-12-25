import { beforeEach, describe, expect, it } from 'vitest';
import type { SaveStore } from '../../src/app/contracts.ts';
import { REGION_KEYS } from '../../src/data/regions.ts';
import { Keeper } from '../../src/app/keeper.ts';
import { createSaveStore } from '../../src/app/saves.ts';
import { COPIES, use } from '../../src/app/store.ts';
import { sealState } from '../../src/sim/create.ts';
import { clock } from '../../src/sim/clock.ts';
import { death } from '../../src/sim/death.ts';
import { tileOf } from '../../src/sim/happenings/place.ts';
import { hurtPlayer } from '../../src/sim/hurt.ts';
import type { Sim } from '../../src/sim/sim.ts';
import { NIGHT_START } from '../../src/sim/time.ts';
import { refusal } from '../../src/ui/screens/pause.ts';
import { chooseSlot } from '../../src/ui/screens/start.ts';
import { TILE } from '../../src/world/grid.ts';
import { disk, fakeDisk, settled } from '../fake-db.ts';
import { HOUSE, run, testSim } from '../helpers.ts';

const ONLY = [clock, death];
let saves: SaveStore;
let keeper: Keeper;

beforeEach(async () => {
  fakeDisk();
  saves = await createSaveStore();
  keeper = new Keeper(saves);
});

function begin(options: Parameters<typeof testSim>[0] = {}): Sim {
  const sim = testSim(options, ONLY);
  keeper.open(sim, 0);
  return sim;
}

const save = (sim: Sim): Promise<boolean> => keeper.save(sim, () => '');
const play = (sim: Sim, seconds: number): void => run(sim, Math.round(seconds * 60), {}, ONLY);

describe('the keeper of games', () => {
  it('goes on at the later of the last save and the moment the player left', async () => {
    const sim = begin();
    play(sim, 5);
    expect(await save(sim)).toBe(true);
    play(sim, 5);
    keeper.putAside(sim);
    await settled();
    expect((await saves.read(0))?.state.tick).toBe(600);
    play(sim, 5);
    await save(sim);
    expect((await saves.read(0))?.state.tick).toBe(900);
    expect(await saves.read(1)).toBeNull();
  });

  it('puts the running game aside by itself', async () => {
    const sim = begin();
    play(sim, 1);
    for (let k = 0; k < 90; k++) keeper.watch(sim, 0.1);
    await settled();
    expect(await saves.read(0)).toBeNull();
    for (let k = 0; k < 20; k++) keeper.watch(sim, 0.1);
    await settled();
    expect((await saves.read(0))?.state.tick).toBe(60);
  });

  it('forgets everything about a deleted game', async () => {
    const sim = begin();
    play(sim, 5);
    await save(sim);
    const file = await saves.exportFile(0);
    play(sim, 15);
    await save(sim);
    keeper.putAside(sim);
    await settled();
    await saves.remove(0);
    await settled();
    expect(await saves.read(0)).toBeNull();

    expect(await saves.importFile(0, file!)).toBe('ok');
    expect((await saves.read(0))?.state.tick, 'the game of the file and not the deleted one').toBe(300);
  });

  it('opens the game of a file even where a later moment of it was left', async () => {
    const sim = begin();
    play(sim, 5);
    await save(sim);
    const file = await saves.exportFile(0);
    play(sim, 15);
    keeper.putAside(sim);
    await settled();
    expect(await saves.importFile(0, file!)).toBe('ok');
    await settled();
    expect((await saves.read(0))?.state.tick).toBe(300);
  });

  it('closes a game with a single life at the last blow', async () => {
    for (const options of [{ oneLife: true }, { mode: 'daily' as const }]) {
      const sim = begin(options);
      play(sim, 5);
      await save(sim);
      keeper.putAside(sim);
      hurtPlayer(sim, 999, 1, 0, 0);
      // Half a second later somebody flees to the menu. The black screen has not come yet.
      play(sim, 0.5);
      keeper.watch(sim, 1 / 60);
      expect(sim.s.over).toBe('');
      keeper.putAside(sim);
      await settled();
      expect(await saves.read(0)).toBeNull();
    }
  });

  it('keeps an ordinary game when the player falls', async () => {
    const sim = begin();
    play(sim, 5);
    keeper.putAside(sim);
    hurtPlayer(sim, 999, 1, 0, 0);
    play(sim, 0.5);
    keeper.watch(sim, 1 / 60);
    await save(sim);
    await settled();
    expect((await saves.read(0))?.state.player.mode).toBe('free');
  });

  it('says when a save fails, and the old one stays', async () => {
    const sim = begin();
    play(sim, 5);
    expect(await save(sim)).toBe(true);
    play(sim, 5);
    disk.full = true;
    expect(await save(sim)).toBe(false);
    keeper.putAside(sim);
    await settled();
    disk.full = false;
    expect((await saves.read(0))?.state.tick).toBe(300);
  });

  it('falls back on the save before when the last one is broken, also after a change of the difficulty', async () => {
    const sim = begin();
    play(sim, 5);
    await save(sim);
    sim.s.difficulty = 'easy';
    play(sim, 5);
    await save(sim);
    // The second save lies in the second place of the slot.
    await use(COPIES, 'readwrite', false, store => {
      const ask = store.get(1);
      ask.onsuccess = () => store.put({ ...ask.result, bytes: new Uint8Array(9) }, 1);
    });
    const found = await saves.read(0);
    expect([found?.repaired, found?.state.tick]).toEqual([true, 300]);
  });

  it('names day and place of the moment the player left, not of the last save', async () => {
    const sim = begin();
    play(sim, 5);
    await save(sim);
    expect((await saves.list())[0], 'out in the meadow').toMatchObject({ day: 1, place: '' });
    sim.s.day = 4;
    sim.s.player.x = (HOUSE.x + 3) * TILE;
    sim.s.player.y = (HOUSE.y + 3) * TILE;
    sim.world.region[tileOf(sim.s.player.x, sim.s.player.y)] = 3;
    keeper.putAside(sim);
    await settled();
    expect((await saves.list())[0]).toMatchObject({ day: 4, place: REGION_KEYS[2] });
  });

  it('knows which of two games was played last, whatever was saved last', async () => {
    const old = begin();
    play(old, 5);
    await save(old);
    const other = testSim({ seed: 77 }, ONLY);
    keeper.open(other, 1);
    await save(other);
    await new Promise(r => setTimeout(r, 5));
    // The first game is opened again and left without a save.
    keeper.open(old, 0);
    play(old, 5);
    keeper.putAside(old);
    await settled();
    expect(chooseSlot(await saves.list()).save?.slot).toBe(0);
  });

  it('gives away the latest moment in a file', async () => {
    const sim = begin();
    play(sim, 5);
    await save(sim);
    play(sim, 5);
    keeper.putAside(sim);
    await settled();
    const file = await saves.exportFile(0);
    expect(await saves.importFile(2, file!)).toBe('ok');
    expect((await saves.read(2))?.state.tick).toBe(600);
  });

  it('has nothing to complain about when the game is over', async () => {
    const sim = begin();
    sim.s.over = 'won';
    expect(await save(sim)).toBe(true);
    expect((await saves.list())[0]).toBeNull();
  });

  it('saves nothing by hand in the last night, which starts again after a death', () => {
    const sim = begin({ day: 10 });
    const why = (): string => refusal({ saves, sim });
    sim.s.t = NIGHT_START - 1;
    expect(why()).toBe('');
    sim.s.t = NIGHT_START;
    expect(why()).toBe('ui.pause.saveLast');
    sim.s.mode = 'endless';
    expect(why()).toBe('');
    sim.s.player.x -= 900;
    expect(why()).toBe('ui.pause.saveHome');
  });

  it('leaves the save of the last night for another try', async () => {
    const sim = begin();
    await save(sim);
    const kept = sealState(sim).tick;
    keeper.putAside(sim);
    sim.s.over = 'dead';
    keeper.watch(sim, 1 / 60);
    await settled();
    expect((await saves.read(0))?.state.tick).toBe(kept);
  });
});
