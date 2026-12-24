import { describe, expect, it } from 'vitest';
import { TICKS } from '../../src/data/game.ts';
import { HEART } from '../../src/data/who.ts';
import { showPerson } from '../../src/sim/people.ts';
import { Bite, bringHome } from '../../src/sim/people/roster.ts';
import { hurtPerson } from '../../src/sim/hurt.ts';
import { gunOf } from '../../src/sim/people/guard.ts';
import type { Sim } from '../../src/sim/sim.ts';
import type { Person } from '../../src/sim/state.ts';
import { place } from '../helpers.ts';
import {
  at,
  candle,
  chest,
  meadow,
  nextDawn,
  nightfall,
  resident,
  shut,
  spoken,
  start,
  tick,
  until,
  use,
} from './people-kit.ts';

/** Three people and the player together in the test house. */
function household(): { sim: Sim; all: Person[] } {
  const sim = start();
  shut(sim);
  chest(sim, { food: 40, water: 40 });
  candle(sim);
  sim.s.player.x = at(104);
  sim.s.player.y = at(103);
  return { sim, all: [0, 6, 7].map(who => resident(sim, who, 'rest')) };
}

describe('unasked remarks', () => {
  it('are rare, and nobody repeats what somebody else has said that day', () => {
    const { sim } = household();
    nextDawn(sim);
    const before = spoken(sim.s).length;
    until(sim, 26000);
    const today = spoken(sim.s).slice(before);
    expect(today.length).toBeGreaterThan(0);
    expect(today.length).toBeLessThanOrEqual(HEART.remarks);
    expect(new Set(today).size).toBe(today.length);
  });
});

describe('talking to people', () => {
  it('brings a new line every time, news first', () => {
    const { sim, all } = household();
    nextDawn(sim);
    const p = all[0];
    p.job = 'guard';
    const from = spoken(sim.s).length;
    for (let k = 0; k < 6; k++) {
      sim.s.player.x = p.x + 12;
      sim.s.player.y = p.y;
      use(sim, 20);
      tick(sim, 20);
    }
    const lines = spoken(sim.s).slice(from);
    expect(lines.length).toBeGreaterThanOrEqual(5);
    expect(new Set(lines).size).toBe(lines.length);
    expect(lines.some(l => l.startsWith('people.say.'))).toBe(true);
    expect(lines.some(l => l.startsWith('people.line.cook.'))).toBe(true);
  });
});

describe('the picture of a person', () => {
  it('lies on the mattress at night and is up again in the morning', () => {
    const { sim, all } = household();
    // The first bed is the player's.
    sim.s.base.bed = place(sim, 'bed', 106, 104).id;
    place(sim, 'bed', 101, 104);
    nightfall(sim);
    tick(sim, 60 * TICKS);
    const v = showPerson(sim, all[0]);
    expect(v.doing).toBe('lie');
    expect([v.x, v.y]).toEqual([at(101), at(104)]);
    expect(v.lift).toBeGreaterThan(0);
    nextDawn(sim);
    tick(sim, 60);
    expect(showPerson(sim, all[0]).lift).toBe(0);
  });

  it('holds the gun only on guard', () => {
    const { sim } = household();
    const p = resident(sim, 4, 'guard');
    tick(sim, 30);
    expect(showPerson(sim, p).gun).toBe(-1);
    nightfall(sim);
    expect(showPerson(sim, p).gun).toBe(gunOf(p));
  });

  it('shows the dead until they are carried out at dawn', () => {
    const { sim, all } = household();
    hurtPerson(sim, all[1], 999);
    tick(sim, 1);
    expect(showPerson(sim, all[1])).toMatchObject({ hidden: false, doing: 'lie' });
    nextDawn(sim);
    tick(sim, 1);
    expect(showPerson(sim, all[1]).hidden).toBe(true);
  });
});

describe('a base that moves', () => {
  it('is followed by everybody who lived in the old one', () => {
    const { sim, all } = household();
    tick(sim, 60);
    sim.s.base.x = sim.s.player.x = at(60);
    sim.s.base.y = sim.s.player.y = at(150);
    // Too short to walk there: nobody saw them, so they are almost there at once.
    tick(sim, 6 * TICKS);
    for (const p of all) {
      expect(Math.abs(p.x - sim.s.base.x) + Math.abs(p.y - sim.s.base.y)).toBeLessThan(330);
      expect(p.state).toBe('base');
    }
  });
});

