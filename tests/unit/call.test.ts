import { describe, expect, it } from 'vitest';
import { angleDiff } from '../../src/core/dmath.ts';
import { DAY } from '../../src/data/game.ts';
import { HEAT, NOISE } from '../../src/data/player.ts';
import { DIRECTOR } from '../../src/data/zombies.ts';
import { Ev } from '../../src/sim/bus.ts';
import { clock } from '../../src/sim/clock.ts';
import { openSim, sealState } from '../../src/sim/create.ts';
import { dangerAt, director } from '../../src/sim/director.ts';
import { fields } from '../../src/sim/fields.ts';
import { addHeat, From, heatCell, makeNoise, noise } from '../../src/sim/noise.ts';
import type { Sim, System } from '../../src/sim/sim.ts';
import { spawnZombie } from '../../src/sim/spawn.ts';
import { ZFlag, ZState } from '../../src/sim/state.ts';
import { zombies } from '../../src/sim/zombies.ts';
import { Edge, setEdge, Side, SUBS, type World } from '../../src/world/grid.ts';
import { run, testSim, testWorld } from '../helpers.ts';

const DAYTIME = [clock, fields, zombies, noise, director];
const SECOND = 60;
/** The middle of a hot cell on the open meadow, far away from the base. */
const SPOT = { x: 9.5 * HEAT.cell, y: 5.5 * HEAT.cell };

function hot(seed: number, world: World = testWorld(), systems: readonly System[] = DAYTIME): Sim {
  const sim = testSim({ seed }, systems, world);
  const { s } = sim;
  s.day = 4;
  s.t = DAY.dawn + 100;
  s.base.x = s.base.y = 40 * 16;
  sim.debug.god = true;
  s.player.x = s.player.px = SPOT.x;
  s.player.y = s.player.py = SPOT.y;
  // Nobody else is sent out in the meantime.
  s.director.quiet = s.director.t = 999;
  addHeat(sim, SPOT.x, SPOT.y, HEAT.full);
  return sim;
}

/** Runs until somebody screams and tells from where, or returns null. */
function scream(sim: Sim, systems: readonly System[] = DAYTIME, seconds = 2): { x: number; y: number } | null {
  for (let k = 0; k < seconds * SECOND; k++) {
    sim.bus.clear();
    run(sim, 1, {}, systems);
    for (let e = 0; e < sim.bus.n; e++)
      if (sim.bus.type[e] === Ev.Scream) return { x: sim.bus.x(e), y: sim.bus.y(e) };
  }
  return null;
}

const size = (sim: Sim): number => HEAT.group[0] + HEAT.group[1] * dangerAt(sim, SPOT.x, SPOT.y);

describe('the group a hot cell calls', () => {
  it('comes from the side of the scream', () => {
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const sim = hot(seed);
      const from = scream(sim)!;
      run(sim, (DIRECTOR.callDelay + 0.1) * SECOND, {}, DAYTIME);
      const { zombies: z, player: p } = sim.s;
      const side = Math.atan2(from.y - p.y, from.x - p.x);
      expect(z.n, `seed ${seed}`).toBe(size(sim));
      for (let i = 0; i < z.n; i++)
        expect(Math.abs(angleDiff(side, Math.atan2(z.y[i] - p.y, z.x[i] - p.x)))).toBeLessThan(0.2);
    }
  });

  it('finds the way around a wall and through a closed door, also after the game was loaded', () => {
    const w = testWorld();
    const [x0, y0, x1, y1] = [146, 82, 158, 94];
    for (let x = x0; x < x1; x++) for (const y of [y0, y1]) setEdge(w, x, y, Side.N, Edge.Wall);
    for (let y = y0; y < y1; y++) for (const x of [x0, x1]) setEdge(w, x, y, Side.W, Edge.Wall);
    setEdge(w, 148, y1, Side.N, Edge.Door);
    for (const seed of [1, 2, 3, 4]) {
      // In the last two the middle of the cell lies in a pond. They come to its edge.
      if (seed === 3) for (let y = 86 * 2; y < 90 * 2; y++) w.solid.fill(1, y * SUBS + 150 * 2, y * SUBS + 154 * 2);
      let sim = hot(seed, structuredClone(w));
      sim.s.player.x += 1000;
      expect(scream(sim)).not.toBeNull();
      const there = new Set<number>();
      for (let k = 0; k < 90 * SECOND; k++) {
        // They have just set out.
        if (seed === 4 && k === 10 * SECOND) sim = openSim(sealState(sim), structuredClone(w), DAYTIME, false);
        run(sim, 1, {}, DAYTIME);
        const { zombies: z } = sim.s;
        for (let i = 0; i < z.n; i++) if (Math.hypot(z.x[i] - SPOT.x, z.y[i] - SPOT.y) < 60) there.add(i);
      }
      expect(there.size, `seed ${seed}`).toBe(size(sim));
    }
  });

  it('gathers somewhere else when the player walks into the first place', () => {
    for (const seed of [1, 2, 3, 4]) {
      const sim = hot(seed);
      const { zombies: z, player: p } = sim.s;
      const from = scream(sim)!;
      p.x += (from.x - p.x) * 0.8;
      p.y += (from.y - p.y) * 0.8;
      run(sim, (DIRECTOR.callDelay + 0.1) * SECOND, {}, DAYTIME);
      expect(z.n, `seed ${seed}`).toBe(size(sim));
      for (let i = 0; i < z.n; i++) expect(Math.hypot(z.x[i] - p.x, z.y[i] - p.y)).toBeGreaterThan(320);
    }
  });

  it('is not announced while there is no dark place to come from', () => {
    // Without the maps of ways nobody knows a place from which the base can be reached.
    const lost = [clock, noise, director];
    const sim = hot(1, testWorld(), lost);
    expect(scream(sim, lost)).toBeNull();
    expect(sim.s.heat[heatCell(SPOT.x, SPOT.y)]).toBeGreaterThan(90);
    expect(sim.s.director.call).toBeNull();
  });

  it('goes on past a door that breaks, but turns round for a screamer who has found somebody', () => {
    const sim = hot(1);
    sim.s.heat.fill(0);
    const { zombies: z, player: p } = sim.s;
    const called = spawnZombie(sim, p.x + 450, p.y, 'walker', ZState.Investigate, ZFlag.Lured);
    const there = (z.tx[called] = p.x + 900);
    z.ty[called] = p.y;
    makeNoise(sim, p.x + 400, p.y + 60, NOISE.doorBreak, From.World);
    run(sim, 2, {}, DAYTIME);
    expect(z.tx[called]).toBe(there);
    const screamer = spawnZombie(sim, p.x + 60, p.y, 'screamer', ZState.Chase);
    z.angle[screamer] = Math.PI;
    expect(scream(sim, DAYTIME, 6)).not.toBeNull();
    run(sim, 2, {}, DAYTIME);
    expect(Math.abs(z.tx[called] - z.x[screamer])).toBeLessThan(65);
  });
});
