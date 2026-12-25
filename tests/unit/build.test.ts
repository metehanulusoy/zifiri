import { describe, expect, it } from 'vitest';
import { BAG, ITEMS, MATERIALS, type Cost, type ItemId } from '../../src/data/items.ts';
import { NOISE } from '../../src/data/player.ts';
import { BUILD, STRUCTURES, type StructureKind } from '../../src/data/structures.ts';
import { planned, shapeOf } from '../../src/render/actors/things.ts';
import { countIn, makeStack } from '../../src/sim/bag.ts';
import { build, canBuild, costOf, refundOf, siteOf } from '../../src/sim/build.ts';
import { Cause, Ev } from '../../src/sim/bus.ts';
import { doors } from '../../src/sim/doors.ts';
import { benchLevel } from '../../src/sim/economy/places.ts';
import { edgeStops, TILES, Who } from '../../src/sim/gridmap.ts';
import { home } from '../../src/sim/home.ts';
import { hurtPlayer } from '../../src/sim/hurt.ts';
import { Btn, type Command } from '../../src/sim/input.ts';
import { interact } from '../../src/sim/interact.ts';
import { items } from '../../src/sim/items.ts';
import { spawnZombie } from '../../src/sim/spawn.ts';
import type { Sim } from '../../src/sim/sim.ts';
import { ZState, type Person } from '../../src/sim/state.ts';
import { Ground, MAP, TILE } from '../../src/world/grid.ts';
import { HOUSE, place, run, testSim } from '../helpers.ts';
import { SECOND } from './story-kit.ts';

const LIST = [interact, items, build];

/** The player stands on the meadow south of the house, tile 103/108, with this material. */
function game(cost: Cost = {}): Sim {
  const sim = testSim({}, LIST);
  const { slots } = sim.s.player;
  let k = 0;
  for (const m of MATERIALS)
    for (let n = cost[m] ?? 0; n > 0; n -= ITEMS[m].stack) slots[k++] = makeStack(m, Math.min(n, ITEMS[m].stack));
  while (k < slots.length && k < 2) slots[k++] = null;
  return sim;
}
const RICH: Cost = { wood: 60, metal: 60, parts: 40, cloth: 20 };
const go = (sim: Sim, seconds: number, buttons = 0): void => run(sim, Math.round(seconds * 60), { buttons }, LIST);
const give = (sim: Sim, ...cmds: Command[]): void => run(sim, 1, { cmds }, LIST);
const has = (sim: Sim, id: ItemId): number => countIn(sim.s.player.slots, id);
const said = (sim: Sim): string | undefined => sim.s.news.at(-1)?.key;
const kinds = (sim: Sim): (string | undefined)[] => sim.s.structures.map(st => st?.kind);

/** Stand on a tile. */
function at(sim: Sim, tx: number, ty: number): void {
  sim.s.player.x = (tx + 0.5) * TILE;
  sim.s.player.y = (ty + 0.5) * TILE;
}
function helper(sim: Sim, role: Person['role']): void {
  sim.s.people.push({ role, state: 'base', x: 0, y: 0 } as Person);
}

