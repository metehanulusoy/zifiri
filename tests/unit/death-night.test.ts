import { describe, expect, it } from 'vitest';
import { WAKE } from '../../src/data/player.ts';
import { STRUCTURES } from '../../src/data/structures.ts';
import { clock } from '../../src/sim/clock.ts';
import { death } from '../../src/sim/death.ts';
import { fields } from '../../src/sim/fields.ts';
import { hurtPlayer } from '../../src/sim/hurt.ts';
import { equip, loadoutFor } from '../../src/sim/kit.ts';
import type { Sim } from '../../src/sim/sim.ts';
import { NIGHT_START } from '../../src/sim/time.ts';
import { restOfNight, waves } from '../../src/sim/waves.ts';
import { order, place, run, testSim } from '../helpers.ts';

const ONLY = [clock, fields, waves, death];

/** Dies soon after nightfall and wakes at dawn. Returns the damage that was left for the house. */
function sleepThrough(sim: Sim): number {
  const { s } = sim;
  s.t = NIGHT_START + 120;
  run(sim, 2, {}, ONLY);
  hurtPlayer(sim, 999, 1, 0, 0);
  run(sim, 150, {}, ONLY);
  const harm = restOfNight(s) * WAKE.nightHarm;
  order(sim, { type: 'wake' }, ONLY);
  expect(s.player.mode).toBe('free');
  return harm;
}

const standing = (sim: Sim): string[] => sim.s.structures.map(st => (st ? `${st.kind} ${Math.round(st.hp)}` : ''));

describe('a night the player does not live to see the end of', () => {
  it('breaks through the walls and leaves the lamps in the yard alone', () => {
    const sim = testSim({ day: 6 }, ONLY);
    place(sim, 'projector', 101, 109);
    place(sim, 'generator', 102, 101);
    place(sim, 'turret', 105, 109);
    place(sim, 'garden', 106, 110);
    const first = place(sim, 'reinforced', 103, 106, 0, { hp: 500 });
    const next = place(sim, 'steelWall', 105, 106);
    const before = standing(sim);
    const harm = sleepThrough(sim);
    expect(harm).toBeGreaterThan(500);
    expect(harm).toBeLessThan(500 + STRUCTURES.steelWall.hp);
    expect(standing(sim).slice(0, 4)).toEqual(before.slice(0, 4));
    expect(sim.s.structures[first.id]).toBeNull();
    expect(next.hp).toBeCloseTo(STRUCTURES.steelWall.hp - (harm - 500), 5);
  });

  it.each([1, 4, 6, 8])(
    'costs a full base on day %i its weakest walls and nothing that stands behind them',
    day => {
      const sim = testSim({ day }, ONLY);
      equip(sim, day);
      place(sim, 'garden', 98, 98);
      place(sim, 'rainCatcher', 98, 100);
      place(sim, 'workbench', 101, 102);
      // The house on the meadow has three openings, the station nine: one wall more, or a red night runs out of them.
      const { wall, wallKind } = loadoutFor(day);
      place(sim, wallKind, 98, 104, 0, { hp: wall });
      const { structures } = sim.s;
      const before = structures.map(st => st && { ...st });
      const harm = sleepThrough(sim);
      const lost = before.map((st, k) => (st ? st.hp - (structures[k]?.hp ?? 0) : 0));
      const walls = before.flatMap((st, k) => (st && STRUCTURES[st.kind].place === 'edge' ? [k] : []));
      expect(walls.length).toBeGreaterThan(2);
      const sum = (list: number[]): number => list.reduce((n, k) => n + lost[k], 0);
      // Every blow lands on a wall, and there are walls left.
      expect(harm).toBeGreaterThan(0);
      expect(sum(walls)).toBeCloseTo(harm, 5);
      expect(sum([...lost.keys()])).toBeCloseTo(harm, 5);
      const left = Math.min(...walls.filter(k => lost[k] === 0).map(k => before[k]!.hp));
      for (const k of walls) if (lost[k] > 0) expect(before[k]!.hp).toBeLessThanOrEqual(left);
    },
  );

  it('gets at lamps, wire and engines only when no wall is left, and never at the bed and the chest', () => {
    const sim = testSim({ day: 6 }, ONLY);
    const chest = place(sim, 'chest', 101, 102, 0, { hp: 10 });
    const bed = place(sim, 'bed', 102, 102, 0, { hp: 10 });
    const wire = place(sim, 'barbed', 103, 106, 0, { hp: 90 });
    const lamp = place(sim, 'projector', 101, 109, 0, { hp: 100 });
    const engine = place(sim, 'generator', 102, 109);
    const turret = place(sim, 'turret', 105, 109);
    const wall = place(sim, 'reinforced', 103, 106, 0, { hp: 600 });
    const harm = sleepThrough(sim);
    // The wall first, although it is the strongest of all, then the others from the weakest on.
    let left = harm - 600;
    expect(left).toBeGreaterThan(90 + 100);
    expect(sim.s.structures[wall.id]).toBeNull();
    for (const [st, hp] of [
      [wire, 90],
      [lamp, 100],
      [turret, 250],
      [engine, 300],
    ] as const) {
      const d = Math.min(left, hp);
      left -= d;
      if (d === hp) expect(sim.s.structures[st.id]).toBeNull();
      else expect(st.hp).toBeCloseTo(hp - d, 5);
    }
    expect([chest.hp, bed.hp]).toEqual([10, 10]);
  });

  it('does not reach what was built far from the base', () => {
    const sim = testSim({ day: 6 }, ONLY);
    const far = place(sim, 'barricade', 150, 150);
    const near = place(sim, 'steelWall', 103, 106);
    sleepThrough(sim);
    expect(far.hp).toBe(STRUCTURES.barricade.hp);
    expect(near.hp).toBeLessThan(STRUCTURES.steelWall.hp);
  });
});
