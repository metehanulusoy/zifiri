import { afterEach, describe, expect, it, vi } from 'vitest';
import { onward } from '../../src/app/open.ts';
import { DAY, type Mode } from '../../src/data/game.ts';
import { QUEST_IDS } from '../../src/data/quests.ts';
import { t } from '../../src/i18n/index.ts';
import { SYSTEMS } from '../../src/sim/index.ts';
import { questView } from '../../src/sim/quest/view.ts';
import type { Sim } from '../../src/sim/sim.ts';
import { dayLength, isFinal } from '../../src/sim/time.ts';
import { wanted } from '../../src/ui/auto.ts';
import { testSim } from '../helpers.ts';
import { Booth } from './page-kit.ts';
import { inTown, play, put, SECOND, skipTo } from './story-kit.ts';

afterEach(() => vi.unstubAllGlobals());

/** Cupboards that were emptied long ago. */
const SEARCHED = 60;

/** A story on the morning after its last night. */
function told(mode: Mode = 'story'): Sim {
  const sim = inTown(SYSTEMS, { day: DAY.storyDays, mode });
  const { s } = sim;
  s.zombies.alive.fill(0);
  put(sim, s.base.x + 12, s.base.y);
  skipTo(sim, 451, DAY.storyDays);
  play(sim, SECOND, SYSTEMS);
  s.night.home = 999;
  s.t = dayLength(s) - 3;
  for (let prop = 0; prop < SEARCHED; prop++) s.boxes.set(prop, { day: 2, items: [] });
  play(sim, 8, SYSTEMS);
  expect(s.over).toBe('won');
  return sim;
}

describe('a story that goes on', () => {
  it('stands on its eleventh morning as an endless game', () => {
    const sim = told();
    const next = onward(sim)!;
    const { s } = next;
    expect([s.over, s.mode, s.day, s.ending]).toEqual(['', 'endless', DAY.storyDays + 1, 'lonely']);
    expect(s.story.flags.planned).toBe(s.day);
    // An endless town has filled some of its cupboards again on this morning.
    const full = [...s.boxes.values()].filter(b => b.day === 0).length;
    expect(full).toBeGreaterThan(SEARCHED / 4);
    const before = s.t;
    play(next, 3 * SECOND, SYSTEMS);
    expect(s.t).toBeGreaterThan(before);
    expect(isFinal(s)).toBe(false);
    // Something to do again, and not the last night once more.
    expect(['last', 'night']).not.toContain(questView(next)?.id);
    expect(QUEST_IDS).toContain(questView(next)?.id);
  });

  it('gives the next night its waves, and no second ending', () => {
    const next = onward(told())!;
    const { s } = next;
    s.zombies.alive.fill(0);
    skipTo(next, 451, s.day);
    play(next, SECOND, SYSTEMS);
    expect(s.night.waves.length).toBeGreaterThan(0);
    s.night.home = 999;
    s.t = dayLength(s) - 3;
    play(next, 8, SYSTEMS);
    expect([s.day, s.over, s.dialog]).toEqual([DAY.storyDays + 2, '', null]);
  });

  it('comes from an ending only, and never from the town of the day', () => {
    const sim = testSim({ day: 4 });
    expect(onward(sim)).toBeNull();
    sim.s.over = 'dead';
    expect(onward(sim)).toBeNull();
    sim.s.over = 'won';
    sim.s.mode = 'daily';
    expect(onward(sim)).toBeNull();
    expect([sim.s.mode, sim.s.over]).toEqual(['daily', 'won']);
  });
});

describe('the last page', () => {
  function board(mode: Mode, over: 'won' | 'dead'): Booth {
    const sim = testSim({ mode, day: DAY.storyDays + 1 });
    Object.assign(sim.s, { over, ending: 'lonely' });
    const b = new Booth(sim);
    b.ui.open('result');
    return b;
  }

  it('leads on into the endless game', () => {
    const { page, ui, calls } = board('story', 'won');
    expect(page.html.textContent).toContain(t('ending.onward.d'));
    page.find('onward')!.click();
    expect(calls).toContain('goOn');
    expect(ui.current).toBeNull();
  });

  it('has no such way after a defeat or in the town of the day', () => {
    expect(board('story', 'dead').page.find('onward')).toBeNull();
    expect(board('daily', 'won').page.find('onward')).toBeNull();
  });

  it('comes before a question, a skill and an open chest', () => {
    const { s } = testSim({ day: DAY.storyDays + 1 });
    s.player.offer = ['tough', 'quiet', 'fast'];
    s.player.box = { kind: 'prop', id: 1 } as typeof s.player.box;
    expect(wanted(s)?.screen).toBe('skills');
    s.dialog = { kind: 'ending', id: 0, options: 2, data: { o0: 'cure', o1: 'stay' } };
    expect(wanted(s)?.screen).toBe('dialog');
    s.dialog = null;
    s.over = 'won';
    expect(wanted(s)?.screen).toBe('result');
  });
});
