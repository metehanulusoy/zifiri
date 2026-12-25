import { describe, expect, it } from 'vitest';
import { WAVES } from '../../src/data/nights.ts';
import { POPULATION } from '../../src/data/regions.ts';
import { clock } from '../../src/sim/clock.ts';
import { fields } from '../../src/sim/fields.ts';
import { population } from '../../src/sim/population.ts';
import type { Sim } from '../../src/sim/sim.ts';
import { countAlive, OFFSCREEN, spawnZombie } from '../../src/sim/spawn.ts';
import { ZFlag, ZState } from '../../src/sim/state.ts';
import { dayLength, NIGHT_START } from '../../src/sim/time.ts';
import { waves } from '../../src/sim/waves.ts';
import { zombies } from '../../src/sim/zombies.ts';
import { TILE, type World } from '../../src/world/grid.ts';
import { run, testSim, testWorld } from '../helpers.ts';
import { dusk, NIGHT } from './night-kit.ts';

/** Region of the test house and the meadow around it. */
const HOUSES = 3;
const MARKET = 2;

/** Beds for a quarter in a square of eighteen tiles. */
function beds(w: World, region: number, tile: number): void {
  for (let k = 0; k < 36; k++)
    w.spots.push({
      kind: 'nest',
      x: (tile + (k % 6) * 3) * TILE,
      y: (tile + Math.floor(k / 6) * 3) * TILE,
      region,
      building: 0,
      n: 0,
      angle: 0,
    });
}

/** The test meadow with beds for its quarter in the north-west, far from the player. */
function quarter(systems = [clock, population]): Sim {
  const w = testWorld();
  beds(w, HOUSES, 64);
  return testSim({}, systems, w);
}

function tally(sim: Sim, id = HOUSES): { all: number; asleep: number } {
  const { zombies: z } = sim.s;
  let all = 0;
  let asleep = 0;
  for (let i = 0; i < z.n; i++) {
    if (z.alive[i] === 0 || z.region[i] !== id) continue;
    all++;
    if (z.state[i] === ZState.Sleep) asleep++;
  }
  return { all, asleep };
}

describe('the people of a quarter', () => {
  it('get up at nightfall and go back to bed at dawn, also around the player', () => {
    const SYSTEMS = [clock, population];
    const sim = quarter(SYSTEMS);
    const { s } = sim;
    run(sim, 30, {}, SYSTEMS);
    expect(s.regions[HOUSES].live).toBe(true);
    expect(tally(sim)).toEqual({ all: 12, asleep: 8 });
    s.t = NIGHT_START;
    run(sim, dayLength(s) - NIGHT_START - 60, {}, SYSTEMS);
    expect(tally(sim)).toEqual({ all: 12, asleep: 0 });
    run(sim, 120, {}, SYSTEMS);
    expect(s.day).toBe(2);
    expect(tally(sim)).toEqual({ all: 12, asleep: 8 });
  });

  it("are as many as the crowds of the mode of one's own, and never more than the machine can show", () => {
    const all = (count: number, cap = 300): number[] => {
      const sim = quarter();
      const { s } = sim;
      s.custom.count = count;
      s.cap = cap;
      population.init!(sim, true);
      run(sim, 30, {}, [clock, population]);
      const { asleep, awake } = s.regions[HOUSES];
      return [tally(sim).all, asleep + awake];
    };
    expect([0.4, 1, 2].map(n => all(n)[0])).toEqual([5, 12, 24]);
    expect(all(2)[1]).toBe(0);
    const small = all(2, 15);
    expect(small[0]).toBeLessThanOrEqual(15);
    expect(small[0] + small[1]).toBe(24);
  });

  it('stay as they are at dawn while the player could watch them', () => {
    const SYSTEMS = [clock, population];
    const sim = quarter(SYSTEMS);
    const { s } = sim;
    s.t = dayLength(s) - 40;
    run(sim, 30, {}, SYSTEMS);
    const near = spawnZombie(sim, s.player.x + 200, s.player.y, 'walker', ZState.Wander, 0, HOUSES);
    run(sim, 60, {}, SYSTEMS);
    expect(s.day).toBe(2);
    expect(s.zombies.alive[near]).toBe(1);
    expect(s.zombies.state[near]).toBe(ZState.Wander);
    expect(s.zombies.x[near]).toBe(s.player.x + 200);
  });
});

