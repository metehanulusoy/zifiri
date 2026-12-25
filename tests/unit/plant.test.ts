import { describe, expect, it } from 'vitest';
import { HELPERS } from '../../src/data/quests.ts';
import { Ev } from '../../src/sim/bus.ts';
import { clock } from '../../src/sim/clock.ts';
import { interact } from '../../src/sim/interact.ts';
import { loot } from '../../src/sim/loot.ts';
import { createPerson } from '../../src/sim/people/roster.ts';
import { quest } from '../../src/sim/quest.ts';
import { townSwitch } from '../../src/sim/quest/plant.ts';
import type { Sim, System } from '../../src/sim/sim.ts';
import { inTown, news, play, put, reach, use } from './story-kit.ts';

const PLANT: readonly System[] = [clock, interact, loot, quest];

/** In front of the switch of the hydro plant, with the deed at hand. */
function atSwitch(seed: number, options: Parameters<typeof inTown>[1] = {}): Sim {
  const sim = inTown(PLANT, { seed, ...options });
  reach(sim, 'plant', sim.world.props[townSwitch(sim.world)], PLANT, 18);
  return sim;
}

describe('the switch of the hydro plant', () => {
  it('stands beside the turbine in every town and says why one hand is not enough', () => {
    for (const seed of [2, 4, 9]) {
      const sim = atSwitch(seed);
      expect(sim.s.player.focus?.label).toBe('event.do.plant');
      const seen = use(sim, 0.1, PLANT);
      expect(seen.filter(e => e.type === Ev.LightSwitch).map(e => [e.a, e.b])).toEqual([[0, 1]]);
      expect(news(sim).at(-1)).toBe('event.plant.alone');
    }
  });

  it('is not worked through the wall of the next room', () => {
    // In this town the switch leans against the wall of the office.
    const sim = inTown(PLANT, { seed: 1234 });
    const at = sim.world.props[townSwitch(sim.world)];
    put(sim, at.x + 17, at.y + 8);
    play(sim, 6, PLANT);
    expect(sim.s.player.focus?.kind).not.toBe('plant');
    put(sim, at.x, at.y - 20);
    play(sim, 6, PLANT);
    expect(sim.s.player.focus?.kind).toBe('plant');
  });

  it('leaves the console to the searching hands until the next day', () => {
    const sim = atSwitch(4);
    use(sim, 0.1, PLANT);
    play(sim, 6, PLANT);
    expect(sim.s.player.focus?.kind).toBe('search');
    sim.s.day++;
    play(sim, 6, PLANT);
    expect(sim.s.player.focus?.kind).toBe('plant');
  });

  it('knows when there is somebody for every street', () => {
    for (const [mode, says] of [
      ['story', 'event.plant.ready'],
      ['endless', 'event.plant.alone'],
    ] as const) {
      const sim = atSwitch(4, { mode });
      const { s } = sim;
      s.base.level = HELPERS.base;
      for (let who = 0; who < HELPERS.people; who++) createPerson(sim, who, s.base.x, s.base.y)!.state = 'base';
      use(sim, 0.1, PLANT);
      expect(news(sim).at(-1)).toBe(says);
    }
  });
});
