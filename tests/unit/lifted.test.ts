import { describe, expect, it } from 'vitest';
import { PLAYER } from '../../src/data/player.ts';
import { carryFactor } from '../../src/sim/fitness.ts';
import { lift } from '../../src/sim/people/deeds.ts';
import { resident, start } from './people-kit.ts';

describe('somebody on the back', () => {
  it('slows the player down, and he is told so', () => {
    const sim = start();
    lift(sim, resident(sim, 6));
    expect(carryFactor(sim.s)).toBe(PLAYER.carrySpeed);
    expect(sim.s.news.at(-1)?.key).toBe('people.lifted');
  });

  it('is no load for a strong back, and the line says that too', () => {
    const sim = start();
    sim.s.player.skills.push('strongBack');
    lift(sim, resident(sim, 6));
    expect(carryFactor(sim.s)).toBe(1);
    expect(sim.s.news.at(-1)?.key).toBe('people.lifted.easy');
  });
});
