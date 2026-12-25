import { describe, expect, it } from 'vitest';
import { Rng } from '../../src/core/rng.ts';
import { BAG, ITEMS, type ItemId } from '../../src/data/items.ts';
import { CONTAINERS, type ContainerKind } from '../../src/data/loot-def.ts';
import { HANDS, INCOME, LOOT, OUTINGS, PROMISES, REGION_MIX, SEARCH, SHELLS_FROM } from '../../src/data/loot.ts';
import { NOISE } from '../../src/data/player.ts';
import { REGION_KEYS, type RegionKey } from '../../src/data/regions.ts';
import { countIn, makeStack } from '../../src/sim/bag.ts';
import { Cause, Ev } from '../../src/sim/bus.ts';
import { clock } from '../../src/sim/clock.ts';
import type { NewGame } from '../../src/sim/create.ts';
import { layDown } from '../../src/sim/economy/drops.ts';
import { contents, hasSeen, haul } from '../../src/sim/economy/haul.ts';
import { hurtPlayer } from '../../src/sim/hurt.ts';
import { Btn } from '../../src/sim/input.ts';
import { interact } from '../../src/sim/interact.ts';
import { items } from '../../src/sim/items.ts';
import { containerOf, isDarkRoom, loot } from '../../src/sim/loot.ts';
import type { Sim } from '../../src/sim/sim.ts';
import type { Stack } from '../../src/sim/state.ts';
import { dayLength } from '../../src/sim/time.ts';
import { addProp, setSideEdge } from '../../src/world/builder.ts';
import { Edge, MAP, Side, TILE, type World } from '../../src/world/grid.ts';
import { generateTown } from '../../src/world/town.ts';
import { HOUSE, order, place, run, testSim, testWorld } from '../helpers.ts';

const LIST = [clock, interact, items, loot];
const meadow = testWorld();

/** A game without systems: enough to open a thousand cupboards. */
const game = (seed: number, more: Partial<NewGame> = {}): Sim => testSim({ seed, ...more }, [], meadow);

/** Lets the player stand somewhere and hold the interact key; returns the events meanwhile as [type, a]. */
function hold(sim: Sim, seconds: number, x = sim.s.player.x, y = sim.s.player.y): [number, number][] {
  const { player: p } = sim.s;
  p.x = x;
  p.y = y;
  run(sim, 1, {}, LIST);
  sim.bus.clear();
  const seen: [number, number][] = [];
  for (let k = 0; k < Math.ceil(seconds * 60) + 2; k++) {
    run(sim, 1, { buttons: Btn.Interact }, LIST);
    for (let e = 0; e < sim.bus.n; e++) seen.push([sim.bus.type[e], sim.bus.a(e)]);
    sim.bus.clear();
  }
  run(sim, 1, {}, LIST);
  return seen;
}

/** Beside the crate of the meadow. */
const CRATE = { x: 90 * TILE, y: 110 * TILE + 16 };

