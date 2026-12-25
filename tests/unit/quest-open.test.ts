import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HAPPENING } from '../../src/data/happenings.ts';
import { HELPERS, QUEST_IDS, type QuestId } from '../../src/data/quests.ts';
import { makeStack } from '../../src/sim/bag.ts';
import { Ev } from '../../src/sim/bus.ts';
import { clock } from '../../src/sim/clock.ts';
import { interact } from '../../src/sim/interact.ts';
import { moveIn, moveOut } from '../../src/sim/people/roster.ts';
import { people } from '../../src/sim/people.ts';
import { quest } from '../../src/sim/quest.ts';
import { closedWays } from '../../src/sim/quest/endings.ts';
import { currentQuest, goalList, otherGoals, questView } from '../../src/sim/quest/view.ts';
import type { Sim, System } from '../../src/sim/sim.ts';
import type { Person } from '../../src/sim/state.ts';
import { vehicle } from '../../src/sim/vehicle.ts';
import { Booth } from './page-kit.ts';
import { inTown, news, play, put, tell } from './story-kit.ts';

/** What the test does happens inside a tick, so that everybody hears of it. */
let todo: ((sim: Sim) => void) | null = null;
const hand: System = {
  name: 'hand',
  step(sim) {
    todo?.(sim);
    todo = null;
  },
};
const SYSTEMS = [clock, hand, interact, people, vehicle, quest];
const LOOK = 7;

/** A game of the third day with everybody still out in the town. */
function story(options: Parameters<typeof inTown>[1] = {}): Sim {
  const sim = inTown(SYSTEMS, { day: 3, ...options });
  play(sim, LOOK, SYSTEMS);
  return sim;
}

const choose = (sim: Sim, id: QuestId): void => {
  tell(sim, { type: 'goal', quest: QUEST_IDS.indexOf(id) }, SYSTEMS);
  play(sim, LOOK, SYSTEMS);
};
const doing = (sim: Sim, what: (sim: Sim) => void): void => {
  todo = what;
  play(sim, LOOK, SYSTEMS);
};
const role = (sim: Sim, r: string): Person => sim.s.people.find(p => p.role === r)!;
const isDone = (sim: Sim, id: QuestId): boolean => goalList(sim.s).some(g => g.id === id && g.state === 2);