describe('the slider for the number of zombies', () => {
  const SYSTEMS = [clock, population];
  const both = [HOUSES, MARKET];

  /** The player in the north-west, with the houses in reach and the market far away. */
  function crowd(count: number, cap = 300): Sim {
    const w = testWorld();
    beds(w, HOUSES, 64);
    w.areas.push({ id: MARKET, key: 'market', x: 200, y: 200, w: 40, l: 40 });
    beds(w, MARKET, 210);
    const sim = testSim({ mode: 'custom', custom: { count, speed: 1, loot: 1, night: 1 }, cap }, SYSTEMS, w);
    sim.s.player.x = sim.s.player.y = 30 * TILE;
    run(sim, 30, {}, SYSTEMS);
    return sim;
  }

  it('counts by day as well', () => {
    expect([0.4, 1, 2].map(n => tally(crowd(n)).all)).toEqual([5, 12, 24]);
  });

  it('leaves a wave its room in the fullest town, and every quarter in reach the same share', () => {
    const room = 200 * POPULATION.most;
    const sim = crowd(20, 200);
    const { player: p, regions } = sim.s;
    const shown = (): number[] => both.map(id => tally(sim, id).all);
    const total = (): number[] => both.map((id, k) => shown()[k] + regions[id].asleep + regions[id].awake);
    expect(total()).toEqual([240, 240]);
    expect(Math.abs(shown()[0] - room)).toBeLessThan(3);
    p.x = p.y = 170 * TILE;
    run(sim, 30, {}, SYSTEMS);
    // The houses, which had the stage for themselves, have given back half of it.
    for (const n of shown()) expect(Math.abs(n - room / 2)).toBeLessThan(3);
    expect(total()).toEqual([240, 240]);
  });
});

describe('a stage full of the horde', () => {
  it('takes no more than its limit; the rest of a quarter waits as a number', () => {
    const SYSTEMS = [clock, population];
    const sim = quarter(SYSTEMS);
    const { s } = sim;
    s.cap = 40;
    for (let k = 0; k < 35; k++)
      spawnZombie(sim, (100 + k) * TILE, 150 * TILE, 'walker', ZState.Wander, ZFlag.Wave);
    run(sim, 30, {}, SYSTEMS);
    const { asleep, awake, live } = s.regions[HOUSES];
    expect([live, countAlive(sim), tally(sim).all, asleep + awake]).toEqual([true, 40, 5, 7]);
  });
});

