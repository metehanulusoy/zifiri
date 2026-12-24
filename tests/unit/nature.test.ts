import { describe, expect, it } from 'vitest';
import type { ItemId } from '../../src/data/items.ts';
import { CHOP, CHOP_KINDS, CHOPS, FISHING, FORAGE, TEA, WATER } from '../../src/data/nature.ts';
import { NOISE } from '../../src/data/player.ts';
import { ZOMBIES } from '../../src/data/zombies.ts';
import { countIn, makeStack } from '../../src/sim/bag.ts';
import { Ev } from '../../src/sim/bus.ts';
import { clock } from '../../src/sim/clock.ts';
import { openSim } from '../../src/sim/create.ts';
import { Btn } from '../../src/sim/input.ts';
import { interact } from '../../src/sim/interact.ts';
import { findsNear, floatOf, nature } from '../../src/sim/nature.ts';
import { isIndoors } from '../../src/sim/light.ts';
import { From } from '../../src/sim/noise.ts';
import { player } from '../../src/sim/player.ts';
import type { Sim } from '../../src/sim/sim.ts';
import { addProp } from '../../src/world/builder.ts';
import { Edge, Ground, MAP, TILE, type World } from '../../src/world/grid.ts';
import { HOUSE, run, testSim, testWorld } from '../helpers.ts';
import { events, zombie } from './vehicle-kit.ts';

const SYSTEMS = [clock, player, interact, nature];
const E = { buttons: Btn.Interact };

const go = (sim: Sim, ticks: number, input = {}): void => run(sim, ticks, input, SYSTEMS);
/** Holds the key for some seconds and lets go. */
function hold(sim: Sim, seconds: number): void {
  go(sim, Math.round(seconds * 60), E);
  go(sim, 5);
}

/** The player with an axe, `gap` pixels west of a thing at (2000, 2000), looking at it. */
function beside(kind: string | null, gap = 14, w: World = testWorld()): { sim: Sim; prop: number } {
  const prop = kind ? addProp(w, kind, 2000, 2000) : -1;
  const sim = testSim({}, SYSTEMS, w);
  Object.assign(sim.s.player, { x: 2000 - gap, y: 2000, angle: 0, hot: 0 });
  sim.s.player.slots.fill(null);
  sim.s.player.slots[0] = makeStack('axe');
  go(sim, 5);
  return { sim, prop };
}

const woodAround = (sim: Sim): number =>
  sim.s.drops.filter(d => d.stack.id === 'wood').reduce((n, d) => n + d.stack.n, 0);
const holds = (sim: Sim, id: ItemId): number => countIn(sim.s.player.slots, id);
const said = (sim: Sim): string[] => sim.s.news.map(n => n.key);