describe('where things may stand', () => {
  it('puts walls on open ground, doors and windows, but not on walls', () => {
    const sim = game({ wood: 6 });
    expect(canBuild(sim, 'barricade', 104, 109, 0)).toBe('');
    expect(canBuild(sim, 'barricade', 104, 109, 1)).toBe('');
    // South side of the house: door at 103, window at 105, wall in between.
    expect(canBuild(sim, 'barricade', 103, 106, 0)).toBe('');
    expect(canBuild(sim, 'barricade', 105, 106, 0)).toBe('');
    expect(canBuild(sim, 'barricade', 104, 106, 0)).toBe('why.wall');
    expect(canBuild(sim, 'barricade', 118, 109, 0)).toBe('why.far');
    expect(canBuild(sim, 'barricade', -1, 4, 0)).toBe('why.outside');
    expect(canBuild(game(), 'barricade', 104, 109, 0)).toBe('why.material');
  });

  it('keeps clear of people, water, furniture and other buildings', () => {
    const sim = game(RICH);
    const { world, s } = sim;
    expect(canBuild(sim, 'spikes', 103, 108, 0)).toBe('why.you');
    s.player.y = 108 * TILE + 1;
    expect(canBuild(sim, 'barricade', 103, 108, 0)).toBe('why.you');
    at(sim, 103, 108);
    const z = spawnZombie(sim, 105.5 * TILE, 108.5 * TILE, 'walker');
    expect(canBuild(sim, 'spikes', 105, 108, 0)).toBe('why.somebody');
    s.zombies.alive[z] = 0;
    expect(canBuild(sim, 'spikes', 105, 108, 0)).toBe('');
    place(sim, 'spikes', 105, 108);
    expect(canBuild(sim, 'barbed', 105, 108, 0)).toBe('why.taken');
    world.ground[108 * MAP + 101] = Ground.Water;
    expect(canBuild(sim, 'spikes', 101, 108, 0)).toBe('why.water');
    at(sim, 91, 110);
    expect(canBuild(sim, 'spikes', 90, 110, 0)).toBe('why.blocked');
  });

  it('gives everything back to somebody who changes his mind at once', () => {
    const sim = game(RICH);
    const { s } = sim;
    run(sim, 1, { cmds: [{ type: 'build', kind: 'barricade', x: 103, y: 109, rot: 0 }] }, LIST);
    run(sim, SECOND * 4, {}, LIST);
    const wall = s.structures.find(st => st?.kind === 'barricade')!;
    const { wood } = costOf(s, 'barricade');
    expect(refundOf(s, wall)).toEqual({ wood });
    // A damaged one is worth less all the same.
    wall.hp /= 2;
    expect(refundOf(s, wall).wood).toBe(wood! / 2);
    wall.hp *= 2;
    s.tick += BUILD.fresh * SECOND;
    expect(refundOf(s, wall)).toEqual({ wood: Math.round(wood! * BUILD.refund) });
  });

  it('shows as many points in a pit as it has falls left', () => {
    const sim = game(RICH);
    place(sim, 'spikes', 105, 108);
    const pit = sim.s.structures.at(-1)!;
    const shown = shapeOf(pit).name;
    expect(shown).toBe(shapeOf(planned('spikes', 105, 108, 0)).name);
    pit.hp -= 1;
    expect(shapeOf(pit).name).not.toBe(shown);
  });

  it('knows indoors from outdoors, home from abroad and does not build through a wall', () => {
    const sim = game(RICH);
    place(sim, 'workbench', 100, 109, 0, { level: 3 });
    expect(canBuild(sim, 'bed', 104, 109, 0)).toBe('why.indoor');
    // The tile behind the wall is near, but nobody hammers through bricks.
    expect(canBuild(sim, 'bed', 104, 105, 0)).toBe('why.far');
    at(sim, 104, 103);
    expect(canBuild(sim, 'bed', 105, 104, 0)).toBe('');
    expect(canBuild(sim, 'garden', 105, 104, 0)).toBe('why.outdoor');
    expect(canBuild(sim, 'generator', 105, 104, 0)).toBe('');
    sim.s.base.x -= 900;
    expect(canBuild(sim, 'generator', 105, 104, 0)).toBe('why.notHome');
    expect(canBuild(sim, 'barricade', 105, 104, 0)).toBe('');
  });

  it('asks for the right work bench', () => {
    const sim = game(RICH);
    expect(canBuild(sim, 'reinforced', 104, 109, 0)).toBe('why.bench1');
    expect(canBuild(sim, 'steelWall', 104, 109, 0)).toBe('why.bench2');
    const bench = place(sim, 'workbench', 100, 109);
    expect(canBuild(sim, 'reinforced', 104, 109, 0)).toBe('');
    expect(canBuild(sim, 'steelWall', 104, 109, 0)).toBe('why.bench2');
    bench.level = 2;
    expect(canBuild(sim, 'steelWall', 104, 109, 0)).toBe('');
  });

  it('gives a gate only an open gap', () => {
    const sim = game(RICH);
    place(sim, 'workbench', 100, 109);
    expect(canBuild(sim, 'gate', 103, 106, 0)).toBe('why.openFirst');
    at(sim, 102, 98);
    expect(canBuild(sim, 'gate', HOUSE.x + 2, HOUSE.y, 0)).toBe('');
  });
});

