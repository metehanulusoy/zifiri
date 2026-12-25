import { describe, expect, it } from 'vitest';
import { DAY } from '../../src/data/game.ts';
import { entry, Stage } from '../../src/sim/happenings/plan.ts';
import type { Sim } from '../../src/sim/sim.ts';
import { inTown, news, only, play, SECOND, skipTo, SMALL } from './story-kit.ts';

const visits = (sim: Sim): number => sim.s.story.events.filter(e => e.kind === 'trader').length;

/** A day the calendar has left empty, and the second at which the skill is learnt. */
function learnsAt(second: number): Sim {
  const sim = inTown(SMALL, { seed: 4, day: 2 }, s => only(s, 2));
  skipTo(sim, second);
  play(sim, SECOND, SMALL);
  expect(visits(sim)).toBe(0);
  sim.s.player.skills.push('merchantFriend');
  play(sim, 2 * SECOND, SMALL);
  return sim;
}

describe('the friend of the pedlar', () => {
  it('has him at the door every day, the first two included', () => {
    const sim = inTown(SMALL, { seed: 4 }, s => s.player.skills.push('merchantFriend'));
    const { s } = sim;
    for (let day = 1; day <= DAY.storyDays; day++) {
      expect(s.day).toBe(day);
      expect(visits(sim), `day ${day}`).toBe(1);
      skipTo(sim, 719.99);
      play(sim, 2, SMALL);
    }
  });

  it('need not wait for the next dawn when it is not noon yet', () => {
    const sim = learnsAt(100);
    expect(visits(sim)).toBe(1);
    play(sim, 100 * SECOND, SMALL);
    expect(news(sim)).toContain('event.trader.warn');
    expect(entry(sim.s, 'trader')?.state).toBe(Stage.Acting);
  });

  it('waits for the next day when noon has passed', () => {
    const sim = learnsAt(300);
    expect(visits(sim)).toBe(0);
    skipTo(sim, 719.99);
    play(sim, 2, SMALL);
    expect(visits(sim)).toBe(1);
  });
});