describe('chopping', () => {
  it('fells a tree with several blows and leaves 6 to 9 wood and a stump', () => {
    for (const kind of ['pine', 'tree', 'deadTree'] as const) {
      const { sim, prop } = beside(kind);
      expect(sim.s.player.focus).toMatchObject({ kind: 'chop', label: 'act.chop' });
      hold(sim, CHOPS[kind].blows * CHOP.blow + 1.2);
      const blows = events(sim, Ev.Chop);
      expect(blows.filter(e => sim.bus.a(e) === 0)).toHaveLength(CHOPS[kind].blows);
      const last = blows.filter(e => sim.bus.a(e) === 1);
      expect(last).toHaveLength(1);
      expect(sim.bus.c(last[0])).toBe(prop);
      expect(CHOP_KINDS[sim.bus.d(last[0])]).toBe(kind);
      expect(sim.world.props[prop].kind).toBe('stump');
      expect(woodAround(sim)).toBeGreaterThanOrEqual(6);
      expect(woodAround(sim)).toBeLessThanOrEqual(9);
    }
  });

  it('keeps the eyes on the trunk while the axe swings, wherever the mouse points', () => {
    const { sim } = beside('tree');
    const { player: p } = sim.s;
    go(sim, 40, { ...E, ax: -1 });
    expect(p.mode).toBe('act');
    expect(Math.abs(p.angle)).toBeLessThan(0.1);
    go(sim, 2, { ax: -1 });
    expect(Math.abs(p.angle)).toBeGreaterThan(3);
  });

  it('opens the way for good, also after loading', () => {
    const { sim, prop } = beside('tree');
    const w = sim.world;
    const cell = (w.props[prop].y / 8) * 512 + w.props[prop].x / 8;
    expect(w.solid[cell]).not.toBe(0);
    hold(sim, 5);
    expect(w.solid[cell]).toBe(0);
    // A fresh map from the seed has the tree again; the save takes it out.
    const fresh = testWorld();
    addProp(fresh, 'tree', 2000, 2000);
    const again = openSim(sim.s, fresh, SYSTEMS, false);
    expect(again.world.props[prop].kind).toBe('stump');
    expect(fresh.solid[cell]).toBe(0);
  });

  it('keeps a tree that is falling while the game is saved', () => {
    const { sim } = beside('pine');
    go(sim, Math.ceil((4 + CHOP.lands) * CHOP.blow * 60) + 2, E);
    expect(events(sim, Ev.Chop).some(e => sim.bus.a(e) === 1)).toBe(true);
    expect(woodAround(sim)).toBe(0);
    const fresh = testWorld();
    addProp(fresh, 'pine', 2000, 2000);
    const again = openSim(sim.s, fresh, SYSTEMS, false);
    go(again, 60);
    expect(woodAround(again)).toBeGreaterThanOrEqual(6);
    expect(Object.keys(again.s.story.flags).some(k => k.startsWith('fell'))).toBe(false);
  });

  it('needs the axe in the hand', () => {
    const { sim } = beside('pine');
    sim.s.player.slots[0] = makeStack('crowbar');
    sim.s.player.slots[8] = makeStack('axe');
    go(sim, 5);
    expect(sim.s.player.focus).toBeNull();
  });

  it('keeps the notch when somebody pauses, and costs breath, edge and silence', () => {
    const { sim } = beside('tree');
    hold(sim, 2);
    expect(events(sim, Ev.Chop)).toHaveLength(4);
    expect(sim.s.player.stamina).toBeLessThan(80);
    expect(sim.s.player.slots[0]?.q).toBeLessThan(1);
    const loud = events(sim, Ev.Noise).filter(e => sim.bus.b(e) === From.Work);
    expect(loud).toHaveLength(4);
    expect(sim.bus.a(loud[0])).toBe(NOISE.chop);
    hold(sim, 1.5);
    expect(events(sim, Ev.Chop).filter(e => sim.bus.a(e) === 0)).toHaveLength(CHOPS.tree.blows);
  });

  it('sinks the arms when the breath is gone', () => {
    const { sim } = beside('tree');
    sim.s.player.stamina = 15;
    hold(sim, 4);
    expect(events(sim, Ev.Chop)).toHaveLength(3);
    expect(sim.world.props.some(p => p.kind === 'stump')).toBe(false);
  });

  it('falls away from the axe, on whoever stands there', () => {
    const { sim } = beside('pine');
    const under = zombie(sim, 'walker', 2030, 2004);
    const aside = zombie(sim, 'walker', 2000, 2040);
    hold(sim, 5);
    const last = events(sim, Ev.Chop).find(e => sim.bus.a(e) === 1)!;
    expect(Math.abs(sim.bus.b(last))).toBeLessThan(0.1);
    expect(sim.s.zombies.alive[under]).toBe(0);
    expect(sim.s.zombies.hp[aside]).toBe(ZOMBIES.walker.hp);
    expect(sim.s.drops.every(d => d.x > 2000)).toBe(true);
  });

  it('never throws wood behind a wall', () => {
    const w = testWorld();
    for (let y = 110; y < 140; y++) w.edgeW[y * MAP + 126] = Edge.Wall;
    const { sim } = beside('pine', 14, w);
    hold(sim, 5);
    expect(woodAround(sim)).toBeGreaterThanOrEqual(6);
    for (const d of sim.s.drops) expect(d.x).toBeLessThan(126 * 16 - 3);
  });

  it('reaches over a garden fence, but not through a house wall', () => {
    for (const [edge, open] of [
      [Edge.Fence, true],
      [Edge.Wall, false],
      [Edge.Window, false],
    ] as const) {
      const w = testWorld();
      w.edgeW[125 * MAP + 125] = edge;
      addProp(w, 'tree', 2008, 2008);
      const sim = testSim({}, SYSTEMS, w);
      Object.assign(sim.s.player, { x: 1993, y: 2008, angle: 0, hot: 0 });
      sim.s.player.slots.fill(null);
      sim.s.player.slots[0] = makeStack('axe');
      go(sim, 5);
      expect(sim.s.player.focus?.kind === 'chop', `edge ${edge}`).toBe(open);
    }
  });

  it('splits logs only after they were searched', () => {
    const { sim, prop } = beside('logs', 24);
    expect(sim.s.player.focus).toBeNull();
    sim.s.boxes.set(prop, { items: [null, null], day: 1 });
    go(sim, 5);
    expect(sim.s.player.focus?.label).toBe('act.chopLogs');
    hold(sim, 3);
    expect(sim.world.props[prop].kind).toBe('gone');
    expect(woodAround(sim)).toBeGreaterThanOrEqual(3);
    expect(woodAround(sim)).toBeLessThanOrEqual(5);
  });
});

