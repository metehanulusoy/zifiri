import { describe, expect, it } from 'vitest';
import { BAG, ITEMS, MATERIALS, type Cost, type ItemId } from '../../src/data/items.ts';
import { CRAFT } from '../../src/data/loot.ts';
import { RECIPES, TRUCK_UPGRADES } from '../../src/data/recipes.ts';
import { STRUCTURES } from '../../src/data/structures.ts';
import { AIM } from '../../src/data/weapons.ts';
import { countIn, makeStack, owned } from '../../src/sim/bag.ts';
import { build } from '../../src/sim/build.ts';
import { Cause, Ev } from '../../src/sim/bus.ts';
import { clock } from '../../src/sim/clock.ts';
import { canCraft, canUpgradeTruck, craft, recipeOf } from '../../src/sim/craft.ts';
import { openSim, sealState } from '../../src/sim/create.ts';
import { home } from '../../src/sim/home.ts';
import { hurtPlayer } from '../../src/sim/hurt.ts';
import { Btn, type Command, type InputFrame } from '../../src/sim/input.ts';
import { interact } from '../../src/sim/interact.ts';
import { items } from '../../src/sim/items.ts';
import { loot } from '../../src/sim/loot.ts';
import { needs } from '../../src/sim/needs.ts';
import { player } from '../../src/sim/player.ts';
import { power } from '../../src/sim/power.ts';
import type { Sim } from '../../src/sim/sim.ts';
import type { Person, Vehicle } from '../../src/sim/state.ts';
import { Part, partOf } from '../../src/sim/time.ts';
import { addProp } from '../../src/world/builder.ts';
import { TILE, type World } from '../../src/world/grid.ts';
import { place, run, testSim, testWorld } from '../helpers.ts';

const LIST = [interact, items, craft];

function game(cost: Cost = {}): Sim {
  const sim = testSim({}, LIST);
  const { slots } = sim.s.player;
  let k = BAG.hot;
  for (const m of MATERIALS)
    for (let n = cost[m] ?? 0; n > 0; n -= ITEMS[m].stack) slots[k++] = makeStack(m, Math.min(n, ITEMS[m].stack));
  return sim;
}
const go = (sim: Sim, seconds: number): void => run(sim, Math.round(seconds * 60), {}, LIST);
const give = (sim: Sim, ...cmds: Command[]): void => run(sim, 1, { cmds }, LIST);
const has = (sim: Sim, id: ItemId): number => countIn(sim.s.player.slots, id);
const said = (sim: Sim): string[] => sim.s.news.map(n => n.key);

function person(sim: Sim, role: Person['role'], state: Person['state'] = 'base'): Person {
  const q = { id: sim.s.people.length, role, state, x: 0, y: 0 } as Person;
  sim.s.people.push(q);
  return q;
}

/** A base with every place there is to work at, and the doctor in it. */
function workshop(sim: Sim): void {
  place(sim, 'workbench', 106, 108, 0, { level: 3 });
  place(sim, 'infirmary', 101, 104);
  place(sim, 'campfire', 104, 110, 0, { fuel: 200 });
  person(sim, 'doctor');
}