describe('people without a quarter', () => {
  const SYSTEMS = [clock, population];

  /** The player in the north-west corner: the houses are close enough to live, the market far away is not. */
  function twoQuarters(): Sim {
    const w = testWorld();
    w.areas.push({ id: MARKET, key: 'market', x: 200, y: 200, w: 40, l: 40 });
    const sim = testSim({}, SYSTEMS, w);
    sim.s.player.x = sim.s.player.y = 30 * TILE;
    run(sim, 30, {}, SYSTEMS);
    return sim;
  }

  it('join the nearest one that exists as a number, once the player is far and has forgotten them', () => {
    const sim = twoQuarters();
    const { regions, zombies: z } = sim.s;
    expect([regions[HOUSES].live, regions[MARKET].live]).toEqual([true, false]);
    const before = regions[MARKET].awake;
    const stray = spawnZombie(sim, 150 * TILE, 150 * TILE, 'walker');
    const sent = spawnZombie(sim, 151 * TILE, 150 * TILE, 'walker');
    const close = spawnZombie(sim, 80 * TILE, 40 * TILE, 'walker');
    const known = spawnZombie(sim, 152 * TILE, 150 * TILE, 'walker', ZState.Wander, ZFlag.Old);
    z.lost[stray] = z.lost[close] = z.lost[known] = POPULATION.forgotten;
    run(sim, 30, {}, SYSTEMS);
    expect([stray, sent, close, known].map(i => z.alive[i])).toEqual([0, 1, 1, 1]);
    expect(regions[MARKET].awake).toBe(before + 1);
  });

  it('join one at the next dawn, however near the player is', () => {
    const sim = twoQuarters();
    const { s } = sim;
    const i = spawnZombie(sim, 60 * TILE, 40 * TILE, 'walker');
    s.t = dayLength(s) - 1;
    run(sim, 2, {}, SYSTEMS);
    expect(s.day).toBe(2);
    expect(s.zombies.alive[i]).toBe(0);
  });

  it('leave the stage when a wave finds it full, but not before the eyes of the player and not out of a fight', () => {
    const sim = dusk(5);
    const { s } = sim;
    const { zombies: z, player: p } = s;
    s.cap = 60;
    const put = (d: number, state: number): number => spawnZombie(sim, p.x + d, p.y - 300, 'walker', state);
    for (let k = 0; k < 57; k++) put(500 + k * 6, ZState.Wander);
    const seen = put(100, ZState.Wander);
    const busy = [put(600, ZState.Chase), put(600, ZState.Attack)];
    run(sim, 30 + 2 * 60, {}, NIGHT);
    expect(s.night.queue).toHaveLength(0);
    expect(s.night.spawned).toBeGreaterThan(5);
    let alive = 0;
    for (let i = 0; i < z.n; i++) alive += z.alive[i];
    expect(alive).toBe(60);
    for (const i of [seen, ...busy]) expect(z.flags[i] & ZFlag.Wave).toBe(0);
    expect([seen, ...busy].map(i => z.alive[i])).toEqual([1, 1, 1]);
    expect(s.regions[HOUSES].awake).toBe(s.night.spawned);
  });
});

describe('the rest of the horde at dawn', () => {
  const SYSTEMS = [clock, fields, zombies, waves];

  function morning(at: [number, number][]): Sim {
    const sim = testSim({}, SYSTEMS);
    const { s } = sim;
    s.player.x = s.player.y = 20 * TILE;
    s.t = dayLength(s) - 1;
    for (const [x, y] of at) spawnZombie(sim, x * TILE, y * TILE, 'walker', ZState.Wander, ZFlag.Wave);
    run(sim, 2, {}, SYSTEMS);
    return sim;
  }

  it('walks to the nearest quarter and lies down there', () => {
    const sim = morning([
      [100, 130],
      [140, 100],
      [125, 90],
    ]);
    const { zombies: z } = sim.s;
    for (let i = 0; i < 3; i++) expect(z.flags[i] & ZFlag.Migrating).not.toBe(0);
    run(sim, 60 * WAVES.wayHome, {}, SYSTEMS);
    for (let i = 0; i < 3; i++) {
      expect(z.region[i]).toBe(HOUSES);
      expect(z.state[i]).toBe(ZState.Sleep);
      expect(Math.hypot(z.x[i] - 120 * TILE, z.y[i] - 120 * TILE)).toBeLessThan(80);
    }
  });

  it('lies down where it has got to when a wall keeps it from going on', () => {
    // Inside the test house, behind a closed door.
    const sim = morning([[106, 101.5]]);
    run(sim, 60 * (WAVES.wayHome - 5), {}, SYSTEMS);
    expect(sim.s.zombies.state[0]).toBe(ZState.Wander);
    run(sim, 60 * 6, {}, SYSTEMS);
    expect(sim.s.zombies.state[0]).toBe(ZState.Sleep);
  });

  it('does not lie down before the eyes of the player', () => {
    const sim = morning([[124, 118]]);
    const { player: p, zombies: z } = sim.s;
    p.x = 120 * TILE - OFFSCREEN + 60;
    p.y = 120 * TILE;
    run(sim, 60 * WAVES.wayHome, {}, SYSTEMS);
    expect(z.state[0]).toBe(ZState.Wander);
    expect(z.flags[0] & ZFlag.Migrating).toBe(0);
  });
});
