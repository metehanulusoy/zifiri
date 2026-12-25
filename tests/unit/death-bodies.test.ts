import { describe, expect, it } from 'vitest';
import type { ItemId } from '../../src/data/items.ts';
import { WAKE } from '../../src/data/player.ts';
import { countIn, makeStack } from '../../src/sim/bag.ts';
import { HitKind } from '../../src/sim/bus.ts';
import { clock } from '../../src/sim/clock.ts';
import { death } from '../../src/sim/death.ts';
import { By, hurtPlayer, hurtZombie } from '../../src/sim/hurt.ts';
import { mindSamples } from '../../src/sim/quest/tower.ts';
import type { Sim } from '../../src/sim/sim.ts';
import { countAlive, spawnZombie } from '../../src/sim/spawn.ts';
import { MAX_ZOMBIES } from '../../src/sim/state.ts';
import { order, run, testSim } from '../helpers.ts';

const ONLY = [clock, death];

/** Dies with these things in the bag and wakes at home. */
function dieWith(sim: Sim, ...ids: ItemId[]): void {
  const { player: p } = sim.s;
  p.slots.fill(null);
  ids.forEach((id, k) => (p.slots[k] = makeStack(id)));
  p.safe = 0;
  hurtPlayer(sim, 999, 1, 0, 0);
  run(sim, 150, {}, ONLY);
  order(sim, { type: 'wake' }, ONLY);
  expect(p.mode).toBe('free');
}

const carried = (sim: Sim, id: ItemId): number => sim.s.relics.reduce((n, r) => n + countIn(r.slots, id), 0);

describe('old bodies', () => {
  it('get up even when the town is full, in the place of somebody far away', () => {
    const sim = testSim({}, ONLY);
    const { s } = sim;
    const boss = spawnZombie(sim, s.player.x + 1200, s.player.y, 'shepherd');
    while (countAlive(sim) < MAX_ZOMBIES - 1) spawnZombie(sim, s.player.x + 400, s.player.y, 'walker');
    const farthest = spawnZombie(sim, s.player.x + 900, s.player.y, 'runner');
    expect(countAlive(sim)).toBe(MAX_ZOMBIES);
    dieWith(sim, 'carBattery', 'pistol');
    expect(s.relics).toHaveLength(1);
    expect(s.relics[0].zombie).toBe(farthest);
    expect(s.zombies.alive[farthest]).toBe(1);
    expect(s.zombies.alive[boss]).toBe(1);
    expect([carried(sim, 'carBattery'), carried(sim, 'pistol')]).toEqual([1, 1]);
  });

  it('hand on what there is only one of before the oldest is forgotten', () => {
    const sim = testSim({}, ONLY);
    const { s } = sim;
    s.story.flags.sample2 = 1;
    dieWith(sim, 'sample2', 'carBattery', 'pistol');
    for (let k = 0; k < WAKE.bodies * 2; k++) dieWith(sim, 'bandage');
    expect(s.relics).toHaveLength(WAKE.bodies);
    expect([carried(sim, 'sample2'), carried(sim, 'carBattery')]).toEqual([1, 1]);
    // The rest of that bag is gone, as the rules say.
    expect(carried(sim, 'pistol')).toBe(0);
    // It is not lost, so it does not lie in its place a second time.
    mindSamples(sim);
    expect(s.story.flags.sample2).toBe(1);

    const holder = s.relics.find(r => countIn(r.slots, 'carBattery') > 0)!;
    hurtZombie(sim, holder.zombie, 999, HitKind.Blow, 0, 0, By.Player);
    run(sim, 2, {}, ONLY);
    expect(s.drops.map(d => d.stack.id)).toEqual(expect.arrayContaining(['sample2', 'carBattery']));
  });
});