describe('by hand', () => {
  it('makes a bandage out of two pieces of cloth in a second and a half', () => {
    const sim = game({ cloth: 3 });
    give(sim, { type: 'craft', id: 'bandage' });
    expect(sim.s.player.action).toMatchObject({ kind: 'craft', slot: 1 });
    go(sim, 1.3);
    // Nothing is taken before the work is done.
    expect([has(sim, 'cloth'), has(sim, 'bandage')]).toEqual([3, 0]);
    go(sim, 0.3);
    expect([has(sim, 'cloth'), has(sim, 'bandage')]).toEqual([1, 1]);
    expect(sim.s.player.mode).toBe('free');
    expect(sim.s.player.stats['crafted']).toBe(1);
  });

  it('makes several pieces in a row and stops when the player is hit', () => {
    const sim = game({ wood: 10, cloth: 5 });
    give(sim, { type: 'craft', id: 'torch', n: 4 });
    go(sim, 3.2);
    expect(has(sim, 'torch')).toBe(2);
    expect(sim.s.player.action?.slot).toBe(2);
    hurtPlayer(sim, 3, Cause.Zombie, 0, 0);
    go(sim, 4);
    expect([has(sim, 'torch'), has(sim, 'wood'), has(sim, 'cloth')]).toEqual([2, 6, 3]);
  });

  it('refuses more than there is material for', () => {
    const sim = game({ cloth: 5 });
    expect(canCraft(sim, 'bandage', 2)).toBe('');
    expect(canCraft(sim, 'bandage', 3)).toBe('why.material');
    give(sim, { type: 'craft', id: 'bandage', n: 3 });
    expect(sim.s.player.action).toBeNull();
    expect(said(sim)).toEqual(['why.material']);
    expect(has(sim, 'cloth')).toBe(5);
  });

  it('wants a place in the bag for the result, and lays only the rest on the ground', () => {
    const sim = game();
    const { slots } = sim.s.player;
    for (let i = 0; i < slots.length; i++) slots[i] = makeStack('metal', 10);
    slots[1] = makeStack('cloth', 5);
    slots[2] = makeStack('wood', 4);
    give(sim, { type: 'craft', id: 'bandage', n: 2 });
    expect([sim.s.player.action, said(sim)]).toEqual([null, ['why.room']]);
    // Five pieces of cloth stay in their place, two leave it empty.
    slots[1] = makeStack('cloth', 4);
    slots[3] = null;
    give(sim, { type: 'craft', id: 'bandage', n: 2 });
    slots[3] = makeStack('arrows', 18);
    go(sim, 1.6);
    expect([has(sim, 'bandage'), has(sim, 'cloth'), said(sim)]).toEqual([0, 4, ['why.room', 'why.room']]);
    slots[1] = makeStack('cloth', 2);
    expect(canCraft(sim, 'bandage')).toBe('');
    // Three of the five arrows find no room any more.
    give(sim, { type: 'craft', id: 'arrows' });
    go(sim, 2.1);
    expect(has(sim, 'arrows')).toBe(20);
    expect(sim.s.drops.map(d => [d.stack.id, d.stack.n])).toEqual([['arrows', 3]]);
    expect(said(sim)).toContain('say.bagFull');
  });
});

describe('places to work at', () => {
  it('needs a bench of the right level inside the base and in range', () => {
    const sim = game({ metal: 20, chem: 5 });
    expect(canCraft(sim, 'nails')).toBe('why.bench1');
    expect(canCraft(sim, 'ammo9')).toBe('why.bench2');
    const bench = place(sim, 'workbench', 106, 108);
    expect(canCraft(sim, 'nails')).toBe('');
    expect(canCraft(sim, 'ammo9')).toBe('why.bench2');
    bench.level = 2;
    expect(canCraft(sim, 'ammo9')).toBe('');
    sim.s.player.x -= 330;
    expect(canCraft(sim, 'nails')).toBe('why.bench1');
    sim.s.player.x += 330;
    sim.s.base.x += 900;
    expect(canCraft(sim, 'nails')).toBe('why.bench1');
  });

  it('cooks over a burning fire only', () => {
    const sim = game({ wood: 3 });
    sim.s.player.slots[1] = makeStack('food', 2);
    const fire = place(sim, 'campfire', 104, 110);
    expect(canCraft(sim, 'meal')).toBe('why.fire');
    fire.fuel = 90;
    give(sim, { type: 'craft', id: 'meal' });
    go(sim, 3.1);
    expect([has(sim, 'meal'), has(sim, 'food'), has(sim, 'wood')]).toEqual([2, 1, 2]);
    sim.s.player.slots[1] = null;
    expect(canCraft(sim, 'meal')).toBe('why.need.food');
  });

  it('has the infirmary for first aid kits and the doctor for antibiotics', () => {
    const sim = game({ cloth: 8, chem: 8 });
    expect(canCraft(sim, 'medkit')).toBe('why.infirmary');
    place(sim, 'infirmary', 101, 104);
    expect(canCraft(sim, 'medkit')).toBe('');
    expect(canCraft(sim, 'antibiotic')).toBe('why.doctor');
    const doctor = person(sim, 'doctor', 'away');
    expect(canCraft(sim, 'antibiotic')).toBe('why.doctor');
    doctor.state = 'base';
    expect(canCraft(sim, 'antibiotic')).toBe('');
  });

  it('takes material out of the chests at home, not from afar', () => {
    const sim = game();
    const chest = place(sim, 'chest', 104, 108, 0, { store: [makeStack('cloth', 4), null] });
    expect(canCraft(sim, 'bandage')).toBe('');
    give(sim, { type: 'craft', id: 'bandage' });
    go(sim, 1.6);
    expect([has(sim, 'bandage'), chest.store![0]?.n]).toEqual([1, 2]);
    sim.s.player.x -= 600;
    expect(canCraft(sim, 'bandage')).toBe('why.material');
  });
});