describe('building', () => {
  it('takes time and noise, and the material only at the end', () => {
    const sim = game({ wood: 10 });
    give(sim, { type: 'build', kind: 'barricade', x: 104, y: 109, rot: 0 });
    expect(siteOf(sim.s)).toEqual({ kind: 'barricade', x: 104, y: 109, rot: 0 });
    const { bus } = sim;
    const noise = [...Array(bus.n).keys()].find(e => bus.type[e] === Ev.Noise)!;
    expect(bus.a(noise)).toBe(NOISE.build);
    go(sim, 1);
    expect(kinds(sim)).toEqual([]);
    expect(has(sim, 'wood')).toBe(10);
    bus.clear();
    go(sim, 0.3);
    expect(kinds(sim)).toEqual(['barricade']);
    expect(sim.s.structures[0]).toMatchObject({ hp: 300, x: 104, y: 109, rot: 0 });
    expect(has(sim, 'wood')).toBe(4);
    expect([...bus.type.subarray(0, bus.n)]).toContain(Ev.Built);
    const key = 109 * MAP + 104;
    expect(edgeStops(sim, key, Who.Friend)).toBe(true);
    expect(sim.s.player.mode).toBe('free');
  });

  it('is given up when the player is hit, and costs nothing then', () => {
    const sim = game({ wood: 10 });
    give(sim, { type: 'build', kind: 'barricade', x: 104, y: 109, rot: 0 });
    go(sim, 0.8);
    hurtPlayer(sim, 4, Cause.Zombie, 0, 0);
    go(sim, 2);
    expect(kinds(sim)).toEqual([]);
    expect(has(sim, 'wood')).toBe(10);
  });

  it('looks again when the work is done: somebody may have walked in', () => {
    const sim = game({ wood: 10 });
    give(sim, { type: 'build', kind: 'spikes', x: 104, y: 110, rot: 0 });
    go(sim, 1);
    spawnZombie(sim, 104.5 * TILE, 110.5 * TILE, 'walker');
    go(sim, 1.2);
    expect(kinds(sim)).toEqual([]);
    expect(said(sim)).toBe('why.somebody');
    expect(has(sim, 'wood')).toBe(10);
  });

  it('replaces a wall with a better one and gives the old boards back', () => {
    const sim = game({ wood: 8, metal: 6 });
    place(sim, 'workbench', 100, 109);
    place(sim, 'barricade', 104, 109);
    expect(canBuild(sim, 'barricade', 104, 109, 0)).toBe('why.taken');
    give(sim, { type: 'upgrade', id: 1 });
    go(sim, STRUCTURES.reinforced.time + 0.1);
    expect(kinds(sim)).toEqual(['workbench', 'reinforced']);
    expect(has(sim, 'wood')).toBe(Math.round(6 * BUILD.refund));
    expect(has(sim, 'metal')).toBe(0);
    expect(edgeStops(sim, 109 * MAP + 104, Who.Zombie)).toBe(true);
  });

  it('makes the work bench better, one level after the other', () => {
    const sim = game({ wood: 24, metal: 12 });
    place(sim, 'workbench', 104, 110);
    for (const level of [2, 3]) {
      give(sim, { type: 'upgrade', id: 0 });
      go(sim, STRUCTURES.workbench.time + 0.1);
      expect(benchLevel(sim.s)).toBe(level);
    }
    expect([has(sim, 'wood'), has(sim, 'metal')]).toEqual([0, 0]);
    give(sim, { type: 'upgrade', id: 0 });
    expect(said(sim)).toBe('why.best');
  });

  it('is cheaper with a mechanic for machines only', () => {
    const sim = game();
    helper(sim, 'mechanic');
    expect(costOf(sim.s, 'turret')).toEqual({ metal: 13, parts: 8 });
    expect(costOf(sim.s, 'generator')).toEqual({ metal: 11, parts: 5 });
    expect(costOf(sim.s, 'barricade')).toBe(STRUCTURES.barricade.cost);
  });
});

