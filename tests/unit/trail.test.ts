import { describe, expect, it } from 'vitest';
import { WAVES } from '../../src/data/nights.ts';
import { NOISE } from '../../src/data/player.ts';
import { From, makeNoise } from '../../src/sim/noise.ts';
import { shots } from '../../src/sim/shots.ts';
import type { Sim } from '../../src/sim/sim.ts';
import { ZFlag, type Shot } from '../../src/sim/state.ts';
import { NIGHT_START } from '../../src/sim/time.ts';
import { zombies } from '../../src/sim/zombies.ts';
import { quarry } from '../../src/sim/zombie/horde.ts';
import { TILE } from '../../src/world/grid.ts';
import { HOUSE, run } from '../helpers.ts';
import { dusk, NIGHT } from './night-kit.ts';

const SECOND = 60;
const WALKING = [...NIGHT, zombies];

/** Takes the player somewhere without a sound. */
function sneak(sim: Sim, x: number, y: number): void {
  const { player: p } = sim.s;
  p.x = p.px = x;
  p.y = p.py = y;
}

/** Nightfall finds the player far from home, crouching and without a light. */
function abroad(day: number): Sim {
  const sim = dusk(day);
  sim.s.t = NIGHT_START;
  sim.s.player.light.on = false;
  sim.s.player.crouch = true;
  sneak(sim, sim.s.base.x + 900, sim.s.base.y + 300);
  run(sim, 1, {}, WALKING);
  return sim;
}

const hunters = (sim: Sim): number[] => {
  const { zombies: z } = sim.s;
  return Array.from({ length: z.n }, (_, i) => i).filter(
    i => z.alive[i] === 1 && (z.flags[i] & ZFlag.Hunter) !== 0,
  );
};

const away = (sim: Sim, i: number, x: number, y: number): number =>
  Math.hypot(sim.s.zombies.x[i] - x, sim.s.zombies.y[i] - y);

const trail = (sim: Sim): number[] => [sim.s.night.trail.x, sim.s.night.trail.y];

describe('the hunters of the night', () => {
  it('go where the player gave himself away, not where he hides', () => {
    const sim = abroad(5);
    const { s } = sim;
    const { x, y } = s.player;
    sneak(sim, x + 100, y + 640);
    const there = new Set<number>();
    const all = new Set<number>();
    // Three waves have come, and the fourth has not set out yet.
    for (let k = 0; k < (s.night.waves[3].at - WAVES.early - 2) * SECOND; k++) {
      run(sim, 1, {}, WALKING);
      for (const i of hunters(sim)) {
        all.add(i);
        if (away(sim, i, x, y) < WAVES.search) there.add(i);
        expect(away(sim, i, s.player.x, s.player.y)).toBeGreaterThan(150);
      }
    }
    expect(all.size).toBeGreaterThan(5);
    expect(there.size).toBe(all.size);
    // The trail is cold: the first of them have turned to the base.
    expect([...there].some(i => (s.zombies.flags[i] & ZFlag.Hunter) === 0)).toBe(true);
  });

  it('are told by his own loud noises and by a light in the open', () => {
    const sim = abroad(5);
    const { player: p } = sim.s;
    /** Moves on in silence, does something and tells whether that has moved the trail. */
    const gives = (what: () => void): boolean => {
      sneak(sim, p.x + 60, p.y);
      const before = trail(sim);
      run(sim, SECOND, {}, NIGHT);
      expect(trail(sim)).toEqual(before);
      what();
      run(sim, SECOND, {}, NIGHT);
      p.light.on = false;
      const now = trail(sim);
      expect(now).toEqual(now[0] === before[0] ? before : [p.x, p.y]);
      return now[0] !== before[0];
    };
    expect(gives(() => makeNoise(sim, p.x, p.y, NOISE.walk, From.Step))).toBe(false);
    expect(gives(() => makeNoise(sim, p.x, p.y, NOISE.run, From.Step))).toBe(true);
    expect(gives(() => makeNoise(sim, p.x + 200, p.y, 400, From.Weapon))).toBe(false);
    expect(gives(() => makeNoise(sim, p.x + 12, p.y, 400, From.Weapon))).toBe(true);
    expect(gives(() => (p.light.on = p.light.dim = true))).toBe(false);
    p.light.dim = false;
    expect(gives(() => (p.light.on = true))).toBe(true);
    sneak(sim, (HOUSE.x + 4) * TILE - 60, (HOUSE.y + 3) * TILE);
    expect(gives(() => (p.light.on = true))).toBe(false);
  });

  it('run after what he has thrown', () => {
    const sim = abroad(5);
    const { player: p, shots: flying } = sim.s;
    const before = trail(sim);
    const falls = (kind: Shot['kind']): number[] => {
      const [x, y] = [p.x + 140, p.y];
      flying.push({ kind, x, y, z: 1, px: x, py: y, vx: 0, vy: 0, vz: 0, t: 5, damage: 0, from: 0 });
      run(sim, SECOND, {}, [...NIGHT, shots]);
      return trail(sim);
    };
    sneak(sim, p.x, p.y + 80);
    expect(falls('acid')).toEqual(before);
    for (const kind of ['flare', 'clock', 'molotov', 'pipebomb'] as const) {
      sneak(sim, p.x, p.y + 80);
      expect(falls(kind)).toEqual([p.x + 140, p.y]);
    }
  });

  it('know the very place on the last night', () => {
    const sim = abroad(10);
    sneak(sim, sim.s.player.x, sim.s.player.y + 300);
    expect(quarry(sim.s)).toBe(sim.s.player);
    sim.s.day = 9;
    expect(quarry(sim.s)).toEqual({ x: sim.s.player.x, y: sim.s.player.y - 300 });
  });
});