describe('every recipe', () => {
  it('costs exactly what the table says and gives as many', () => {
    for (const r of RECIPES) {
      const sim = game({ wood: 10, metal: 10, parts: 10, cloth: 10, fuel: 5, chem: 5 });
      workshop(sim);
      sim.s.player.slots[0] = r.from ? makeStack(r.from) : null;
      const own = has(sim, r.makes);
      const before = MATERIALS.map(m => owned(sim.s, m));
      expect(canCraft(sim, r.id), r.id).toBe('');
      sim.bus.clear();
      give(sim, { type: 'craft', id: r.id });
      go(sim, r.time + 0.1);
      expect(has(sim, r.makes) - own, r.id).toBe(r.n);
      expect(
        before.map((n, k) => n - owned(sim.s, MATERIALS[k])),
        r.id,
      ).toEqual(MATERIALS.map(m => r.cost[m] ?? 0));
      if (r.from) expect(has(sim, r.from), r.id).toBe(0);
      expect([...sim.bus.type.subarray(0, sim.bus.n)], r.id).toContain(Ev.Crafted);
    }
  });

  it('is known by its id, and unknown ones do nothing', () => {
    expect(recipeOf('nails')?.n).toBe(40);
    expect(recipeOf('tank')).toBeNull();
    const sim = game({ wood: 10 });
    give(sim, { type: 'craft', id: 'tank' });
    expect(sim.s.player.action).toBeNull();
  });
});

describe('the truck', () => {
  function truck(sim: Sim, x: number, y: number): Vehicle {
    const v = { id: 0, kind: 'truck', x, y, bumper: false, spot: false, bed: false } as Vehicle;
    v.store = new Array(BAG.truck).fill(null);
    sim.s.vehicles.push(v);
    return v;
  }

  it('gets bumper, lamp and a bigger bed at a level 3 bench while it stands in the base', () => {
    const sim = game({ wood: 12, metal: 22, parts: 2 });
    const { base } = sim.s;
    expect(canUpgradeTruck(sim, 'bed')).toBe('why.truckAway');
    const v = truck(sim, base.x + 900, base.y);
    expect(canUpgradeTruck(sim, 'bed')).toBe('why.truckAway');
    v.x = base.x + 100;
    expect(canUpgradeTruck(sim, 'bed')).toBe('why.bench3');
    place(sim, 'workbench', 106, 108, 0, { level: 3 });
    for (const part of ['bed', 'bumper', 'spot'] as const) {
      give(sim, { type: 'truckUpgrade', part });
      go(sim, CRAFT.truckTime + 0.1);
      expect(v[part], part).toBe(true);
      expect(canUpgradeTruck(sim, part)).toBe('why.truckHas');
    }
    expect(v.store).toHaveLength(BAG.truckBig);
    // All that was in the bag is used up to the last screw.
    const all = Object.values(TRUCK_UPGRADES) as Cost[];
    for (const m of ['wood', 'metal', 'parts'] as const)
      expect(has(sim, m), m).toBe({ wood: 12, metal: 22, parts: 2 }[m] - all.reduce((n, c) => n + (c[m] ?? 0), 0));
  });
});

