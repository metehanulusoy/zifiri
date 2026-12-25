import { describe, expect, it } from 'vitest';
import { LOOT, SEARCH } from '../../src/data/loot.ts';
import { watchGame } from '../../src/input/index.ts';
import { Btn } from '../../src/sim/input.ts';
import type { Sim } from '../../src/sim/sim.ts';
import { spawnZombie } from '../../src/sim/spawn.ts';
import { run, testSim } from '../helpers.ts';
import { Desk, edges } from './input-kit.ts';

/** A meadow with the dead of a night lying about the player, `gap` pixels from one to the next. */
function field(many: number, gap: number): Sim {
  const sim = testSim();
  const { player: p, bodies } = sim.s;
  p.x = p.px = 1400;
  p.y = p.py = 1400;
  for (let i = 0; i < many; i++)
    bodies.push({ x: p.x + 8 + i * gap, y: p.y, kind: 0, look: 0, angle: 0, t: 0, searched: false });
  sim.s.zombies.n = 0;
  return sim;
}
const done = (sim: Sim): number => sim.s.bodies.filter(b => b.searched).length;
const ONE = Math.ceil(LOOT.body.time * 60) + 3;

/** Steps with the key down; `walk` is the way the feet take, as long as they may. */
const hold = (sim: Sim, steps: number, walk = 0): void => run(sim, steps, { buttons: Btn.Interact, mx: walk });

describe('searching one after the other', () => {
  it('goes on with everything within reach after one press', () => {
    const sim = field(6, 4);
    hold(sim, ONE);
    expect(done(sim)).toBe(1);
    hold(sim, 5 * ONE);
    expect(done(sim)).toBe(6);
    expect(sim.s.player.action).toBeNull();
  });

  it('lets whoever keeps the key down walk from one to the next', () => {
    const sim = field(13, SEARCH.next + 10);
    hold(sim, 13 * ONE + 900, 1);
    expect(done(sim)).toBe(13);
  });

  it('stops when the key is let go', () => {
    const sim = field(6, 4);
    hold(sim, ONE + 5);
    run(sim, 2 * ONE);
    expect(done(sim)).toBe(1);
  });

  it('leaves the rest for later with one of the dead near, or with a full bag', () => {
    const near = field(6, 4);
    hold(near, ONE - 20);
    spawnZombie(near, near.s.player.x - 60, near.s.player.y, 'walker');
    hold(near, ONE);
    expect(done(near)).toBe(1);
    const full = field(6, 4);
    full.s.player.slots.fill({ id: 'wood', n: 10 });
    hold(full, 3 * ONE);
    expect(done(full)).toBe(1);
  });
});

describe('pressing twice', () => {
  const at = (work: { t: number }): { desk: Desk; sim: Sim } => {
    const desk = new Desk();
    const sim = testSim();
    watchGame(sim, false);
    desk.press('KeyE');
    desk.steps(3);
    sim.s.player.action = { kind: 'deed:body', id: 1, total: 1.5, slot: -1, ...work };
    return { desk, sim };
  };
  const works = (list: number[]): boolean => list.every(b => (b & Btn.Interact) !== 0);

  it('does not break off what has just begun', () => {
    const { desk, sim } = at({ t: 0 });
    desk.steps(80);
    desk.press('KeyE');
    expect(works(desk.steps(20))).toBe(true);
    // The next one of a row has begun by itself, and whoever is used to a press for each presses again.
    sim.s.player.action = { kind: 'deed:body', id: 2, t: 0, total: 1.5, slot: -1 };
    desk.steps(5);
    desk.press('KeyE');
    expect(works(desk.steps(20))).toBe(true);
  });

  it('ends long work once it has gone on for a while', () => {
    const { desk } = at({ t: 0 });
    desk.steps(100);
    desk.press('KeyE');
    expect(edges(desk.steps(10), Btn.Interact)).toBe(0);
    expect(works(desk.steps(1))).toBe(false);
  });
});
