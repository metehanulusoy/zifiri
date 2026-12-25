import { describe, expect, it } from 'vitest';
import { DIFFICULTY, TICKS, type Difficulty } from '../../src/data/game.ts';
import { SPECIAL } from '../../src/data/zombies.ts';
import { Cause } from '../../src/sim/bus.ts';
import { clock } from '../../src/sim/clock.ts';
import { fields } from '../../src/sim/fields.ts';
import { hurtPlayer } from '../../src/sim/hurt.ts';
import { needs } from '../../src/sim/needs.ts';
import { spawnZombie } from '../../src/sim/spawn.ts';
import { ZState } from '../../src/sim/state.ts';
import { zombies } from '../../src/sim/zombies.ts';
import { run, testSim } from '../helpers.ts';

const SYSTEMS = [clock, fields, needs, zombies];

describe('the first ninety seconds of a new game', () => {
  it.each(Object.keys(DIFFICULTY) as Difficulty[])(
    'leave a beginner who only stands there alive, on %s',
    difficulty => {
      const sim = testSim({ difficulty }, SYSTEMS);
      const { player: p } = sim.s;
      spawnZombie(sim, p.x + 20, p.y, 'walker', ZState.Chase);
      let least = 100;
      while (sim.s.tick < SPECIAL.mercyTime * TICKS - 1) {
        // A bite that bleeds counts as well.
        p.bleed = 30;
        run(sim, 1, {}, SYSTEMS);
        least = Math.min(least, p.hp);
      }
      expect(least).toBe(SPECIAL.mercyHealth);
      run(sim, 60 * TICKS, {}, SYSTEMS);
      expect(p.mode).toBe('dead');
    },
  );

  it('heal nobody, and count neither for hunger nor for a later night', () => {
    const sim = testSim({}, SYSTEMS);
    const { player: p } = sim.s;
    p.hp = 20;
    hurtPlayer(sim, 12, Cause.Zombie);
    expect(p.hp).toBe(20);
    hurtPlayer(sim, 12, Cause.Hunger);
    expect(p.hp).toBe(8);

    const later = testSim({ day: 5 }, SYSTEMS);
    hurtPlayer(later, 90, Cause.Zombie);
    expect(later.s.player.hp).toBeLessThan(SPECIAL.mercyHealth);
  });
});