/** Goes on to the next morning. */
function nextDay(sim: Sim): void {
  sim.s.t = 1e9;
  go(sim, 2);
}

describe('water', () => {
  it('comes from a well a few times a day', () => {
    const { sim } = beside('well', 24);
    for (let i = 0; i < 5; i++) hold(sim, WATER.time + 0.1);
    expect(holds(sim, 'water')).toBe(WATER.well);
    expect(said(sim)).toContain('say.wellLow');
    nextDay(sim);
    expect(sim.s.day).toBe(2);
    hold(sim, WATER.time + 0.1);
    expect(holds(sim, 'water')).toBe(WATER.well + 1);
  });

  it('comes from the shore, and quenches thirst when the bag is full', () => {
    const w = testWorld();
    for (let y = 120; y < 130; y++) for (let x = 126; x < 132; x++) w.ground[y * MAP + x] = Ground.Water;
    const { sim } = beside(null, 2, w);
    const { player: p } = sim.s;
    expect(p.focus).toMatchObject({ kind: 'water', label: 'act.water' });
    p.slots.forEach((q, i) => (p.slots[i] = q ?? makeStack('clock')));
    p.water = 30;
    hold(sim, WATER.time + 0.1);
    expect(p.water).toBeGreaterThan(79);
    p.slots[9] = null;
    for (let i = 0; i < 4; i++) hold(sim, WATER.time + 0.1);
    expect(holds(sim, 'water')).toBe(WATER.shore - 1);
    expect(said(sim)).toContain('say.bankMuddy');
  });
});

describe('fishing', () => {
  function atTheLake(tiles = 12): Sim {
    const w = testWorld();
    for (let y = 115; y < 135; y++) for (let x = 128; x < 128 + tiles; x++) w.ground[y * MAP + x] = Ground.Water;
    w.spots.push({ kind: 'fish', x: 2030, y: 2000, region: 5, building: 0, n: 0, angle: 0 });
    return beside(null, 0, w).sim;
  }

  it('hints at a rod once, then takes ten seconds and a handful of catches a day', () => {
    const sim = atTheLake();
    sim.s.player.x = 2010;
    go(sim, 40);
    expect(said(sim)).toEqual(['say.needRod']);
    sim.s.player.slots[8] = makeStack('rod');
    go(sim, 5);
    expect(sim.s.player.focus).toMatchObject({ kind: 'fish', hold: 10 });
    go(sim, 60 * 5, E);
    expect(floatOf(sim)).toMatchObject({ bite: false });
    expect(floatOf(sim)!.x).toBeGreaterThan(2048);
    go(sim, 60 * 4 + 30, E);
    expect(floatOf(sim)!.bite).toBe(true);
    go(sim, 40, E);
    expect(floatOf(sim)).toBeNull();
    go(sim, 5);
    expect(said(sim).filter(k => k.startsWith('say.fish.'))).toHaveLength(1);
    for (let i = 0; i < 4; i++) hold(sim, FISHING.time + 0.2);
    expect(said(sim).filter(k => k.startsWith('say.fish.'))).toHaveLength(FISHING.perDay);
    expect(said(sim)).toContain('say.fishGone');
    expect(sim.s.player.focus?.kind).not.toBe('fish');
  });

  it('casts far out over a lake and shorter over a brook, always into the water, and looks there', () => {
    const cast = (tiles: number): number => {
      const sim = atTheLake(tiles);
      sim.s.player.x = 2010;
      sim.s.player.slots[8] = makeStack('rod');
      go(sim, 5);
      go(sim, 60, { ...E, ax: -1 });
      const { x, y } = floatOf(sim)!;
      expect(sim.world.ground[Math.floor(y / TILE) * MAP + Math.floor(x / TILE)]).toBe(Ground.Water);
      expect(Math.abs(sim.s.player.angle)).toBeLessThan(0.2);
      return Math.hypot(x - 2030, y - 2000);
    };
    expect(cast(12)).toBeCloseTo(FISHING.cast, 0);
    expect(cast(2)).toBeLessThan(45);
    expect(cast(1)).toBeLessThan(30);
  });

  it('brings one meal most of the time', () => {
    const sim = atTheLake();
    sim.s.player.x = 2010;
    sim.s.player.slots[8] = makeStack('rod');
    const deed = nature.deeds!.find(d => d.kind === 'fish')!;
    let food = 0;
    for (let i = 0; i < 400; i++) {
      deed.done(sim, 0);
      food += holds(sim, 'food');
      sim.s.player.slots.forEach((q, k) => q?.id !== 'rod' && (sim.s.player.slots[k] = null));
    }
    expect(food / 400).toBeGreaterThan(0.7);
    expect(food / 400).toBeLessThan(1);
  });
});

