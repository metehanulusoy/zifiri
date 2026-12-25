import { beforeAll, describe, expect, it } from 'vitest';
import { TICKS } from '../../src/data/game.ts';
import { MATERIALS } from '../../src/data/items.ts';
import { HOME, INCOME } from '../../src/data/loot.ts';
import { BUILD, STRUCTURES, type StructureKind } from '../../src/data/structures.ts';
import { createState, openSim } from '../../src/sim/create.ts';
import { step, SYSTEMS } from '../../src/sim/index.ts';
import { equip, loadoutFor } from '../../src/sim/kit.ts';
import { collectLamps } from '../../src/sim/light.ts';
import { powerReport } from '../../src/sim/power.ts';
import type { Sim } from '../../src/sim/sim.ts';
import { NIGHT_START } from '../../src/sim/time.ts';
import type { World } from '../../src/world/grid.ts';
import { generateTown } from '../../src/world/town.ts';

let town: World;
beforeAll(() => {
  town = generateTown(1234);
});

function evening(day: number): Sim {
  const s = createState({ seed: 1234, mode: 'story', difficulty: 'normal', day });
  const sim = openSim(s, { ...town, props: structuredClone(town.props) }, SYSTEMS, true);
  equip(sim, day);
  s.t = NIGHT_START - 5 * TICKS;
  return sim;
}

describe('the base that a chosen night starts with', () => {
  it.each([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])('burns every lamp and feeds every turret on night %i', day => {
    const sim = evening(day);
    const { s } = sim;
    const l = loadoutFor(day);
    const all = (kind: string) => s.structures.filter(st => st?.kind === kind);
    expect([all('projector').length, all('turret').length]).toEqual([l.projectors, l.turrets]);
    const { supply, load } = powerReport(s);
    expect(supply).toBeGreaterThanOrEqual(load);
    for (let i = 0; i < 2 * TICKS; i++) {
      step(sim, SYSTEMS);
      sim.bus.clear();
    }
    for (const st of [...all('projector'), ...all('turret'), ...all('generator')]) expect(st!.powered).toBe(true);
    const { list, n } = collectLamps(sim);
    expect(list.slice(0, n).filter(q => q.kind === 'projector').length).toBe(l.projectors);
  });

  it('costs no more than the days before have brought', () => {
    const kinds = Object.keys(STRUCTURES) as StructureKind[];
    const count = (sim: Sim): number[] => kinds.map(k => sim.s.structures.filter(st => st?.kind === k).length);
    // The front door is a gate, so that whoever tries a night can get out. It is worth one more wall.
    const front = (has: number[], wall: StructureKind): void => {
      has[kinds.indexOf(wall)] += has[kinds.indexOf('gate')];
      has[kinds.indexOf('gate')] = 0;
    };
    const fresh = openSim(createState({ seed: 1234, mode: 'story', difficulty: 'normal' }), town, SYSTEMS, true);
    let had = count(fresh);
    let bench = 0;
    const chest = new Map(HOME.startChest);
    const paid = Object.fromEntries(MATERIALS.map(m => [m, -(chest.get(m) ?? 0)]));
    const pay = (kind: StructureKind, times: number): void => {
      for (const m of MATERIALS) paid[m] += (STRUCTURES[kind].cost[m] ?? 0) * times;
    };
    for (let day = 1; day <= 10; day++) {
      const has = count(evening(day));
      front(has, loadoutFor(day).wallKind);
      kinds.forEach((kind, i) => {
        const more = has[i] - had[i];
        // What was taken down for something better gives a part of its material back.
        pay(kind, more > 0 ? more : more * BUILD.refund);
        for (; more > 0 && bench < STRUCTURES[kind].bench; bench++) pay('workbench', 1);
      });
      had = has;
      for (const m of MATERIALS)
        expect(paid[m], `${m} until night ${day}`).toBeLessThanOrEqual(INCOME.perDay[m] * day);
    }
  });
});
