import { describe, expect, it } from 'vitest';
import { DIFFICULTY } from '../../src/data/game.ts';
import { ZOMBIES, ZOMBIE_KINDS } from '../../src/data/zombies.ts';
import { blast, hurtPlayer, zombieStrikes } from '../../src/sim/hurt.ts';
import { Cause, HitKind } from '../../src/sim/bus.ts';
import { shots } from '../../src/sim/shots.ts';
import type { Sim } from '../../src/sim/sim.ts';
import { spawnZombie } from '../../src/sim/spawn.ts';
import { ZState, type Shot } from '../../src/sim/state.ts';
import { run, testSim } from '../helpers.ts';

/** What the player loses on the hardest level when only `harm` of every blow counts. */
function loss(harm: number, hurt: (sim: Sim) => void): number {
  const sim = testSim({ day: 5, difficulty: 'nightmare' }, [shots]);
  sim.s.harm = harm;
  hurt(sim);
  return 100 - sim.s.player.hp;
}

const walker = (sim: Sim): number => spawnZombie(sim, sim.s.player.x + 10, sim.s.player.y, 'walker', ZState.Attack);

const spit = (sim: Sim): void => {
  const { x, y } = sim.s.player;
  const from = ZOMBIE_KINDS.indexOf('spitter') + 1;
  const still = { vx: 0, vy: 0, vz: 0, t: 5, damage: ZOMBIES.spitter.damage, from };
  sim.s.shots.push({ kind: 'acid', x, y, z: 0.1, px: x, py: y, ...still } as Shot);
  run(sim, 1, {}, [shots]);
};

describe('the share of the damage the player asked for', () => {
  it.each([
    ['blow', (sim: Sim) => zombieStrikes(sim, walker(sim), ZOMBIES.walker.damage)],
    ['gob of acid', spit],
    ['blast', (sim: Sim) => blast(sim, sim.s.player.x + 5, sim.s.player.y, 40, 20, 0, 0, HitKind.Blast)],
  ])('counts beside the difficulty for a %s', (_, hurt) => {
    const full = loss(1, hurt);
    expect(full).toBeGreaterThan(5);
    expect(loss(0.5, hurt)).toBeCloseTo(full / 2);
  });

  it('leaves the difficulty its own factor', () => {
    expect(loss(0.7, sim => hurtPlayer(sim, 20, Cause.Zombie))).toBeCloseTo(20 * 0.7 * DIFFICULTY.nightmare.harm);
  });

  it('saves nobody from an infection that has run its course', () => {
    expect(loss(0.5, sim => hurtPlayer(sim, 9999, Cause.Infection))).toBe(100);
  });
});