describe('tea and small finds', () => {
  it('gives tea now and then, and lets every bush rest', () => {
    const w = testWorld();
    for (let y = 100; y < 140; y++) for (let x = 125; x < 145; x++) addProp(w, 'tea', x * 16 + 8, y * 16 + 8);
    const { sim } = beside(null, 0, w);
    const { player: p } = sim.s;
    let picks = 0;
    for (let y = 1700; y < 2100 && holds(sim, 'tea') < TEA.perDay; y += 16) {
      p.y = y;
      go(sim, 5);
      if (p.focus?.kind === 'tea') picks++;
      hold(sim, TEA.time + 0.1);
    }
    expect(holds(sim, 'tea')).toBe(TEA.perDay);
    expect(picks).toBeGreaterThan(TEA.perDay);
    go(sim, 5);
    expect(p.focus).toBeNull();
    expect(new Set(said(sim))).toEqual(new Set(['say.tea', 'say.teaNone']));
  });

  it('hides chestnuts under some trees, others on other days, and only a few a day', () => {
    const w = testWorld();
    for (let i = 0; i < 400; i++) addProp(w, 'tree', 400 + (i % 20) * 40, 3000 + Math.floor(i / 20) * 40);
    const { sim } = beside(null, 0, w);
    const places = (): string[] => {
      const out: string[] = [];
      findsNear(sim, 800, 3400, 900, (x, y, kind) => out.push(`${kind}${x.toFixed(1)},${y.toFixed(1)}`));
      return out;
    };
    const today = places();
    expect(today.length).toBeGreaterThan(6);
    expect(today.length).toBeLessThan(40);
    sim.s.player.slots[0] = null;
    for (const p of today.slice(0, 5)) {
      const [x, y] = p.slice(4).split(',').map(Number);
      Object.assign(sim.s.player, { x: x + 8, y });
      go(sim, 5);
      hold(sim, FORAGE.time + 0.1);
    }
    expect(holds(sim, 'food')).toBe(FORAGE.perDay);
    expect(said(sim)).toEqual(Array(FORAGE.perDay).fill('say.pick.tree'));
    expect(places()).toEqual([]);
    nextDay(sim);
    expect(places().length).toBeGreaterThan(6);
    expect(places()).not.toEqual(today);
  });

  it('lets no chestnut roll through the wall of a house', () => {
    const w = testWorld();
    for (let i = 0; i < 12; i++) addProp(w, 'tree', (HOUSE.x + 0.5 + i * 0.6) * TILE, HOUSE.y * TILE - 6);
    const { sim } = beside(null, 0, w);
    let found = 0;
    let inside = 0;
    for (sim.s.day = 1; sim.s.day < 100; sim.s.day++)
      findsNear(sim, (HOUSE.x + 4) * TILE, HOUSE.y * TILE, 200, (x, y) => {
        found++;
        if (isIndoors(sim, x, y)) inside++;
      });
    expect(found).toBeGreaterThan(20);
    expect(inside).toBe(0);
  });

  it('forgets old marks', () => {
    const { sim } = beside('well', 24);
    hold(sim, WATER.time + 0.1);
    const marks = (): number => Object.keys(sim.s.story.flags).filter(k => k.startsWith('n:')).length;
    expect(marks()).toBe(1);
    for (let i = 0; i < 4; i++) nextDay(sim);
    expect(marks()).toBe(0);
  });
});
