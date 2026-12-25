import { describe, expect, it } from 'vitest';
import { SPECIAL, ZOMBIES } from '../../src/data/zombies.ts';
import { createPerson } from '../../src/sim/people/roster.ts';
import { shots } from '../../src/sim/shots.ts';
import type { Sim } from '../../src/sim/sim.ts';
import { run, testSim } from '../helpers.ts';

const ONLY = [shots];

function puddles(sim: Sim, n: number): void {
  const { x, y } = sim.s.player;
  for (let k = 0; k < n; k++)
    sim.s.patches.push({ kind: 'acid', x: x + k, y, radius: SPECIAL.acidRadius, t: 4, total: 4 });
}

/** What two seconds in so many puddles cost the player and somebody beside him. */
function harm(n: number): { player: number; friend: number } {
  const sim = testSim({}, ONLY);
  const { player: p } = sim.s;
  const friend = createPerson(sim, 7, p.x + 4, p.y)!;
  friend.state = 'follow';
  const before = [p.hp, friend.hp];
  puddles(sim, n);
  run(sim, 120, {}, ONLY);
  return { player: before[0] - p.hp, friend: before[1] - friend.hp };
}

describe('puddles of acid', () => {
  it('hurt once, however many of them have run together', () => {
    const one = harm(1);
    expect(one.player).toBeCloseTo(SPECIAL.acidDamage * 2);
    expect(one.friend).toBeCloseTo(SPECIAL.acidDamage * SPECIAL.acidPeople * 2);
    expect(harm(3)).toEqual(one);
  });

  it('leave the direct hit of a gob as it is', () => {
    const sim = testSim({}, ONLY);
    const { player: p } = sim.s;
    const { damage } = ZOMBIES.spitter;
    puddles(sim, 2);
    sim.s.shots.push({
      ...{ kind: 'acid', x: p.x, y: p.y, z: 0.1, px: p.x, py: p.y, vx: 0, vy: 0, vz: 0 },
      ...{ t: 5, damage, from: 6 },
    });
    sim.s.tick = 1;
    run(sim, 1, {}, ONLY);
    expect(p.hp).toBeCloseTo(100 - damage);
  });
});
