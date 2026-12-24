import { describe, expect, it } from 'vitest';
import { DAY } from '../../src/data/game.ts';
import { HEAT } from '../../src/data/player.ts';
import { BUILD } from '../../src/data/structures.ts';
import { DIRECTOR, ZOMBIES, ZOMBIE_KINDS } from '../../src/data/zombies.ts';
import { TILE } from '../../src/world/grid.ts';
import { clock } from '../../src/sim/clock.ts';
import { director, Tempo } from '../../src/sim/director.ts';
import { fields } from '../../src/sim/fields.ts';
import { addHeat, heatCell, noise } from '../../src/sim/noise.ts';
import { spawnZombie } from '../../src/sim/spawn.ts';
import { NIGHT_START } from '../../src/sim/time.ts';
import { traps } from '../../src/sim/traps.ts';
import { zombies } from '../../src/sim/zombies.ts';
import type { Sim } from '../../src/sim/sim.ts';
import { place, run, testSim } from '../helpers.ts';

describe('director', () => {
  const OUT = [clock, fields, zombies, noise, director];
  const out = (day = 4, seed = 1): Sim => {
    const sim = testSim({ seed }, OUT);
    const { s } = sim;
    s.day = day;
    s.t = DAY.dawn + 100;
    s.base.x = s.base.y = 40 * TILE;
    sim.debug.god = true;
    s.player.x = s.player.px = 150 * TILE;
    s.player.y = s.player.py = 85 * TILE;
    return sim;
  };

  it('never sends a new group while it rests, peaks or fades', () => {
    let groups = 0;
    for (const seed of [1, 2]) {
      const sim = out(4, seed);
      let n = 0;
      let calm = 0;
      for (let k = 0; k < 240 * 60; k++) {
        const before = sim.s.director.phase;
        run(sim, 1, {}, OUT);
        const { zombies: z } = sim.s;
        if (z.n > n) {
          groups++;
          expect(before).toBe(Tempo.Rise);
          for (; n < z.n; n++)
            expect(Math.hypot(z.x[n] - sim.s.player.x, z.y[n] - sim.s.player.y)).toBeGreaterThan(320);
        }
        // Whoever arrived is shot after a while, so the tension can fall again.
        if (sim.s.director.phase === Tempo.Fade && k % 120 === 0) for (let i = 0; i < z.n; i++) z.alive[i] = 0;
        if (sim.s.director.phase === Tempo.Rest) calm++;
      }
      expect(calm).toBeGreaterThan(DIRECTOR.rest[0] * 60);
    }
    expect(groups).toBeGreaterThan(3);
  });

  it('answers a hot quarter with a horde, slow in the first days and with a screamer later', () => {
    for (const day of [1, 3]) {
      const sim = out(day);
      sim.s.director.t = 60;
      const x = 150 * TILE;
      const y = 95 * TILE;
      addHeat(sim, x, y, HEAT.full);
      run(sim, 5, {}, OUT);
      expect(sim.s.heat[heatCell(x, y)]).toBeLessThan(0);
      run(sim, 9 * 60, {}, OUT);
      const { zombies: z } = sim.s;
      const kinds = Array.from({ length: z.n }, (_, i) => ZOMBIE_KINDS[z.kind[i]]);
      expect(kinds.length).toBeGreaterThanOrEqual(5);
      expect(kinds.includes('screamer')).toBe(day === 3);
      if (day === 1) expect(kinds.every(k => k === 'walker')).toBe(true);
    }
  });
});

describe('traps', () => {
  const only = [traps];
  const setup = (): Sim => {
    const sim = testSim({}, only);
    sim.s.t = NIGHT_START + 600;
    return sim;
  };

  it('wire hurts and wears', () => {
    const sim = setup();
    const wire = place(sim, 'barbed', 150, 80);
    const i = spawnZombie(sim, 150.5 * TILE, 80.5 * TILE, 'armored');
    run(sim, 60, {}, only);
    expect(140 - sim.s.zombies.hp[i]).toBeCloseTo(BUILD.barbedDamage, 0);
    expect(200 - wire.hp).toBeCloseTo(BUILD.barbedWear, 0);
  });

  it('a pit is good for eight falls', () => {
    const sim = setup();
    place(sim, 'spikes', 150, 80);
    let dead = 0;
    for (let k = 0; k < 12; k++) {
      const i = spawnZombie(sim, 150.5 * TILE, 80.5 * TILE, 'walker');
      run(sim, 90, {}, only);
      if (sim.s.zombies.alive[i] === 0) dead++;
      sim.s.zombies.alive[i] = 0;
    }
    expect(dead).toBe(8);
  });

  it('a fence bites only with power', () => {
    for (const powered of [false, true]) {
      const sim = setup();
      place(sim, 'electricFence', 150, 80, 0, { powered });
      const i = spawnZombie(sim, 150.5 * TILE, 80 * TILE + 6, 'giant');
      run(sim, 60, {}, only);
      expect(ZOMBIES.giant.hp - sim.s.zombies.hp[i] > 10).toBe(powered);
    }
  });

  it('a turret is blind without light and empty without nails', () => {
    const left = (lit: boolean, fuel: number): number => {
      const sim = setup();
      const gun = place(sim, 'turret', 150, 80, 0, { powered: true, fuel });
      if (lit) place(sim, 'projector', 148, 80, 0, { powered: true, on: true, angle: 0 });
      const i = spawnZombie(sim, 156 * TILE, 80.5 * TILE, 'giant');
      run(sim, 120, {}, only);
      expect(gun.fuel).toBeLessThanOrEqual(fuel);
      return ZOMBIES.giant.hp - sim.s.zombies.hp[i];
    };
    expect(left(false, 160)).toBe(0);
    expect(left(true, 0)).toBe(0);
    expect(left(true, 160)).toBeGreaterThan(BUILD.turretDamage * 1.6);
  });
});
