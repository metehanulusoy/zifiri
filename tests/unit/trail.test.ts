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
import { SUBS, TILE, type World } from '../../src/world/grid.ts';
import { HOUSE, place, run, testWorld } from '../helpers.ts';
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
function abroad(day: number, world?: World): Sim {
  const sim = dusk(day, {}, world);
  sim.s.t = NIGHT_START;
  sim.s.player.light.on = false;
  sim.s.player.crouch = true;
  sim.s.base.bed = place(sim, 'bed', HOUSE.x + 3, HOUSE.y + 3).id;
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

/** Something the player has thrown comes down so many pixels east of him. */
function falls(sim: Sim, kind: Shot['kind'], far: number): void {
  const { player: p, shots: flying } = sim.s;
  const [x, y] = [p.x + far, p.y];
  flying.push({ kind, x, y, z: 1, px: x, py: y, vx: 0, vy: 0, vz: 0, t: 5, damage: 0, from: 0 });
  run(sim, SECOND, {}, [...NIGHT, shots]);
}

/**
 * Three waves come, and the fourth has not set out yet: who hunts, and who of them has been at the trail? Those who
 * found the base empty and turned round there come later and are not counted.
 */
function pursuit(sim: Sim, x: number, y: number): { all: Set<number>; there: Set<number> } {
  const { player: p, base, night } = sim.s;
  const all = new Set<number>();
  const there = new Set<number>();
  const late = new Set<number>();
  const end = NIGHT_START + (night.waves[3].at - WAVES.early - 2) * SECOND;
  while (sim.s.t < end) {
    run(sim, 1, {}, WALKING);
    for (const i of hunters(sim)) {
      if (!all.has(i) && away(sim, i, base.x, base.y) < 200) late.add(i);
      if (late.has(i)) continue;
      all.add(i);
      if (away(sim, i, x, y) < WAVES.search) there.add(i);
      expect(away(sim, i, p.x, p.y)).toBeGreaterThan(150);
    }
  }
  return { all, there };
}

describe('the hunters of the night', () => {
  it('go where the player gave himself away, not where he hides', () => {
    const sim = abroad(5);
    const { s } = sim;
    const { x, y } = s.player;
    sneak(sim, x + 100, y + 640);
    const { all, there } = pursuit(sim, x, y);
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
    // Nobody sees a lamp in a house. At home they would know where he is, so he lives somewhere else now.
    Object.assign(sim.s.base, { x: 3000, y: 3000 });
    sneak(sim, (HOUSE.x + 4) * TILE - 60, (HOUSE.y + 3) * TILE);
    expect(gives(() => (p.light.on = true))).toBe(false);
  });

  it('run after what he has thrown', () => {
    const sim = abroad(5);
    const { player: p } = sim.s;
    const before = trail(sim);
    sneak(sim, p.x, p.y + 80);
    falls(sim, 'acid', 140);
    expect(trail(sim)).toEqual(before);
    for (const kind of ['flare', 'clock', 'molotov', 'pipebomb'] as const) {
      sneak(sim, p.x, p.y + 80);
      falls(sim, kind, 140);
      expect(trail(sim)).toEqual([p.x + 140, p.y]);
    }
  });

  it('look on the shore for what has fallen into the lake, and give up there like anywhere else', () => {
    const w = testWorld();
    // Two tiles east of the player. The flare lies further out than anybody looks around.
    for (let y = 105 * 2; y < 140 * 2; y++) w.solid.fill(1, y * SUBS + 162 * 2, y * SUBS + 190 * 2);
    const sim = abroad(5, w);
    const { s } = sim;
    falls(sim, 'flare', 170);
    const [x, y] = trail(sim);
    sneak(sim, s.player.x, s.player.y + 700);
    const seen = pursuit(sim, x, y);
    expect(seen.all.size).toBeGreaterThan(5);
    expect(seen.there.size).toBe(seen.all.size);
    expect([...seen.there].some(i => (s.zombies.flags[i] & ZFlag.Hunter) === 0)).toBe(true);
  });

  it('come from the base as well, once it holds nobody and nothing', () => {
    const sim = dusk(5);
    const { s } = sim;
    s.t = NIGHT_START;
    s.player.light.on = false;
    // Near enough that the whole wave goes for the bed. He has not moved since it grew dark.
    sneak(sim, s.base.x + 330, s.base.y);
    const bed = place(sim, 'bed', HOUSE.x + 3, HOUSE.y + 3);
    s.base.bed = bed.id;
    run(sim, 1, {}, WALKING);
    expect(hunters(sim)).toHaveLength(0);
    sneak(sim, s.player.x, s.player.y + 700);
    const [x, y] = trail(sim);
    const been = new Set<number>();
    const end = NIGHT_START + s.night.waves[2].at * SECOND;
    while (s.t < end) {
      run(sim, 1, {}, WALKING);
      for (const i of hunters(sim)) if (away(sim, i, x, y) < WAVES.search) been.add(i);
    }
    expect(s.structures[bed.id]).toBeNull();
    expect(been.size).toBeGreaterThan(5);
  });

  it('know where he is as long as he is at home', () => {
    const sim = abroad(5);
    const { s } = sim;
    const before = trail(sim);
    sneak(sim, s.base.x + 260, s.base.y - 200);
    run(sim, SECOND, {}, NIGHT);
    const home = [s.player.x, s.player.y];
    expect(trail(sim)).not.toEqual(before);
    expect(trail(sim)).toEqual(home);
    sneak(sim, s.base.x + 260, s.base.y - 500);
    run(sim, SECOND, {}, NIGHT);
    expect(trail(sim)).toEqual(home);
  });

  it('do not go to the bed first when there is none any more', () => {
    /** How many of the first wave are closer to the bed than to the player after so many seconds. */
    const atBed = (stands: boolean): number => {
      const sim = dusk(5);
      const { s } = sim;
      s.t = NIGHT_START;
      s.player.light.on = false;
      s.player.crouch = true;
      sneak(sim, s.base.x + 330, s.base.y);
      const bed = place(sim, 'bed', HOUSE.x + 3, HOUSE.y + 3);
      s.base.bed = bed.id;
      if (!stands) {
        s.structures[bed.id] = null;
        s.base.bed = -1;
      }
      run(sim, 1, {}, WALKING);
      const goal = quarry(s);
      run(sim, (s.night.waves[0].at + 22) * SECOND, {}, WALKING);
      const { zombies: z } = s;
      let n = 0;
      for (let i = 0; i < z.n; i++)
        if (z.alive[i] === 1 && away(sim, i, s.base.x, s.base.y) < away(sim, i, goal.x, goal.y)) n++;
      return n;
    };
    expect(atBed(true)).toBeGreaterThan(3);
    expect(atBed(false)).toBe(0);
  });

  it('know the very place on the last night', () => {
    const sim = abroad(10);
    sneak(sim, sim.s.player.x, sim.s.player.y + 300);
    expect(quarry(sim.s)).toBe(sim.s.player);
    sim.s.day = 9;
    expect(quarry(sim.s)).toEqual({ x: sim.s.player.x, y: sim.s.player.y - 300 });
  });
});