describe('gunsmith', () => {
  const A = BAG.hot;

  it('fits extras where they belong and takes them off again', () => {
    const sim = game();
    const { slots } = sim.s.player;
    (['silencer', 'bigmag', 'shotgun', 'silencer'] as const).forEach((id, k) => (slots[A + k] = makeStack(id)));
    slots[1] = { ...makeStack('pistol'), mag: 12 };
    give(sim, { type: 'fit', i: 1, mod: A }, { type: 'fit', i: 1, mod: A + 1 });
    expect(slots[1]).toMatchObject({ mods: ['silencer', 'bigmag'], left: AIM.silencerShots });
    give(sim, { type: 'fit', i: A + 2, mod: A + 3 });
    expect(said(sim)).toContain('why.fit');
    give(sim, { type: 'fit', i: 1, mod: A + 3 });
    expect(said(sim)).toContain('why.fitted');

    slots[1]!.mag = 18;
    slots[1]!.left = 7;
    give(sim, { type: 'fit', i: 1, mod: -2 });
    expect(slots[1]).toMatchObject({ mods: ['silencer'], mag: 12 });
    expect([has(sim, 'bigmag'), has(sim, 'ammo9')]).toEqual([1, 6]);
    give(sim, { type: 'fit', i: 1, mod: -1 });
    expect(slots[1]!.mods).toEqual([]);
    expect(slots.some(q => q?.id === 'silencer' && q.left === 7)).toBe(true);
  });

  it('looks after a worn weapon at the bench for one metal', () => {
    const sim = game({ metal: 2 });
    const { slots } = sim.s.player;
    slots[0]!.q = 0.2;
    give(sim, { type: 'service', i: 0 });
    expect(said(sim)).toEqual(['why.bench1']);
    place(sim, 'workbench', 106, 108);
    give(sim, { type: 'service', i: 0 });
    expect(slots[0]!.q).toBe(1);
    expect(has(sim, 'metal')).toBe(1);
    give(sim, { type: 'service', i: 0 });
    expect(said(sim)).toContain('why.good');
    expect(has(sim, 'metal')).toBe(1);
  });
});

