import { describe, expect, it } from 'vitest';
import { ZOMBIES } from '../../src/data/zombies.ts';
import { fields } from '../../src/sim/fields.ts';
import { noise } from '../../src/sim/noise.ts';
import { createPerson } from '../../src/sim/people/roster.ts';
import type { Sim } from '../../src/sim/sim.ts';
import { spawnZombie } from '../../src/sim/spawn.ts';
import { ZState } from '../../src/sim/state.ts';
import { NIGHT_START } from '../../src/sim/time.ts';
import { zombies } from '../../src/sim/zombies.ts';
import { at, meadow, start, tick } from './people-kit.ts';

// Nobody but the horde moves.
const SYSTEMS = [fields, zombies, noise];

/** A giant in the dark with a companion 85 px to the east of him, and the player as far away as asked. */
function face(player: number): { sim: Sim; giant: number } {
  const sim = start(meadow(), SYSTEMS);
  const { s } = sim;
  s.t = NIGHT_START + 600;
  const giant = spawnZombie(sim, at(140), at(160), 'giant', ZState.Chase);
  s.zombies.angle[giant] = 0;
  s.player.x = s.player.px = at(140) + player;
  s.player.y = s.player.py = at(160);
  s.player.crouch = true;
  return { sim, giant };
}

describe('the charge of the giant', () => {
  it('goes for the person he hunts, not for the player who hides behind him', () => {
    const { sim, giant } = face(-380);
    const { player: p, zombies: z } = sim.s;
    const friend = createPerson(sim, 7, at(140) + 85, at(160))!;
    friend.state = 'follow';
    const { hp } = friend;
    tick(sim, 100, SYSTEMS);
    expect(friend.hp).toBe(hp - ZOMBIES.giant.damage);
    expect(z.x[giant]).toBeGreaterThan(at(140) + 60);
    expect(p.hp).toBe(100);
  });

  it('ends at whoever stands in the way', () => {
    const { sim, giant } = face(100);
    const { player: p, zombies: z } = sim.s;
    p.crouch = false;
    const friend = createPerson(sim, 7, at(140) + 60, at(160) + 4)!;
    tick(sim, 1, SYSTEMS);
    // He steps between them when the giant has already begun to run.
    for (let k = 0; k < 120 && z.x[giant] < at(140) + 10; k++) tick(sim, 1, SYSTEMS);
    friend.state = 'follow';
    const { hp } = friend;
    tick(sim, 30, SYSTEMS);
    expect(friend.hp).toBe(hp - ZOMBIES.giant.damage);
    expect(p.hp).toBe(100);
  });
});
