import { describe, expect, it } from 'vitest';
import { STRUCTURES } from '../../src/data/structures.ts';
import { PACE } from '../../src/data/who.ts';
import { ZOMBIES } from '../../src/data/zombies.ts';
import { clock } from '../../src/sim/clock.ts';
import { fields } from '../../src/sim/fields.ts';
import { setEdgeKind, TILES } from '../../src/sim/gridmap.ts';
import { interact } from '../../src/sim/interact.ts';
import { people } from '../../src/sim/people.ts';
import { hearthOf } from '../../src/sim/people/mind.ts';
import { spawnZombie } from '../../src/sim/spawn.ts';
import type { Sim, System } from '../../src/sim/sim.ts';
import { ZState, type Person } from '../../src/sim/state.ts';
import { NIGHT_START } from '../../src/sim/time.ts';
import { zombies } from '../../src/sim/zombies.ts';
import { Edge, MAP, TILE } from '../../src/world/grid.ts';
import { place } from '../helpers.ts';
import { at, candle, meadow, nightfall, resident, shut, start, tick, until } from './people-kit.ts';

/** With zombies that really walk, look and bite. */
const NIGHT: readonly System[] = [clock, interact, fields, zombies, people];

const far = (p: Person, x: number, y: number): number => Math.sqrt((p.x - x) ** 2 + (p.y - y) ** 2);
const alive = (sim: Sim): number => {
  const { zombies: z } = sim.s;
  let n = 0;
  for (let i = 0; i < z.n; i++) n += z.alive[i];
  return n;
};

/** The last seconds of dusk in the test house, with the player far away and out of everybody's sight. */
function house(): Sim {
  const sim = start(meadow(), NIGHT);
  sim.debug.god = true;
  sim.s.player.x = at(20);
  sim.s.player.y = at(20);
  sim.s.t = NIGHT_START - 600;
  return sim;
}

describe('guards at their posts', () => {
  it('watch the door that stands open before any window', () => {
    const sim = house();
    const a = resident(sim, 8, 'guard');
    const b = resident(sim, 14, 'guard');
    nightfall(sim, NIGHT);
    expect(far(a, at(102), at(101))).toBeLessThan(20);
    expect(b.y).toBeGreaterThan(at(103));
  });

  it('leave the window when they come through it, and win against a few', () => {
    const sim = house();
    const p = resident(sim, 8, 'guard');
    shut(sim);
    candle(sim);
    nightfall(sim, NIGHT);
    for (const x of [101, 102, 103]) spawnZombie(sim, at(x), at(101), 'walker', ZState.Chase);
    tick(sim, 60 * 40, NIGHT);
    expect(alive(sim)).toBe(0);
    expect(p.state).toBe('base');
    expect(p.hp).toBeGreaterThan(40);
  });
});

describe('a guard by day', () => {
  it('does not stand still either when they come in', () => {
    const sim = house();
    const p = resident(sim, 8, 'guard');
    shut(sim);
    sim.s.t = 6000;
    p.x = p.px = at(106);
    p.y = p.py = at(104);
    for (const x of [101, 102, 103]) spawnZombie(sim, at(x), at(101), 'walker', ZState.Chase);
    tick(sim, 60 * 40, NIGHT);
    expect(alive(sim)).toBe(0);
    expect(p.hp).toBeGreaterThan(40);
  });
});

describe('a guard outside', () => {
  it('comes in when they are in the house already', () => {
    const sim = house();
    const p = resident(sim, 8, 'guard');
    shut(sim);
    nightfall(sim, NIGHT);
    p.x = p.px = at(104);
    p.y = p.py = at(107);
    candle(sim);
    spawnZombie(sim, at(101), at(101), 'walker', ZState.Wander);
    tick(sim, 60 * 25, NIGHT);
    expect(alive(sim)).toBe(0);
    expect(p.hp).toBeGreaterThan(60);
  });
});