describe('the first day', () => {
  const DAY_ONE = [clock, player, interact, items, needs, loot, craft, build, power, home];
  const LANE = 113 * TILE;
  const ROW = [
    'crate',
    'wardrobe',
    'chestDrawers',
    'crates',
    'wardrobe',
    'crate',
    'counter',
    'wardrobe',
    'crates',
    'logs',
  ];

  /** The meadow with some furniture standing about south of the house. */
  function village(): World {
    const w = testWorld();
    ROW.forEach((kind, k) => addProp(w, kind, (89 + k * 3) * TILE, LANE - 24));
    return w;
  }
  const step = (sim: Sim, input: Partial<InputFrame> = {}): void => run(sim, 1, input, DAY_ONE);

  /** Walks there in a straight line like somebody with a thumb on the stick. */
  function walk(sim: Sim, x: number, y: number): void {
    const { player: p } = sim.s;
    for (let k = 0; k < 1800; k++) {
      const d = Math.sqrt((x - p.x) ** 2 + (y - p.y) ** 2);
      if (d < 3) return;
      step(sim, { mx: (x - p.x) / d, my: (y - p.y) / d, ax: x - p.x, ay: y - p.y });
    }
    throw new Error('lost on the way');
  }
  function work(sim: Sim, cmd: Command): void {
    step(sim, { cmds: [cmd] });
    while (sim.s.player.mode === 'act') step(sim);
  }

  /** Searches one place after the other and makes things as soon as there is enough for them. */
  function spend(sim: Sim): void {
    const { s } = sim;
    const { player: p } = s;
    p.slots.fill(null);
    const todo = new Set(['bandage', 'torch']);
    for (let k = 0; k < ROW.length; k++) {
      walk(sim, (89 + k * 3) * TILE, LANE);
      step(sim, { ay: -1, ax: 0 });
      for (let n = 0; n < 240 && !p.box; n++) step(sim, { buttons: Btn.Interact, ax: 0, ay: -1 });
      step(sim);
      if (p.box) step(sim, { cmds: [{ type: 'takeAll' }] });
      for (const id of todo) {
        if (canCraft(sim, id) !== '') continue;
        work(sim, { type: 'craft', id });
        todo.delete(id);
      }
      if (todo.size === 0 && countIn(p.slots, 'wood') >= STRUCTURES.barricade.cost.wood!) break;
    }
    walk(sim, 103.5 * TILE, 108 * TILE);
    work(sim, { type: 'build', kind: 'barricade', x: 103, y: 106, rot: 0 });
  }

  it('is long enough to turn an empty bag into a barricade, a torch and a bandage', () => {
    for (let seed = 1; seed <= 8; seed++) {
      const sim = testSim({ seed }, DAY_ONE, village());
      spend(sim);
      const { s } = sim;
      expect(
        s.structures.map(st => st?.kind),
        `seed ${seed}`,
      ).toEqual(['barricade']);
      expect(s.player.stats['crafted'], `seed ${seed}`).toBe(2);
      for (const id of ['torch', 'bandage'] as const) expect(countIn(s.player.slots, id)).toBeGreaterThan(0);
      expect(s.day).toBe(1);
      expect(partOf(s.t)).toBeLessThanOrEqual(Part.Day);
    }
  });

  /** Paths of everything that a save file could not hold. */
  function strange(v: unknown, path = 's'): string[] {
    if (v === null || typeof v === 'string' || typeof v === 'boolean') return [];
    if (typeof v === 'number') return Number.isFinite(v) ? [] : [path];
    if (ArrayBuffer.isView(v)) return [];
    if (v instanceof Map)
      return [...v].flatMap(([k, q]) => [...strange(k, path), ...strange(q, `${path}.${String(k)}`)]);
    if (Array.isArray(v) || Object.getPrototypeOf(v) === Object.prototype)
      return Object.entries(v as object).flatMap(([k, q]) => strange(q, `${path}.${k}`));
    return [path];
  }

  it('leaves plain data behind, and a loaded copy goes on exactly the same way', () => {
    const sim = testSim({ seed: 3 }, DAY_ONE, village());
    spend(sim);
    const { s } = sim;
    place(sim, 'generator', 101, 109, 0, { fuel: 1.01 });
    place(sim, 'projector', 100, 109);
    place(sim, 'campfire', 105, 109, 0, { fuel: 20 });
    place(sim, 'chest', 104, 111, 0, { store: [makeStack('cloth', 4), null] });
    s.player.slots[20] = { ...makeStack('pistol'), mods: ['silencer'], left: 9 };
    step(sim, { cmds: [{ type: 'use', i: s.player.slots.findIndex(q => q?.id === 'torch') }] });
    step(sim, { cmds: [{ type: 'craft', id: 'bandage', n: 2 }] });
    for (let k = 0; k < 40; k++) step(sim);
    expect(strange(s)).toEqual([]);

    const saved = structuredClone(sealState(sim));
    for (let k = 0; k < 1500; k++) step(sim);
    expect(sim.s.news.map(n => n.key)).toEqual(expect.arrayContaining(['say.lowFuel', 'say.out.campfire']));
    const copy = openSim(saved, village(), DAY_ONE, false);
    for (let k = 0; k < 1500; k++) step(copy);
    expect(sealState(copy)).toEqual(sealState(sim));
  });
});
