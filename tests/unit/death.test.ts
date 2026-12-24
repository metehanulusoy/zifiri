import { describe, expect, it } from 'vitest';
import { DAY } from '../../src/data/game.ts';
import { WAKE } from '../../src/data/player.ts';
import { makeStack } from '../../src/sim/bag.ts';
import { HitKind } from '../../src/sim/bus.ts';
import { clock } from '../../src/sim/clock.ts';
import { death } from '../../src/sim/death.ts';
import { fields } from '../../src/sim/fields.ts';
import { By, hurtPlayer, hurtZombie } from '../../src/sim/hurt.ts';
import { ZFlag } from '../../src/sim/state.ts';
import { clockMinutes, NIGHT_START, Part, partOf } from '../../src/sim/time.ts';
import { waves } from '../../src/sim/waves.ts';
import type { NewGame } from '../../src/sim/create.ts';
import type { Sim } from '../../src/sim/sim.ts';
import { order, place, run, testSim } from '../helpers.ts';

const ONLY = [clock, fields, waves, death];

function game(options: Partial<NewGame> = {}): Sim {
  const sim = testSim(options, ONLY);
  sim.s.player.slots[3] = makeStack('metal', 7);
  return sim;
}

function die(sim: Sim): void {
  hurtPlayer(sim, 999, 1, 0, 0);
  run(sim, 150, {}, ONLY);
}

describe('death', () => {
  it('by day costs two hours and leaves the bag on the old body', () => {
    const sim = game();
    const { s } = sim;
    s.t = DAY.dawn + 1000;
    die(sim);
    expect(s.player.mode).toBe('dead');
    expect(s.dialog?.kind).toBe('death');
    const before = clockMinutes(s);
    order(sim, { type: 'wake' }, ONLY);
    expect(s.player.mode).toBe('free');
    expect(s.player.hp).toBe(WAKE.hp);
    expect(clockMinutes(s) - before).toBeGreaterThan(90);
    expect(partOf(s.t)).toBe(Part.Day);
    expect(s.player.slots.filter(x => x).map(x => x!.id)).toEqual(['crowbar', 'bandage']);
    expect(s.relics).toHaveLength(1);
    expect(s.relics[0].slots[3]?.n).toBe(7);
  });

  it('gives everything back when the old body falls', () => {
    const sim = game();
    die(sim);
    order(sim, { type: 'wake' }, ONLY);
    const { zombie } = sim.s.relics[0];
    expect(sim.s.zombies.flags[zombie] & ZFlag.Old).toBeTruthy();
    hurtZombie(sim, zombie, 999, HitKind.Blow, 0, 0, By.Player);
    run(sim, 2, {}, ONLY);
    expect(sim.s.relics).toHaveLength(0);
    expect(sim.s.drops.find(d => d.stack.id === 'metal')?.stack.n).toBe(7);
  });

  it('never wakes anybody later than half past seven in the evening', () => {
    const sim = game();
    sim.s.t = DAY.dawn + DAY.day - 60;
    die(sim);
    order(sim, { type: 'wake' }, ONLY);
    expect(clockMinutes(sim.s)).toBeLessThanOrEqual(19 * 60 + 31);
  });

  it('at night the horde takes the rest of its time out on the walls', () => {
    const sim = game();
    const { s } = sim;
    s.day = 6;
    s.t = NIGHT_START + 120;
    const weak = place(sim, 'barricade', 101, 107);
    const strong = place(sim, 'steelWall', 104, 107);
    die(sim);
    order(sim, { type: 'wake' }, ONLY);
    run(sim, 3, {}, ONLY);
    expect(s.day).toBe(7);
    expect(partOf(s.t)).toBe(Part.Dawn);
    expect(s.structures[weak.id]).toBeNull();
    expect(strong.hp).toBeLessThan(2400);
  });

  it('ends the game with one life, and on the last night', () => {
    const once = game({ oneLife: true });
    die(once);
    expect(once.s.over).toBe('dead');
    const last = game();
    last.s.day = DAY.storyDays;
    last.s.t = NIGHT_START + 60;
    die(last);
    expect(last.s.over).toBe('dead');
  });

  it('remembers three bodies at most', () => {
    const sim = game();
    for (let k = 0; k < 5; k++) {
      die(sim);
      order(sim, { type: 'wake' }, ONLY);
    }
    expect(sim.s.relics).toHaveLength(WAKE.bodies);
    let old = 0;
    const { zombies: z } = sim.s;
    for (let i = 0; i < z.n; i++) if (z.alive[i] === 1 && z.flags[i] & ZFlag.Old) old++;
    expect(old).toBe(WAKE.bodies);
  });
});