describe('the goals of the story', () => {
  it('stand side by side: one on the screen, the others in the notebook', () => {
    const sim = story();
    expect(currentQuest(sim.s)).toBe('battery');
    expect(otherGoals(sim)).toEqual(['tyre', 'people', 'radio', 'tower', 'operator', 'samples', 'home']);
  });

  it('let the player choose where the star stands, and keep it there until that is done', () => {
    const sim = story();
    const { s } = sim;
    choose(sim, 'tower');
    expect(currentQuest(s)).toBe('tower');
    expect(questView(sim).key).toBe('quest.tower');
    play(sim, 60, SYSTEMS);
    expect(currentQuest(s)).toBe('tower');
    expect(otherGoals(sim)).toContain('battery');
    s.story.flags.tower = 1;
    play(sim, LOOK, SYSTEMS);
    expect(isDone(sim, 'tower')).toBe(true);
    expect(currentQuest(s)).not.toBe('tower');
    // A house full of people is a goal for many days, so it stays in front only for somebody who wants it there.
    choose(sim, 'home');
    play(sim, 60, SYSTEMS);
    expect(currentQuest(s)).toBe('home');
  });

  it('send nobody to the far end of the town in the first days who did not ask for it', () => {
    const near = ['battery', 'tyre', 'drive', 'people', 'radio'] as const;
    const early = story();
    let did = 0;
    for (const id of near) did |= 1 << QUEST_IDS.indexOf(id);
    early.s.story.flags['q.did'] = did;
    play(early, LOOK, SYSTEMS);
    // A full house is work for many days and lies at the door.
    expect(currentQuest(early.s)).toBe('home');
    expect(otherGoals(early)).toEqual(expect.arrayContaining(['tower', 'operator', 'samples']));
    choose(early, 'tower');
    expect(currentQuest(early.s)).toBe('tower');
    const later = story({ day: 5 });
    later.s.story.flags['q.did'] = did;
    play(later, LOOK, SYSTEMS);
    expect(currentQuest(later.s)).toBe('tower');
  });

  it('cannot be chosen when nobody can do them', () => {
    const sim = story();
    for (const id of ['lab', 'drive', 'last', 'night', 'battery'] as const) {
      choose(sim, id);
      expect(currentQuest(sim.s), id).toBe('battery');
    }
    for (const quest of [NaN, -1, 1.5, 99]) tell(sim, { type: 'goal', quest }, SYSTEMS);
    expect(currentQuest(sim.s)).toBe('battery');
    const last = story({ day: 10 });
    choose(last, 'tower');
    expect([currentQuest(last.s), otherGoals(last)]).toEqual(['last', []]);
  });

  it('count at once, whichever of them is on the screen', () => {
    const sim = story();
    sim.s.player.slots[3] = makeStack('tyre');
    const seen = play(sim, LOOK, SYSTEMS).filter(e => e.type === Ev.Quest);
    expect(seen.map(e => QUEST_IDS[e.a])).toEqual(['tyre']);
    expect(news(sim)).toContain('event.goal.done');
    expect(currentQuest(sim.s)).toBe('battery');
    sim.s.player.slots[2] = makeStack('carBattery');
    play(sim, LOOK, SYSTEMS);
    expect(currentQuest(sim.s)).toBe('drive');
  });

  it('go on offering the people out there when somebody already lives in the house', () => {
    const sim = story();
    doing(sim, () => moveIn(sim, role(sim, 'cook')));
    expect(isDone(sim, 'people')).toBe(true);
    expect(otherGoals(sim)).toContain('people');
    choose(sim, 'people');
    expect(currentQuest(sim.s)).toBe('people');
    // With somebody at his heels the way leads home.
    role(sim, 'farmer').state = 'follow';
    expect([questView(sim).x, questView(sim).y]).toEqual([sim.s.base.x, sim.s.base.y]);
    doing(sim, () => moveIn(sim, role(sim, 'farmer')));
    expect(currentQuest(sim.s)).not.toBe('people');
    expect(isDone(sim, 'people')).toBe(true);
  });

  it('keep the star over one house while the player walks past another', () => {
    const sim = story();
    for (const id of ['battery', 'tyre'] as const) {
      if (currentQuest(sim.s) !== id) choose(sim, id);
      const stars = new Set<string>();
      for (const { x, y } of sim.world.props.slice(0, 400)) {
        put(sim, x, y);
        const v = questView(sim);
        stars.add(`${v.x} ${v.y}`);
      }
      expect(stars.size, id).toBe(1);
    }
  });

  it('wait for the laboratory to open before they send anybody there', () => {
    const sim = story();
    const { flags } = sim.s.story;
    flags.sample1 = flags.sample2 = 1;
    expect(otherGoals(sim)).not.toContain('samples');
    flags.labOpen = 1;
    expect(otherGoals(sim)).toContain('samples');
    sim.s.player.slots.splice(1, 2, makeStack('sample1'), makeStack('sample2'));
    flags.sample3 = 1;
    expect(otherGoals(sim)).toContain('lab');
  });
});