describe('loot tables', () => {
  it('know every kind of place and are possible to roll', () => {
    expect(Object.keys(LOOT).sort()).toEqual([...CONTAINERS].sort());
    for (const kind of CONTAINERS) {
      const { rolls, time, entries } = LOOT[kind];
      expect(rolls[0], kind).toBeLessThanOrEqual(rolls[1]);
      expect(rolls[1] + SEARCH.darkBonus, kind).toBeLessThanOrEqual(Math.max(entries.length, 2));
      expect(time, kind).toBeGreaterThanOrEqual(1.5);
      expect(time, kind).toBeLessThanOrEqual(3);
      for (const e of entries) {
        expect(ITEMS[e.id], `${kind} ${e.id}`).toBeDefined();
        expect(e.n[0] >= 1 && e.n[0] <= e.n[1] && e.weight > 0, `${kind} ${e.id}`).toBe(true);
      }
    }
  });

  /** Every place of a town that can be searched, by region, with a mark for those in dark rooms. */
  function placesIn(w: World): Map<RegionKey, [ContainerKind, boolean][]> {
    const out = new Map<RegionKey, [ContainerKind, boolean][]>(REGION_KEYS.map(key => [key, []]));
    w.props.forEach((p, i) => {
      const kind = containerOf(w, i);
      const region = w.region[Math.floor(p.y / TILE) * MAP + Math.floor(p.x / TILE)];
      if (kind && kind !== 'safe' && region) out.get(REGION_KEYS[region - 1])!.push([kind, isDarkRoom(w, i)]);
    });
    return out;
  }

  it('bring the daily income of the brief within 15 percent in the towns the game makes', () => {
    const [towns, games, pockets] = [3, 40, 3];
    const sum = {} as Record<ItemId, number>;
    const sim = game(1);
    const way = new Rng(1, 'way');
    for (let seed = 1; seed <= towns; seed++) {
      const places = placesIn(generateTown(seed));
      for (const [key, list] of places) {
        const known = list.filter(([kind]) => REGION_MIX[key][kind]).length;
        expect(known / list.length, `scavengers know ${key}`).toBeGreaterThan(0.8);
      }
      for (let g = 0; g < games; g++) {
        sim.s.player.stats = {};
        const left = new Map([...places].map(([key, list]) => [key, way.shuffle([...list])]));
        OUTINGS.forEach((out, day) => {
          sim.s.day = day + 1;
          for (let k = 0; k < INCOME.searches; k++) {
            const place = k < pockets ? undefined : left.get(out[k % out.length])!.pop();
            const [kind, dark] = place ?? ['body', false];
            for (const q of contents(sim, kind, [], dark)) sum[q.id] = (sum[q.id] ?? 0) + q.n;
          }
        });
      }
    }
    for (const [id, want] of Object.entries(INCOME.perDay) as [ItemId, number][]) {
      const days = id === 'shells' ? OUTINGS.length + 1 - SHELLS_FROM : OUTINGS.length;
      const share = sum[id] / towns / games / days / want;
      expect(share, `${id}: ${(share * 100).toFixed(0)} %`).toBeGreaterThan(0.85);
      expect(share, `${id}: ${(share * 100).toFixed(0)} %`).toBeLessThan(1.15);
    }
  });

  it('give more on easy and less when the custom rules say so', () => {
    const wood = (more: Partial<NewGame>): number => {
      const sim = game(2, more);
      let n = 0;
      for (let k = 0; k < 2000; k++) for (const q of contents(sim, 'logs')) n += q.n;
      return n / 2000;
    };
    const normal = wood({});
    expect(wood({ difficulty: 'easy' }) / normal).toBeCloseTo(1.2, 1);
    expect(wood({ mode: 'custom', custom: { loot: 0.5 } }) / normal).toBeCloseTo(0.5, 1);
  });
});