describe('repair', () => {
  /** Holds the interact key until the wall is whole or the seconds are over; returns the seconds it took. */
  function mend(sim: Sim, id: number, most = 30): number {
    const st = sim.s.structures[id]!;
    const { hp } = STRUCTURES[st.kind];
    go(sim, 0.1);
    let t = 0;
    while (st.hp < hp && t < most * 60) {
      go(sim, 1 / 60, Btn.Interact);
      t++;
    }
    go(sim, 0.1);
    return t / 60;
  }

  it('mends forty points a second for half the price', () => {
    const sim = game({ wood: 8, metal: 6 });
    sim.s.player.food = 50;
    const st = place(sim, 'reinforced', 103, 107, 0, { hp: 1 });
    go(sim, 0.1);
    expect(sim.s.player.focus).toMatchObject({ kind: 'structure', label: 'do.repair', arg: '@build.reinforced' });
    const seconds = mend(sim, 0);
    expect(st.hp).toBe(900);
    expect(seconds).toBeGreaterThan(22);
    expect(seconds).toBeLessThan(23.2);
    // Half of 8 wood and 6 metal; fractions stay on the books until the next repair.
    expect(8 - has(sim, 'wood')).toBeGreaterThanOrEqual(3);
    expect(8 - has(sim, 'wood')).toBeLessThanOrEqual(4);
    expect(6 - has(sim, 'metal')).toBeGreaterThanOrEqual(2);
    expect(6 - has(sim, 'metal')).toBeLessThanOrEqual(3);
  });

  it('says what is missing while they hammer at the wall, and never offers to jump into them', () => {
    const systems = [interact, build, doors];
    const sim = testSim({}, systems);
    const { player: p } = sim.s;
    p.slots.fill(null);
    // Out on the meadow, with nothing else to do near by.
    Object.assign(p, { x: 118.5 * TILE, y: 120 * TILE + 12, angle: -Math.PI / 2 });
    const st = place(sim, 'barricade', 118, 120, 0, { hp: 120 });
    const look = (): string | undefined => {
      run(sim, 6, { ax: 0, ay: -40 }, systems);
      return p.focus?.label;
    };
    expect(look()).toBe('act.climb');
    const i = spawnZombie(sim, p.x, p.y - 26, 'walker', ZState.Attack);
    expect(look()).toBe('do.short');
    expect(p.focus).toMatchObject({ arg: '@item.wood', hold: 0 });
    run(sim, 3, { buttons: Btn.Interact, ax: 0, ay: -40 }, systems);
    expect(sim.s.news.at(-1)?.key).toBe('why.material');
    expect(p.mode).toBe('free');
    // Whole again there is nothing to say, but the way over it stays shut.
    st.hp = 300;
    expect(look()).toBe(undefined);
    sim.s.zombies.alive[i] = 0;
    expect(look()).toBe('act.climb');
  });

  it('comes before a cupboard one happens to look at while they hammer at the wall', () => {
    const systems = [interact, build, home];
    const sim = testSim({}, systems);
    const { player: p } = sim.s;
    p.slots.fill(null);
    p.slots[0] = makeStack('wood', 20);
    Object.assign(p, { x: 118.5 * TILE, y: 120 * TILE + 14, angle: 0 });
    const wall = place(sim, 'barricade', 118, 120, 0, { hp: 120 });
    place(sim, 'chest', 119, 120);
    const look = (): string | undefined => {
      run(sim, 6, { ax: 40, ay: 0 }, systems);
      return p.focus?.kind;
    };
    expect(look()).toBe('chest');
    spawnZombie(sim, p.x, 120 * TILE - 12, 'walker', ZState.Attack);
    expect(look()).toBe('structure');
    wall.hp = STRUCTURES.barricade.hp;
    expect(look()).toBe('chest');
  });

  it('is never free: many small repairs cost as much as one big one', () => {
    const sim = game({ wood: 20 });
    const st = place(sim, 'barricade', 103, 107);
    for (let k = 0; k < 20; k++) {
      st.hp -= 60;
      mend(sim, 0);
      expect(st.hp).toBe(300);
    }
    // 1200 points are four whole barricades at half price: 12 wood.
    expect(20 - has(sim, 'wood')).toBeGreaterThanOrEqual(11);
    expect(20 - has(sim, 'wood')).toBeLessThanOrEqual(12);
  });

  it('is faster for the well fed, the handy and with a mechanic', () => {
    const time = (prepare: (sim: Sim) => void): number => {
      const sim = game({ metal: 40, parts: 10 });
      sim.s.player.food = 50;
      place(sim, 'steelWall', 103, 107, 0, { hp: 1200 });
      prepare(sim);
      return mend(sim, 0, 60);
    };
    const slow = time(() => undefined);
    expect(slow).toBeCloseTo(30, 0);
    expect(slow / time(sim => (sim.s.player.food = 100))).toBeCloseTo(1.1, 1);
    expect(slow / time(sim => sim.s.player.skills.push('handyman'))).toBeCloseTo(1.5, 1);
    expect(slow / time(sim => helper(sim, 'mechanic'))).toBeCloseTo(2, 1);
  });

  it('stops when the material runs out', () => {
    const sim = game({ wood: 1 });
    const st = place(sim, 'barricade', 103, 107, 0, { hp: 10 });
    mend(sim, 0, 10);
    expect(has(sim, 'wood')).toBe(0);
    expect(st.hp).toBeGreaterThan(190);
    expect(st.hp).toBeLessThan(230);
    expect(said(sim)).toBe('why.material');
    go(sim, 0.2);
    expect(sim.s.player.focus).toBeNull();
  });
});

