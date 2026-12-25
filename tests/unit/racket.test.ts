import { describe, expect, it } from 'vitest';
import { THROWN } from '../../src/data/weapons.ts';
import { BUILD, STRUCTURES } from '../../src/data/structures.ts';
import { SPECIAL, ZOMBIES } from '../../src/data/zombies.ts';
import { Ev } from '../../src/sim/bus.ts';
import { fields } from '../../src/sim/fields.ts';
import { hurtStructure } from '../../src/sim/hurt.ts';
import { From, makeNoise, noise } from '../../src/sim/noise.ts';
import { power } from '../../src/sim/power.ts';
import { addPatch, shots } from '../../src/sim/shots.ts';
import type { Sim } from '../../src/sim/sim.ts';
import { spawnZombie } from '../../src/sim/spawn.ts';
import { ZFlag, ZState, type Structure } from '../../src/sim/state.ts';
import { NIGHT_START } from '../../src/sim/time.ts';
import { addVehicle } from '../../src/sim/vehicle.ts';
import { zombies } from '../../src/sim/zombies.ts';
import { TILE } from '../../src/world/grid.ts';
import { place, run, testSim } from '../helpers.ts';

const ONLY = [noise, fields, power, shots, zombies];
const at = (tile: number): number => (tile + 0.5) * TILE;
const go = (sim: Sim, seconds: number): void => run(sim, seconds * 60, {}, ONLY);

/** A dark meadow, far from the player, with some of them strolling around one place. */
function crowd(tx: number, ty: number, n: number): Sim {
  const sim = testSim({}, ONLY);
  sim.s.t = NIGHT_START + 600;
  sim.s.player.x = sim.s.player.px = at(150);
  sim.s.player.y = sim.s.player.py = at(150);
  for (let k = 0; k < n; k++)
    spawnZombie(sim, at(tx) + Math.cos(k) * 70, at(ty) + Math.sin(k) * 70, 'walker', ZState.Wander);
  return sim;
}

const engine = (sim: Sim, more: Partial<Structure> = {}): Structure =>
  place(sim, 'generator', 96, 112, 0, { fuel: BUILD.generatorTank, ...more });

describe('whoever has come for a noise', () => {
  it('beats the generator until it stalls, and then goes his way', () => {
    const sim = crowd(96, 112, 12);
    const st = engine(sim);
    const half = STRUCTURES.generator.hp * BUILD.stallsAt;
    go(sim, 8);
    expect(st.hp).toBeLessThan(STRUCTURES.generator.hp);
    expect(sim.s.news.map(n => n.key)).toEqual(['say.beaten']);
    go(sim, 40);
    expect(st.on).toBe(false);
    expect(sim.s.news.at(-1)!.key).toBe('say.stalled');
    // One of three may have had his arm up already.
    expect(st.hp).toBeGreaterThan(half - ZOMBIES.walker.breaks * 4);
    const { hp } = st;
    go(sim, 20);
    expect(st.hp).toBe(hp);
    const { zombies: z } = sim.s;
    for (let i = 0; i < z.n; i++) expect(z.state[i]).toBe(ZState.Wander);
  });

  it('stalls once at half its strength, however hard the game', () => {
    const half = STRUCTURES.generator.hp * BUILD.stallsAt;
    for (const difficulty of ['easy', 'normal', 'hard', 'nightmare'] as const)
      for (let k = 0; k < 12; k++) {
        const sim = testSim({ difficulty }, ONLY);
        const st = engine(sim, { hp: STRUCTURES.generator.hp - k / 2 });
        const beat = (): void => {
          run(sim, 6, {}, ONLY);
          hurtStructure(sim, st, ZOMBIES.walker.breaks);
          run(sim, 1, {}, ONLY);
        };
        while (st.on && st.hp > 0) beat();
        expect(st.hp, `${difficulty} ${k}`).toBeGreaterThan(half - ZOMBIES.walker.breaks * 2);
        // Started again without a repair it goes on until it breaks.
        st.on = true;
        beat();
        expect(st.on, `${difficulty} ${k}, started again`).toBe(true);
      }
  });

  it('is never the horde of the night, which knows where it is going', () => {
    const sim = crowd(96, 112, 12);
    const { zombies: z, base } = sim.s;
    const away = (): number[] => [...z.x.subarray(0, z.n)].map((x, i) => Math.hypot(x - base.x, z.y[i] - base.y));
    z.flags.fill(ZFlag.Wave, 0, z.n);
    const before = away();
    const st = engine(sim);
    go(sim, 12);
    expect(st.powered).toBe(true);
    expect(st.hp).toBe(STRUCTURES.generator.hp);
    // They are at the house, or on their way to it.
    expect(away().filter((d, i) => d < Math.max(90, before[i] - 100))).toHaveLength(z.n);
  });

  it('lets the player know what he has smashed', () => {
    const sim = testSim({}, ONLY);
    const lamps = [100, 102, 104].map(x => place(sim, 'projector', x, 112));
    const told = (): string[] => sim.s.news.map(n => n.key);
    for (const st of [engine(sim), ...lamps, place(sim, 'turret', 108, 112), place(sim, 'campfire', 110, 112)])
      hurtStructure(sim, st, 999);
    run(sim, 1, {}, ONLY);
    expect(told()).toEqual(['say.lost.generator', 'say.lost.projector', 'say.lost.turret']);
  });

  it('leaves a cold generator alone', () => {
    const sim = crowd(96, 112, 12);
    const st = engine(sim, { on: false });
    makeNoise(sim, at(93), at(112), 200, From.Weapon);
    go(sim, 30);
    expect(st.hp).toBe(STRUCTURES.generator.hp);
  });

  it('puts out the light that burns there', () => {
    const sim = crowd(96, 112, 4);
    const st = place(sim, 'campfire', 97, 112, 0, { fuel: 1 });
    makeNoise(sim, at(96), at(112), 200, From.Weapon);
    go(sim, 30);
    expect(sim.s.structures[st.id]).toBeNull();
  });

  it('treads on the alarm clock', () => {
    const lasts = (n: number): number => {
      const sim = crowd(96, 112, n);
      addPatch(sim, 'clock', at(96), at(112), 4, THROWN.clock.time);
      let k = 0;
      for (; sim.s.patches.length > 0; k++) run(sim, 1, {}, ONLY);
      return k / 60;
    };
    expect(lasts(0)).toBeCloseTo(THROWN.clock.time, 1);
    expect(lasts(8)).toBeLessThan(THROWN.clock.time - 1);
  });

  it('takes the horn out on the truck, for a while', () => {
    const sim = crowd(96, 112, 8);
    const v = addVehicle(sim, 'truck', at(96), at(112), 0);
    const { hp } = v;
    go(sim, 10);
    expect(v.hp).toBe(hp);
    sim.bus.emit(Ev.Horn, v.x, v.y, 0);
    makeNoise(sim, v.x, v.y, 800, From.Lure);
    go(sim, SPECIAL.hornGrudge + 1);
    expect(v.hp).toBeLessThan(hp - ZOMBIES.walker.breaks * 2);
    const after = v.hp;
    go(sim, 20);
    expect(v.hp).toBe(after);
  });
});