describe('somebody brought home at once', () => {
  it('is the one who was still waiting in town, not a second one', () => {
    const sim = start(meadow({ marksman: [60, 60] }));
    const p = bringHome(sim, 4, at(103), at(102), 'guard');
    expect(sim.s.people.filter(q => q.who === 4)).toEqual([p]);
    expect(p).toMatchObject({ state: 'base', job: 'guard' });
  });
});

describe('the radio operator', () => {
  const wave = (state: 0 | 1 | 2, ...ways: number[]) => ({ at: 9999, budget: 1, ways, state });
  const PI = Math.PI;

  function listening(): { sim: Sim; heard: () => string[]; go: () => void } {
    const world = meadow();
    world.areas.push({ id: 4, key: 'school', x: 20, y: 95, w: 20, l: 20 });
    world.areas.push({ id: 5, key: 'market', x: 210, y: 95, w: 30, l: 20 });
    const sim = start(world);
    chest(sim, { food: 40, water: 40 });
    shut(sim);
    nightfall(sim);
    const go = (): void => tick(sim, 2 * TICKS);
    const heard = (): string[] =>
      sim.s.news
        .filter(n => n.key.startsWith('people.wave.'))
        .map(n => [n.key.slice(12), n.args.place, n.args.other].filter(Boolean).join(' '));
    return { sim, heard, go };
  }

  it('tells where the next wave comes from as soon as the one before it is there', () => {
    const { sim, heard, go } = listening();
    const { night } = sim.s;
    night.waves = [wave(1, 0), wave(0, PI - 0.2), wave(0, PI, 0.1)];
    // Nobody at home knows how to listen.
    resident(sim, 6, 'rest');
    go();
    expect(heard()).toEqual([]);
    expect(sim.s.story.flags.radioHint).toBe(0);
    const p = resident(sim, 5, 'rest');
    go();
    // The first is on its way, and everybody hears that one.
    expect(heard()).toEqual([]);
    expect(sim.s.story.flags.radioHint).toBe(1);
    night.waves[0].state = 2;
    go();
    go();
    expect(heard()).toEqual(['one @region.school']);
    night.waves[1].state = 1;
    go();
    expect(heard()).toHaveLength(1);
    night.waves[1].state = 2;
    go();
    expect(heard()[1]).toBe('two @region.school @region.market');
    expect(sim.s.news.at(-1)?.args.name).toBe(`@who.${p.who}.name`);
  });

  it('has other words for the first ones, long before they come', () => {
    for (const [ways, told] of [
      [[PI], 'firstOne @region.school'],
      [[PI, 0], 'firstTwo @region.school @region.market'],
    ] as const) {
      const { sim, heard, go } = listening();
      sim.s.night.waves = [wave(0, ...ways), wave(0, 0)];
      resident(sim, 5, 'rest');
      go();
      go();
      expect(heard()).toEqual([told]);
      sim.s.night.waves[0].state = 2;
      go();
      expect(heard()[1]).toBe('one @region.market');
    }
  });

  it('says only once a night that they come from everywhere, and is silent in the back room', () => {
    const { sim, heard, go } = listening();
    sim.world.areas.push({ id: 6, key: 'checkpoint', x: 95, y: 10, w: 20, l: 20 });
    const { night } = sim.s;
    const p = resident(sim, 5, 'rest');
    night.waves = [wave(0, 0, PI, -PI / 2), wave(0, 0, PI, -PI / 2), wave(0, 0)];
    // Planned early, told early.
    go();
    expect(heard()).toEqual(['all']);
    night.waves[0].state = 2;
    go();
    expect(heard()).toEqual(['all']);
    p.bite = Bite.Shut;
    night.waves[1].state = 2;
    go();
    expect(heard()).toEqual(['all']);
    expect(sim.s.story.flags.radioHint).toBe(0);
  });
});
