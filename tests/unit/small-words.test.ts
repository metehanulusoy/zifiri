import { describe, expect, it } from 'vitest';
import { PI } from '../../src/core/dmath.ts';
import { makeStack } from '../../src/sim/bag.ts';
import { combat } from '../../src/sim/combat.ts';
import { Btn } from '../../src/sim/input.ts';
import type { Sim } from '../../src/sim/sim.ts';
import { spawnZombie } from '../../src/sim/spawn.ts';
import { ZState } from '../../src/sim/state.ts';
import { TILE } from '../../src/world/grid.ts';
import { place, run, testSim } from '../helpers.ts';
import { go, plain, ride } from './vehicle-kit.ts';

const count = (sim: Sim, key: string): number => sim.s.news.filter(n => n.key === key).length;

describe('a blow over the own barricade', () => {
  const LINE = 112 * TILE;

  /** The player so many pixels from the wall, one of the dead right behind it, a crowbar in the hands. */
  function wall(away: number): Sim {
    const sim = testSim({}, [combat]);
    const { player: p } = sim.s;
    for (let x = 102; x < 107; x++) place(sim, 'barricade', x, 112);
    p.x = p.px = 104.5 * TILE;
    p.y = p.py = LINE - away;
    p.angle = PI / 2;
    p.slots[0] = makeStack('crowbar');
    p.hot = 0;
    spawnZombie(sim, p.x, LINE + 8, 'walker', ZState.Attack);
    return sim;
  }
  const swing = (sim: Sim, seconds: number): void =>
    run(sim, Math.round(seconds * 60), { buttons: Btn.Fire, ay: 40 }, [combat]);

  it('lands when he stands right at it, and nothing needs to be said', () => {
    const sim = wall(8);
    swing(sim, 1);
    expect(sim.s.zombies.hp[0]).toBeLessThan(30);
    expect(count(sim, 'say.short')).toBe(0);
  });

  it('falls short from further back, and he is told so once', () => {
    const sim = wall(34);
    swing(sim, 8);
    expect(sim.s.zombies.hp[0]).toBe(30);
    expect(count(sim, 'say.short')).toBe(1);
  });

  it('says nothing when there is no wall between them', () => {
    const sim = wall(34);
    sim.grid.edge.fill(0);
    swing(sim, 3);
    expect(count(sim, 'say.short')).toBe(0);
  });
});

describe('a truck behind the own barricade', () => {
  function garage(kind: 'barricade' | 'gate'): Sim {
    const { sim } = ride(plain(), 125 * TILE, 125 * TILE, 0);
    for (let y = 120; y < 130; y++) place(sim, kind, 129, y, 1);
    return sim;
  }

  it('is told once what holds it', () => {
    const sim = garage('barricade');
    go(sim, 60 * 12, { mx: 1 });
    expect(sim.s.vehicles[0].x).toBeLessThan(129 * TILE);
    expect(count(sim, 'say.ownWall')).toBe(1);
  });

  it('is not told while it stands there and nobody pushes', () => {
    const sim = garage('barricade');
    go(sim, 60, { mx: 1 });
    sim.s.news.length = 0;
    delete sim.s.story.flags['said.say.ownWall'];
    go(sim, 60 * 5);
    expect(count(sim, 'say.ownWall')).toBe(0);
  });

  it('drives through a gate without a word', () => {
    const sim = garage('gate');
    go(sim, 60 * 6, { mx: 1 });
    expect(sim.s.vehicles[0].x).toBeGreaterThan(129 * TILE);
    expect(count(sim, 'say.ownWall')).toBe(0);
  });
});
