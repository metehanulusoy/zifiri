import { beforeAll, describe, expect, it } from 'vitest';
import { TICKS } from '../../src/data/game.ts';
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
});
