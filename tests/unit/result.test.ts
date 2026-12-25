import { describe, expect, it } from 'vitest';
import { DAY } from '../../src/data/game.ts';
import { SYSTEMS } from '../../src/sim/index.ts';
import { dayLength } from '../../src/sim/time.ts';
import { daysOf } from '../../src/ui/screens/result.ts';
import { inTown, play } from './story-kit.ts';

describe('the days in the final report', () => {
  it('are ten when the story is won at the tenth dawn', () => {
    const sim = inTown(SYSTEMS, { seed: 4, day: DAY.storyDays });
    const { s } = sim;
    s.t = dayLength(s) - 3;
    play(sim, 10, SYSTEMS);
    expect(s.over).toBe('won');
    expect(daysOf(s).map(r => r.day)).toEqual([DAY.storyDays]);
  });

  it('hold the open day on which somebody died', () => {
    const sim = inTown(SYSTEMS, { seed: 4, day: 3 });
    const { s } = sim;
    s.player.stats.kills = 7;
    s.over = 'dead';
    expect(daysOf(s).map(r => [r.day, r.kills])).toEqual([[3, 7]]);
  });
});
