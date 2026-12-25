import { describe, expect, it } from 'vitest';
import { SPECIAL, ZOMBIES } from '../../src/data/zombies.ts';
import { HitKind } from '../../src/sim/bus.ts';
import { fields } from '../../src/sim/fields.ts';
import { By, hurtZombie } from '../../src/sim/hurt.ts';
import { noise } from '../../src/sim/noise.ts';
import { shots } from '../../src/sim/shots.ts';
import type { Sim } from '../../src/sim/sim.ts';
import { spawnZombie } from '../../src/sim/spawn.ts';
import { ZFlag, ZState, type Shot } from '../../src/sim/state.ts';
import { NIGHT_START } from '../../src/sim/time.ts';
import { zombies } from '../../src/sim/zombies.ts';
import { TILE } from '../../src/world/grid.ts';
import { place, run, testSim } from '../helpers.ts';

const SYSTEMS = [fields, zombies, noise];

/** Night on the open meadow; the player crouches in the dark 400 px east of the spot. */
function meadow(): { sim: Sim; x: number; y: number } {
  const sim = testSim({ day: 10 }, SYSTEMS);
  const { s } = sim;
  s.t = NIGHT_START + 600;
  sim.debug.god = true;
  const x = 140 * TILE;
  const y = 160 * TILE;
  s.player.x = s.player.px = x + 400;
  s.player.y = s.player.py = y;
  s.player.crouch = true;
  return { sim, x, y };
}

describe('a zombie that is hit', () => {
  it.each([ZState.Sleep, ZState.Wander])('looks for the guard who shot, not for the hidden player (%i)', state => {
    const { sim, x, y } = meadow();
    const i = spawnZombie(sim, x, y, 'walker', state);
    // The bullet flies east, so it came from the west.
    hurtZombie(sim, i, 5, HitKind.Bullet, 0, 0, By.Guard);
    run(sim, 4 * 60, {}, SYSTEMS);
    const { zombies: z } = sim.s;
    expect(z.x[i]).toBeLessThan(x - 60);
    expect(z.state[i]).toBe(ZState.Investigate);
  });

  it('keeps marching with the horde when a guard hits it, and turns on the player when he does', () => {
    const { sim, x, y } = meadow();
    const { zombies: z } = sim.s;
    const i = spawnZombie(sim, x, y, 'walker', ZState.Wander, ZFlag.Wave);
    hurtZombie(sim, i, 5, HitKind.Bullet, 0, 0, By.Guard);
    expect(z.state[i]).toBe(ZState.Wander);
    hurtZombie(sim, i, 5, HitKind.Bullet, 0, 0, By.Player);
    expect(z.state[i]).toBe(ZState.Chase);
  });
});

describe('the Shepherd', () => {
  it('roars three times when turrets and wire wear him down at the wall and he sees nobody', () => {
    const { sim } = meadow();
    const { s } = sim;
    for (let x = 96; x < 112; x++) place(sim, 'steelWall', x, 112, 0);
    const i = spawnZombie(sim, 103.5 * TILE, 114 * TILE, 'shepherd', ZState.Wander, ZFlag.Wave);
    const { hp } = ZOMBIES.shepherd;
    const roars: number[] = [];
    for (let k = 0; k < 60 * 60 && s.zombies.alive[i] === 1; k++) {
      if (k % 30 === 0) hurtZombie(sim, i, hp / 100, HitKind.Nail, 0, 0, By.Turret);
      run(sim, 1, {}, SYSTEMS);
      if ((s.story.flags.roars ?? 0) > roars.length) roars.push(s.zombies.hp[i] / hp);
    }
    expect(roars.length).toBe(SPECIAL.roarAt.length);
    // Each of them soon after the blow that called for it.
    roars.forEach((left, k) => expect(SPECIAL.roarAt[k] - left).toBeLessThan(0.09));
    expect(s.base.fuse).toBe(true);
    // Nobody has changed the fuse meanwhile, so it could blow only once.
    expect(s.news.filter(n => n.key === 'say.fuseBlown').length).toBe(1);
  });

  it.each(['flare', 'molotov', 'bomb'])('loses his roar to a %s at his feet, not to one further away', kind => {
    for (const [far, breaks] of [
      [SPECIAL.roarBreak - 6, true],
      [SPECIAL.roarBreak + 6, false],
    ] as const) {
      const all = [shots, ...SYSTEMS];
      const { sim, x, y } = meadow();
      const { s } = sim;
      const i = spawnZombie(sim, x, y, 'shepherd', ZState.Wander, ZFlag.Wave);
      hurtZombie(sim, i, ZOMBIES.shepherd.hp * 0.3, HitKind.Nail, 0, 0, By.Turret);
      run(sim, 20, {}, all);
      expect(s.zombies.flags[i] & ZFlag.Preparing).not.toBe(0);
      const at = { x: s.zombies.x[i], y: s.zombies.y[i] + far };
      if (kind === 'bomb') s.patches.push({ kind, ...at, radius: 4, t: 0.01, total: 1 });
      else
        s.shots.push({ kind, ...at, z: 0.1, px: x, py: y, vx: 0, vy: 0, vz: 0, t: 5, damage: 0, from: 0 } as Shot);
      run(sim, 2, {}, all);
      expect(s.zombies.state[i] === ZState.Stun, `${far} px`).toBe(breaks);
      expect(s.base.fuse).toBe(false);
    }
  });
});