describe('promises', () => {
  it('never lets three places in a row be empty', () => {
    // Not even where everything found is rounded away.
    for (const more of [{}, { difficulty: 'nightmare' as const, custom: { loot: 0 } }]) {
      let row = 0;
      let empty = 0;
      const sim = game(5, more);
      const way = new Rng(5, 'way');
      for (let k = 0; k < 4000; k++) {
        const kind = CONTAINERS[way.int(CONTAINERS.length)];
        row = contents(sim, kind).length === 0 ? row + 1 : 0;
        if (row > 0) empty++;
        expect(row).toBeLessThan(3);
      }
      expect(empty).toBeGreaterThan(0);
    }
  });

  it('never lets the first place of a game be empty', () => {
    // It teaches what searching is good for.
    for (let seed = 1; seed <= 60; seed++)
      expect(contents(game(seed), 'drawer').length, `${seed}`).toBeGreaterThan(0);
  });

  it('hands out the gifts of the world every time, on top of the rest', () => {
    const sim = game(6, { mode: 'custom', custom: { loot: 0 } });
    for (let k = 0; k < 60; k++) {
      const got = contents(sim, 'locker', [
        { id: 'pistol', n: 1 },
        { id: 'ammo9', n: 24 },
      ]);
      expect(got[0].id).toBe('pistol');
      expect(got[1]).toMatchObject({ id: 'ammo9', n: 24 });
    }
  });

  it('has a pistol for everybody on day 2 and a shotgun on day 4, once', () => {
    for (const { id, day, ammo } of PROMISES) {
      for (let seed = 1; seed <= 20; seed++) {
        const sim = game(seed);
        sim.s.day = day - 1;
        contents(sim, 'locker');
        if (hasSeen(sim.s, id)) continue;
        sim.s.day = day;
        // A pile of logs is no place for a gun, a locker is.
        expect(contents(sim, 'logs').some(q => q.id === id)).toBe(false);
        for (const other of PROMISES) if (other.id !== id) sim.s.player.stats['seen.' + other.id] = 1;
        const got = contents(sim, 'locker');
        expect(got.map(q => q.id)).toEqual(expect.arrayContaining([id, ammo]));
        expect(hasSeen(sim.s, id)).toBe(true);
      }
      expect(day).toBe(id === 'pistol' ? 2 : 4);
    }
  });

  it('never leaves a dark room empty and puts one thing more there', () => {
    const sim = game(4);
    const times = 600;
    let light = 0;
    let dark = 0;
    for (let k = 0; k < times; k++) {
      light += contents(sim, 'drawer').length;
      const found = contents(sim, 'drawer', [], true);
      expect(found.length).toBeGreaterThan(0);
      dark += found.length;
    }
    expect((dark - light) / times).toBeGreaterThan(0.85);
  });

  it('sends scouts home with one thing more when they are good', () => {
    const sim = game(3);
    expect(haul(sim, 'industry', 3)).toHaveLength(3);
    sim.s.player.skills.push('goodScouts');
    expect(haul(sim, 'industry', 3)).toHaveLength(4);
  });
});

