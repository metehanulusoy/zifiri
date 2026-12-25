import { afterEach, describe, expect, it, vi } from 'vitest';
import { NIGHT_CANS, QUEST_IDS, type QuestId } from '../../src/data/quests.ts';
import { t } from '../../src/i18n/index.ts';
import { makeStack } from '../../src/sim/bag.ts';
import { clock } from '../../src/sim/clock.ts';
import { edgeCentre, setEdgeKind } from '../../src/sim/gridmap.ts';
import { removeStructure } from '../../src/sim/hurt.ts';
import { people } from '../../src/sim/people.ts';
import { power } from '../../src/sim/power.ts';
import { quest } from '../../src/sim/quest.ts';
import { rim } from '../../src/sim/quest/evening.ts';
import { currentQuest, eveningOf, otherGoals, questView } from '../../src/sim/quest/view.ts';
import type { Sim } from '../../src/sim/sim.ts';
import { dayLength, NIGHT_START } from '../../src/sim/time.ts';
import { vehicle } from '../../src/sim/vehicle.ts';
import { waves } from '../../src/sim/waves.ts';
import { Edge } from '../../src/world/grid.ts';
import { HOUSE, place, run, testSim } from '../helpers.ts';
import { Booth } from './page-kit.ts';
import { inTown, play, tell } from './story-kit.ts';

const SYSTEMS = [clock, power, waves, quest];
const NIGHT = QUEST_IDS.indexOf('night');

afterEach(() => vi.unstubAllGlobals());

/** Five in the afternoon of the first day: everything that was asked for is done, and the night is still far away. */
function afternoon(): Sim {
  const sim = testSim({}, SYSTEMS);
  sim.s.story.quest = NIGHT;
  sim.s.story.seen.push('tip.bench', 'tip.engine');
  sim.s.t = 350 * 60;
  return sim;
}

const open = (sim: Sim): string[] =>
  eveningOf(sim)!
    .filter(c => c.have < c.need)
    .map(c => c.id);

/** The way in through the south wall of the house. */
const DOOR = (HOUSE.y + HOUSE.l) * 256 + HOUSE.x + 3;