describe('taking down', () => {
  const takeDown = (sim: Sim, id: number, kind: StructureKind): void => {
    give(sim, { type: 'dismantle', id });
    go(sim, STRUCTURES[kind].time);
  };

  it('gives seventy percent back, everything to a salvager and less for a damaged thing', () => {
    const sim = game();
    const whole = place(sim, 'steelWall', 104, 109);
    expect(refundOf(sim.s, whole)).toEqual({ metal: 10, parts: 2 });
    whole.hp /= 2;
    expect(refundOf(sim.s, whole)).toEqual({ metal: 5, parts: 1 });
    whole.hp *= 2;
    sim.s.player.skills.push('salvager');
    expect(refundOf(sim.s, whole)).toEqual({ metal: 14, parts: 3 });
    takeDown(sim, 0, 'steelWall');
    expect([has(sim, 'metal'), has(sim, 'parts')]).toEqual([14, 3]);
    expect(kinds(sim)).toEqual([undefined]);
    expect(edgeStops(sim, 109 * MAP + 104, Who.Zombie)).toBe(false);
  });

  it('is given up by whoever walks away, but not by one who comes closer', () => {
    const sim = game();
    place(sim, 'steelWall', 104, 109);
    const { player: p } = sim.s;
    p.y = 110.5 * TILE;
    // He was still walking when he gave the order.
    run(sim, 1, { cmds: [{ type: 'dismantle', id: 0 }], my: 1 }, LIST);
    run(sim, 8, { my: 1 }, LIST);
    expect(p.action).toMatchObject({ kind: 'dismantle' });
    run(sim, 60, { my: -1 }, LIST);
    expect(p.action).toMatchObject({ kind: 'dismantle' });
    run(sim, 2, { my: 1 }, LIST);
    expect([p.action, p.mode, kinds(sim)]).toEqual([null, 'free', ['steelWall']]);
  });

  it('counts every level of a work bench and the cans left in a generator', () => {
    const sim = game();
    place(sim, 'workbench', 104, 110, 0, { level: 3 });
    place(sim, 'generator', 102, 110, 0, { fuel: 4.6 });
    takeDown(sim, 0, 'workbench');
    expect([has(sim, 'wood'), has(sim, 'metal')]).toEqual([25, 13]);
    takeDown(sim, 1, 'generator');
    expect([has(sim, 'fuel'), has(sim, 'metal'), has(sim, 'parts')]).toEqual([4, 23, 4]);
  });

  it('spares the bed of the base and chests with something in them', () => {
    const sim = game();
    const bed = place(sim, 'bed', 104, 110);
    const chest = place(sim, 'chest', 102, 110, 0, { store: [makeStack('food', 2), null] });
    sim.s.base.bed = bed.id;
    takeDown(sim, bed.id, 'bed');
    expect(said(sim)).toBe('why.homeBed');
    takeDown(sim, chest.id, 'chest');
    expect(said(sim)).toBe('why.notEmpty');
    chest.store![0] = null;
    takeDown(sim, chest.id, 'chest');
    expect(kinds(sim)).toEqual(['bed', undefined]);
  });

  it('uses free numbers again and forgets the old one', () => {
    const sim = game({ wood: 20 });
    place(sim, 'barricade', 104, 109);
    place(sim, 'barricade', 103, 110);
    takeDown(sim, 0, 'barricade');
    give(sim, { type: 'build', kind: 'barricade', x: 102, y: 109, rot: 1 });
    go(sim, 1.3);
    expect(kinds(sim)).toEqual(['barricade', 'barricade']);
    expect(edgeStops(sim, TILES + 109 * MAP + 102, Who.Friend)).toBe(true);
    expect(edgeStops(sim, 109 * MAP + 104, Who.Friend)).toBe(false);
  });

  it('puts what fits nowhere on the ground', () => {
    const sim = game();
    const { slots } = sim.s.player;
    for (let i = 0; i < slots.length; i++) slots[i] = makeStack('food', 3);
    expect(slots).toHaveLength(BAG.hot + BAG.sizes[0]);
    place(sim, 'barricade', 104, 109);
    takeDown(sim, 0, 'barricade');
    expect(sim.s.drops.map(d => [d.stack.id, d.stack.n])).toEqual([['wood', 4]]);
  });
});