describe('searching', () => {
  it('takes the time of the table, rustles, and opens the box for the player to choose', () => {
    const sim = testSim({}, LIST);
    const { s } = sim;
    s.player.x = CRATE.x;
    s.player.y = CRATE.y;
    run(sim, 5, {}, LIST);
    expect(s.player.focus).toMatchObject({ kind: 'search', id: 0, label: 'do.search.crate', arg: '@box.crate' });
    const seen = hold(sim, LOOT.crate.time - 0.2);
    expect(s.player.box).toBeNull();
    expect(seen.filter(([t]) => t === Ev.SearchStart)).toHaveLength(1);
    expect(seen.filter(([t, a]) => t === Ev.Noise && a === NOISE.search).length).toBeGreaterThanOrEqual(2);

    // Letting go too early was in vain; holding on to the end is not.
    expect(s.boxes.size).toBe(0);
    const done = hold(sim, LOOT.crate.time);
    expect(done.filter(([t]) => t === Ev.SearchDone)).toHaveLength(1);
    expect(s.player.box).toEqual({ kind: 'prop', id: 0 });
    expect(s.boxes.get(0)!.items.length).toBeGreaterThanOrEqual(8);
    expect(countIn(s.player.slots, 'crowbar')).toBe(1);
    expect(s.player.slots.filter(q => q)).toHaveLength(1);

    order(sim, { type: 'takeAll' }, LIST);
    expect(s.player.box).toBeNull();
    expect(s.boxes.get(0)!.items.every(q => !q)).toBe(true);
    expect(s.player.slots.filter(q => q).length).toBeGreaterThan(1);
    run(sim, 5, {}, LIST);
    expect(s.player.focus).toBeNull();
  });

  it('opens a place with something left in it at once the next time', () => {
    const sim = testSim({}, LIST);
    const { s } = sim;
    hold(sim, LOOT.crate.time, CRATE.x, CRATE.y);
    order(sim, { type: 'closeBox' }, LIST);
    run(sim, 5, {}, LIST);
    expect(s.player.focus).toMatchObject({ kind: 'search', label: 'do.open', hold: 0 });
    const seen = hold(sim, 0);
    expect(s.player.box).toEqual({ kind: 'prop', id: 0 });
    expect(seen.some(([t]) => t === Ev.SearchDone)).toBe(false);
  });

  it('closes the box when the player walks away or is attacked', () => {
    const sim = testSim({}, LIST);
    const { s } = sim;
    hold(sim, LOOT.crate.time, CRATE.x, CRATE.y);
    expect(s.player.box).not.toBeNull();
    s.player.x += 90;
    run(sim, 1, {}, LIST);
    expect(s.player.box).toBeNull();
  });

  it('does not reach through walls', () => {
    const w = testWorld();
    // A cupboard at the inner side of the west wall; the player stands outside, a step away from it.
    addProp(w, 'kitchenUnit', 100.5 * TILE, 103.5 * TILE);
    const sim = testSim({}, LIST, w);
    const id = w.props.length - 1;
    expect(containerOf(w, id)).toBe('cupboard');
    sim.s.player.x = 100 * TILE - 7;
    sim.s.player.y = 103.5 * TILE;
    run(sim, 5, {}, LIST);
    expect(sim.s.player.focus).toBeNull();
    sim.s.player.x = 101.5 * TILE;
    run(sim, 5, {}, LIST);
    expect(sim.s.player.focus?.id).toBe(id);
  });

  it('keeps the safe shut until its number is known', () => {
    const w = testWorld();
    addProp(w, 'safe', 104.5 * TILE, 110 * TILE);
    const sim = testSim({}, LIST, w);
    sim.s.player.x = 104.5 * TILE;
    sim.s.player.y = 111.4 * TILE;
    run(sim, 5, {}, LIST);
    expect(sim.s.player.focus).toBeNull();
    sim.s.story.flags.safe = 1;
    run(sim, 5, {}, LIST);
    expect(sim.s.player.focus?.label).toBe('do.search.safe');
  });

  it('goes through the pockets of the dead once', () => {
    const sim = testSim({}, LIST);
    const { s } = sim;
    s.bodies.push({ x: s.player.x + 6, y: s.player.y, kind: 0, look: 0, angle: 0, t: 0, searched: false });
    // The third place after two empty ones holds something for sure.
    s.player.stats['loot.dry'] = 2;
    const seen = hold(sim, LOOT.body.time);
    expect(seen.filter(([t]) => t === Ev.SearchStart)).toHaveLength(1);
    expect(seen.find(([t]) => t === Ev.SearchDone)![1]).toBeGreaterThan(0);
    expect(s.bodies[0].searched).toBe(true);
    expect(s.player.slots.filter(q => q).length).toBeGreaterThan(1);
    run(sim, 5, {}, LIST);
    expect(s.player.focus).toBeNull();
  });

  it('lays the handbooks out on the first morning and never loses one', () => {
    const w = testWorld();
    const at = { x: 106 * TILE, y: 109 * TILE };
    w.spots.push({ kind: 'book', ...at, region: 3, building: 0, n: 1, angle: 0 });
    const sim = testSim({}, LIST, w);
    const books = (): number => sim.s.drops.filter(d => d.stack.id === 'book').length;
    expect(books()).toBe(1);
    loot.init!(sim, false);
    expect(books()).toBe(1);
    for (let k = 0; k < HANDS.mostDrops + 40; k++)
      layDown(sim, 500 + (k % 60) * 20, 500 + (k % 7) * 30, makeStack('axe'));
    expect([sim.s.drops.length, books()]).toEqual([HANDS.mostDrops, 1]);
    hold(sim, 0, at.x - 12, at.y);
    expect(countIn(sim.s.player.slots, 'book')).toBe(1);
  });

  it('tells dark rooms from rooms with a window', () => {
    const w = testWorld();
    addProp(w, 'kitchenUnit', 104.5 * TILE, 100.5 * TILE);
    const id = w.props.length - 1;
    for (let y = HOUSE.y; y < HOUSE.y + HOUSE.l; y++)
      w.room.fill(1, y * MAP + HOUSE.x, y * MAP + HOUSE.x + HOUSE.w);
    expect(isDarkRoom(w, id)).toBe(false);
    setSideEdge(w, w.buildings[0], Side.S, 5, Edge.Wall);
    expect(isDarkRoom(w, id)).toBe(true);
    expect(isDarkRoom(w, 0)).toBe(false);
  });
});