describe('somebody without a weapon', () => {
  it('runs to the far end of the house', () => {
    const sim = house();
    const p = resident(sim, 0, 'rest');
    shut(sim);
    nightfall(sim, NIGHT);
    p.x = at(101);
    p.y = at(102);
    spawnZombie(sim, at(103), at(102), 'giant', ZState.Stun);
    const z = sim.s.zombies;
    z.cool[0] = 99;
    let least = Infinity;
    for (let k = 0; k < 240; k++) {
      tick(sim, 1, NIGHT);
      least = Math.min(least, far(p, z.x[0], z.y[0]));
    }
    // Past the giant or not: nobody runs into its arms.
    expect(least).toBeGreaterThan(18);
    expect(far(p, z.x[0], z.y[0])).toBeGreaterThan(40);
  });

  it('hits out in the corner and gets free of a single one', () => {
    const sim = house();
    const p = resident(sim, 0, 'rest');
    shut(sim);
    nightfall(sim, NIGHT);
    p.x = p.px = at(107);
    p.y = p.py = at(105);
    const i = spawnZombie(sim, p.x - 14, p.y - 8, 'walker', ZState.Chase);
    const { zombies: z } = sim.s;
    tick(sim, 30, NIGHT);
    expect(z.hp[i]).toBeLessThan(ZOMBIES.walker.hp);
    tick(sim, 60 * 20, NIGHT);
    expect(p.state).toBe('base');
    expect(p.hp).toBeGreaterThan(40);
  });

  it('hides from one that is in the house, even at the other end of the room', () => {
    const sim = house();
    const all = [0, 6, 7, 9].map(who => resident(sim, who, 'rest'));
    shut(sim);
    nightfall(sim, NIGHT);
    const i = spawnZombie(sim, at(101), at(101), 'giant', ZState.Stun);
    const { zombies: z } = sim.s;
    for (let k = 0; k < 900; k++) {
      z.x[i] = at(101);
      z.y[i] = at(101);
      z.state[i] = ZState.Stun;
      z.cool[i] = 1;
      tick(sim, 1, NIGHT);
      // Further away than anybody would mind if it stood in the street.
      if (k > 180) for (const p of all) expect(far(p, at(101), at(101))).toBeGreaterThan(PACE.flee + 20);
    }
    // They have settled down: nobody jostles for the best corner.
    const before = all.map(p => [p.x, p.y]);
    for (let k = 0; k < 60; k++) {
      z.cool[i] = 1;
      tick(sim, 1, NIGHT);
    }
    expect(all.map(p => [p.x, p.y])).toEqual(before);
  });

  it('uses the doors and never a wall, and everybody can go about his work afterwards', () => {
    const sim = house();
    // Two rooms with a closed door and an open one between them, so that one can run in circles.
    for (let y = 100; y <= 105; y++)
      setEdgeKind(sim, TILES + y * MAP + 104, y === 101 ? Edge.Door : y === 104 ? Edge.DoorOpen : Edge.Wall);
    const all = [0, 6, 7].map(who => resident(sim, who, 'rest'));
    shut(sim);
    nightfall(sim, NIGHT);
    const i = spawnZombie(sim, at(101), at(101), 'giant', ZState.Wander);
    const h = hearthOf(sim);
    const wall = 104 * TILE;
    let doors = 0;
    for (let k = 0; k < 60 * 90; k++) {
      const before = all.map(p => p.x);
      tick(sim, 1, NIGHT);
      all.forEach((p, n) => {
        if (before[n] < wall === p.x < wall) return;
        const y = Math.floor(p.y / TILE);
        expect([101, 104]).toContain(y);
        if (y === 101) doors++;
      });
      for (const p of all) {
        const m = h.minds[p.id];
        // In a door only as long as there is a way that leads through it.
        if (m.through) expect(m.n).toBeGreaterThan(0);
      }
    }
    expect(doors).toBeGreaterThan(0);
    sim.s.zombies.alive[i] = 0;
    until(sim, 0, NIGHT);
    const st = place(sim, 'barricade', 105, 106, 0, { hp: 100 });
    for (const p of all) p.job = 'repair';
    tick(sim, 60 * 90, NIGHT);
    expect(st.hp).toBe(STRUCTURES.barricade.hp);
  });

  it('is not caught in a corner by a slow one', () => {
    const sim = house();
    const all = [0, 6].map(who => resident(sim, who, 'rest'));
    shut(sim);
    nightfall(sim, NIGHT);
    spawnZombie(sim, at(101), at(101), 'giant', ZState.Wander);
    tick(sim, 60 * 30, NIGHT);
    expect(alive(sim)).toBe(1);
    for (const p of all) expect(p.hp).toBeGreaterThan(0);
  });

  it('does not mind what is walking about behind the wall', () => {
    const sim = house();
    const p = resident(sim, 0, 'rest');
    shut(sim);
    nightfall(sim, NIGHT);
    p.x = p.px = at(104);
    p.y = p.py = at(101);
    const i = spawnZombie(sim, at(104), at(98), 'walker', ZState.Stun);
    sim.s.zombies.cool[i] = 99;
    tick(sim, 30, NIGHT);
    expect(far(p, at(104), at(101))).toBeLessThan(2);
  });
});