describe('what there is only one of', () => {
  it('is looked for where it was left', () => {
    const sim = story();
    const { s } = sim;
    // Lost with an old body, and every cupboard has been opened.
    for (const [prop] of sim.world.gifts) s.boxes.set(prop, { items: [], day: 1 });
    expect(questView(sim).x).toBeNaN();
    Object.assign(s.zombies, { n: 1 });
    [s.zombies.alive[0], s.zombies.x[0], s.zombies.y[0]] = [1, 700, 900];
    s.relics.push({ zombie: 0, day: 2, slots: [makeStack('carBattery')], gear: null, bag: null });
    expect([questView(sim).x, questView(sim).y]).toEqual([700, 900]);
    s.relics.length = 0;
    s.drops.push({ x: 500, y: 600, stack: makeStack('carBattery'), t: 0 });
    expect([questView(sim).x, questView(sim).y]).toEqual([500, 600]);
  });

  it('is told the moment it is lost, and closes the goals that lead nowhere any more', () => {
    const sim = story();
    expect(closedWays(sim.s)).toEqual([]);
    choose(sim, 'tower');
    doing(sim, () => moveOut(sim, role(sim, 'radio')));
    expect(news(sim)).toContain('ending.evacuation.gone');
    expect(currentQuest(sim.s)).not.toBe('tower');
    for (const id of ['tower', 'operator'] as const) expect(otherGoals(sim)).not.toContain(id);
    expect(closedWays(sim.s).map(w => w.id)).toContain('evacuation');
  });

  it('warns that the town runs out of people while strangers may still come', () => {
    const sim = story();
    const town = sim.s.people.length;
    doing(sim, ({ s }) => s.people.slice(0, town - HELPERS.people + 1).forEach(p => moveOut(sim, p)));
    expect(news(sim)).toContain('ending.stay.few');
    expect(otherGoals(sim)).toContain('home');
    sim.s.day = Math.max(HAPPENING.stranger.days[1], HAPPENING.call.days[1]);
    expect(closedWays(sim.s).at(-1)).toEqual({ id: 'stay', why: 'ending.stay.few' });
    // Nobody comes along the road any more in the last night.
    sim.s.day++;
    expect(closedWays(sim.s).at(-1)).toEqual({ id: 'stay', why: 'ending.stay.gone' });
    expect(closedWays({ ...sim.s, mode: 'endless' })).toEqual([]);
  });
});

describe('the notebook', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('has a button for everything else that can be done, with the place and the use of it', () => {
    const b = new Booth(story());
    b.ui.open('notebook');
    const row = b.page.find('goal-tower')!;
    expect(row.textContent).toMatch(/Radyo kulesini onar.* \d+ m.*20 metal, 8 parça.*helikopter/);
    expect(b.page.find('goal-battery'), 'the goal on the screen').toBe(null);
    b.page.press('goal-tower');
    expect(b.sent).toEqual([{ type: 'goal', quest: QUEST_IDS.indexOf('tower') }]);
  });

  it('leaves its buttons where they are while the clock goes on, or a press would hit nothing', () => {
    const b = new Booth(story());
    b.ui.open('notebook');
    const date = (): string => b.page.html.querySelector('.book-date')!.textContent;
    const [before, button] = [date(), b.page.find('goal-tower')];
    b.sim!.s.t += 20 * 60;
    b.ui.frame(1);
    expect(date()).not.toBe(before);
    expect(b.page.find('goal-tower') === button, 'the same button').toBe(true);
    // The hints name keys or buttons, so another device is worth a new page.
    b.device = 'touch';
    b.ui.frame(1);
    expect(b.page.find('goal-tower') === button, 'for other hands').toBe(false);
  });

  it('says which way out has been lost, and is silent about it before', () => {
    const sim = story();
    const closed = (): boolean => {
      const b = new Booth(sim);
      b.ui.open('notebook');
      return b.page.html.textContent.includes('Helikopteri çağırabilecek kimse kalmadı');
    };
    expect(closed()).toBe(false);
    doing(sim, () => moveOut(sim, role(sim, 'radio')));
    expect(closed()).toBe(true);
  });

  it('offers nothing beside the lessons of the first day', () => {
    const b = new Booth(inTown(SYSTEMS));
    b.ui.open('notebook');
    expect(b.page.html.querySelectorAll('.book-other')).toEqual([]);
  });
});