describe('chest and bag', () => {
  const said = (sim: Sim): string[] => sim.s.news.map(n => n.key);
  const has = (sim: Sim, id: ItemId): number => countIn(sim.s.player.slots, id);

  /** The player beside an open chest, with these things behind his quick slots. */
  function atChest(...stacks: Stack[]): Sim {
    const sim = testSim({}, LIST);
    stacks.forEach((stack, k) => (sim.s.player.slots[BAG.hot + k] = stack));
    const st = place(sim, 'chest', 104, 108, 0, { store: new Array(30).fill(null) });
    sim.s.player.box = { kind: 'chest', id: st.id };
    return sim;
  }
  const store = (sim: Sim): (Stack | null)[] => sim.s.structures[0]!.store!;

  it('stores everything but quick slots and rounds for the guns at hand', () => {
    const sim = atChest(makeStack('wood', 10), makeStack('ammo9', 40), makeStack('shells', 5));
    sim.s.player.slots[1] = makeStack('pistol');
    order(sim, { type: 'storeAll' }, LIST);
    expect(store(sim).flatMap(q => q?.id ?? [])).toEqual(['wood', 'shells']);
    expect(has(sim, 'ammo9')).toBe(40);
    expect(has(sim, 'pistol') + has(sim, 'crowbar')).toBe(2);
    order(sim, { type: 'takeAll' }, LIST);
    expect(store(sim).every(q => !q)).toBe(true);
    expect(has(sim, 'wood')).toBe(10);
    // A chest stays open for the next thing, a cupboard would have closed.
    expect(sim.s.player.box).not.toBeNull();
  });

  it('moves one stack at a time and says when there is no room', () => {
    const sim = atChest(makeStack('metal', 7));
    order(sim, { type: 'quickMove', from: 'bag', i: BAG.hot }, LIST);
    expect(store(sim)[0]).toMatchObject({ id: 'metal', n: 7 });
    sim.s.player.slots.fill(makeStack('wood', 10), 1);
    order(sim, { type: 'quickMove', from: 'box', i: 0 }, LIST);
    expect(store(sim)[0]?.n).toBe(7);
    expect(said(sim)).toContain('say.bagFull');
  });

  it('closes the lid when somebody bites', () => {
    const sim = atChest();
    hurtPlayer(sim, 1, Cause.Zombie, 0, 0);
    run(sim, 6, {}, LIST);
    expect(sim.s.player.box).toBeNull();
  });
});

describe('endless mode', () => {
  /** A meadow full of crates, all of them searched on the first day. */
  function searched(mode: 'endless' | 'story'): Sim {
    const w: World = testWorld();
    for (let k = 0; k < 60; k++) addProp(w, 'crate', (70 + k) * TILE, 140 * TILE);
    const sim = testSim({ mode }, LIST, w);
    for (let k = 1; k <= 60; k++) sim.s.boxes.set(k, { items: [null], day: 1 });
    return sim;
  }
  const dawnOf = (sim: Sim, day: number): void => {
    sim.s.day = day - 1;
    sim.s.t = dayLength(sim.s) - 1;
    run(sim, 1, {}, LIST);
    expect(sim.s.day).toBe(day);
  };
  const full = (sim: Sim): number => [...sim.s.boxes.values()].filter(b => b.day === 0).length;

  it('fills half of the emptied places again every five days', () => {
    const sim = searched('endless');
    for (const day of [2, 3, 4, 5]) dawnOf(sim, day);
    expect(full(sim)).toBe(0);
    dawnOf(sim, 6);
    expect(full(sim)).toBeGreaterThan(18);
    expect(full(sim)).toBeLessThan(42);
    const [prop] = [...sim.s.boxes].find(([, b]) => b.day === 0)!;
    hold(sim, LOOT.crate.time, sim.world.props[prop].x, 140 * TILE + 16);
    expect(sim.s.boxes.get(prop)!.day).toBe(6);
    // In the story what was searched stays empty.
    const story = searched('story');
    dawnOf(story, 6);
    expect(full(story)).toBe(0);
  });
});