describe('the first evening', () => {
  it('names one thing after the other and ticks each of them off', () => {
    const sim = afternoon();
    const { s, world } = sim;
    const edges = rim(world.buildings[0]);
    expect(edges).toContain(DOOR);
    for (const key of edges) if (key !== DOOR) setEdgeKind(sim, key, Edge.Wall);
    setEdgeKind(sim, DOOR, Edge.DoorOpen);
    const [x, y] = edgeCentre(DOOR);
    expect(questView(sim)).toMatchObject({ key: 'quest.night.day', tip: 'tip.wood', have: 0, need: 3, x, y });
    expect(questView(sim).action).toBe('build');
    s.player.slots[2] = makeStack('bandage');
    expect(questView(sim)).toMatchObject({ tip: 'tip.wood', have: 1 });
    s.player.slots[2] = null;
    place(sim, 'barricade', HOUSE.x + 3, HOUSE.y + HOUSE.l);
    expect(questView(sim)).toMatchObject({ tip: 'tip.bandage', action: 'bag', have: 2 });
    removeStructure(sim, sim.s.structures.at(-1)!, false);
    s.player.slots[2] = makeStack('bandage');
    place(sim, 'gate', HOUSE.x + 3, HOUSE.y + HOUSE.l);
    setEdgeKind(sim, edges[0], Edge.WindowBroken);
    expect(questView(sim)).toMatchObject({ tip: 'tip.shut', action: '', have: 2 });
    setEdgeKind(sim, edges[0], Edge.Wall);
    // Nothing is left, and that is said as well: by day there is more to do, in the dusk there is time for some rest.
    expect(questView(sim)).toMatchObject({
      tip: 'tip.spare',
      action: 'notebook',
      have: 3,
      x: s.base.x,
      y: s.base.y,
    });
    s.t = NIGHT_START - 60 * 60;
    expect(questView(sim)).toMatchObject({ tip: 'tip.ready', action: '' });
    // Whoever tears his work down again has it on the list again.
    s.player.slots[2] = null;
    expect(open(sim)).toEqual(['bandage']);
  });

  it('asks for fuel until it lasts to the morning, whether the engine runs or not', () => {
    const sim = afternoon();
    const engine = place(sim, 'generator', HOUSE.x + 2, HOUSE.y + HOUSE.l + 2, 0, {
      on: false,
      fuel: NIGHT_CANS - 1,
    });
    expect(open(sim)).toContain('fuel');
    engine.fuel = NIGHT_CANS;
    expect(open(sim)).not.toContain('fuel');
    // Running without a load it is thrifty; what is in it now would burn until long after sunrise.
    engine.on = true;
    run(sim, 60, {}, SYSTEMS);
    expect(open(sim)).not.toContain('fuel');
    engine.fuel = 0.5;
    run(sim, 60, {}, SYSTEMS);
    expect(open(sim)).toContain('fuel');
  });

  it('is over when it gets dark, and then the hint is about the night', () => {
    const sim = afternoon();
    sim.s.t = NIGHT_START - 1;
    expect(eveningOf(sim)).not.toBeNull();
    run(sim, 60, {}, SYSTEMS);
    expect(eveningOf(sim)).toBeNull();
    expect(questView(sim)).toMatchObject({ key: 'quest.night', tip: '', need: 0 });
    run(sim, 5 * 60, {}, SYSTEMS);
    expect(questView(sim).tip).toBe('tip.night');
  });

  it('leaves the day for something else and calls back when it gets dark', () => {
    const all = [clock, people, vehicle, quest];
    const sim = inTown(all);
    const { s } = sim;
    const choose = (id: QuestId): void => {
      tell(sim, { type: 'goal', quest: QUEST_IDS.indexOf(id) }, all);
      play(sim, 7, all);
    };
    choose('battery');
    expect(currentQuest(s), 'the lessons come first').toBe('move');
    s.story.quest = NIGHT;
    s.t = 200 * 60;
    expect(otherGoals(sim)).toEqual(['people', 'battery', 'tyre']);
    choose('battery');
    expect(currentQuest(s)).toBe('battery');
    expect(otherGoals(sim)).toEqual(['night', 'people', 'tyre']);
    choose('night');
    expect(currentQuest(s)).toBe('night');
    choose('tyre');
    s.t = 389 * 60;
    play(sim, 2 * 60, all);
    expect(currentQuest(s)).toBe('night');
    expect(otherGoals(sim)).toEqual([]);
  });

  it('stands in the notebook with everything that is good to know', () => {
    const sim = afternoon();
    const { page, ui } = new Booth(sim);
    ui.open('notebook');
    const text = page.html.textContent;
    for (const key of ['tip.shut', 'tip.wood', 'tip.bandage', 'quest.night.how', 'tip.panel', 'tip.bench'])
      expect(text, key).toContain(t(key));
  });

  it('speaks of the night as something to come while another goal is chosen', () => {
    const sim = afternoon();
    sim.s.story.quest = QUEST_IDS.indexOf('battery');
    const { page, ui } = new Booth(sim);
    ui.open('notebook');
    const row = page.html.querySelector('[data-key="goal-night"]')?.textContent;
    expect(row).toContain(t('quest.night.day'));
    expect(row).toContain(t('quest.night.how'));
  });
});

it('has the next goal ready when the line about the first morning goes', () => {
  const sim = afternoon();
  const { s } = sim;
  s.t = dayLength(s) - 3;
  s.night.home = 999;
  s.story.flags['q.won'] = 1;
  run(sim, 6 * 60, {}, SYSTEMS);
  expect(s.day).toBe(2);
  expect(currentQuest(s)).not.toBe('night');
  expect(questView(sim).tip, 'the line still stands there').toBe('');
  run(sim, 2 * 60, {}, SYSTEMS);
  expect(questView(sim).tip).toBe('tip.' + currentQuest(s));
});

it('names the next goal as soon as one is done by day', () => {
  const all = [clock, people, vehicle, quest];
  const sim = inTown(all, {}, s => {
    s.day = 2;
    s.t = 100 * 60;
    s.story.quest = QUEST_IDS.indexOf('battery');
  });
  play(sim, 2 * 60, all);
  expect(questView(sim).tip).toBe('tip.battery');
  sim.s.player.slots[0] = makeStack('carBattery');
  play(sim, 60, all);
  expect(currentQuest(sim.s)).toBe('tyre');
  expect(questView(sim).tip).toBe('tip.tyre');
});
