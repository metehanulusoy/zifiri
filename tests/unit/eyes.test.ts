import { describe, expect, it } from 'vitest';
import { ZOMBIE_KINDS } from '../../src/data/zombies.ts';
import type { Cast } from '../../src/render/actors/cast.ts';
import { Dead, OLD } from '../../src/render/actors/dead.ts';
import { Horde } from '../../src/render/actors/horde.ts';
import { Camera } from '../../src/render/camera.ts';
import { FLAG } from '../../src/render/color.ts';
import { spawnZombie } from '../../src/sim/spawn.ts';
import { ZFlag, ZState } from '../../src/sim/state.ts';
import { testSim } from '../helpers.ts';

const glows = (pal: Uint32Array): boolean => pal.some(c => ((c >>> 24) & FLAG.GLOW) !== 0);

/** Draws one zombie, asleep on the ground or dead for so many seconds, and tells whether anything about it glows. */
function shines(kind: number, dead: number | null): boolean {
  const sim = testSim();
  const { s } = sim;
  const cam = new Camera();
  cam.w = 480;
  cam.h = 270;
  cam.follow(s.player.x, s.player.y, 0, 0, 1, true);
  const seen: Uint32Array[] = [];
  const cast = {
    indoors: () => 0,
    add: (_: unknown, pal: Uint32Array) => seen.push(pal),
  } as unknown as Cast;
  const horde = new Horde(new Dead());
  const [x, y] = [s.player.x + 60, s.player.y];
  if (dead === null) {
    spawnZombie(sim, x, y, ZOMBIE_KINDS[kind], ZState.Sleep, ZFlag.Lying);
    horde.draw(sim, cast, cam, 1, 0, 1, 0);
  } else {
    s.bodies.push({ x, y, kind, look: 0, angle: 0, t: dead, searched: false });
    horde.bodies(sim, cast, cam, 0);
  }
  expect(seen).toHaveLength(1);
  return glows(seen[0]);
}

describe('eyes in the dark', () => {
  it('belong to whoever may still get up, and go out with the last breath', () => {
    for (const [kind, name] of ZOMBIE_KINDS.entries()) {
      expect(shines(kind, null), `${name} asleep`).toBe(true);
      expect(shines(kind, 1), `${name} dead`).toBe(false);
    }
    // The old body of the player lies there like all the others.
    expect(shines(OLD, 1)).toBe(false);
  });
});
