import { describe, expect, it } from 'vitest';
import { ANIMALS, BIRDS, CAT, HERDS } from '../../src/data/nature.ts';
import { WEAPON_IDS } from '../../src/data/weapons.ts';
import { animalsOf } from '../../src/sim/animals.ts';
import { makeStack } from '../../src/sim/bag.ts';
import { Ev } from '../../src/sim/bus.ts';
import { openSim } from '../../src/sim/create.ts';
import { editWorld, Layer } from '../../src/sim/gridmap.ts';
import { Btn } from '../../src/sim/input.ts';
import { From } from '../../src/sim/noise.ts';
import type { Sim } from '../../src/sim/sim.ts';
import { NIGHT_START } from '../../src/sim/time.ts';
import { addVehicle } from '../../src/sim/vehicle.ts';
import { Edge, MAP, TILE } from '../../src/world/grid.ts';
import { run, testSim, testWorld } from '../helpers.ts';
import { game, gap, go, of, put, single, SYSTEMS, wild } from './animal-kit.ts';
import { events, zombie } from './vehicle-kit.ts';

describe('who lives here', () => {
  it('is the same for a seed and a day, also after loading, and other on other days', () => {
    const places = (sim: Sim): string =>
      animalsOf(sim)
        .map(a => `${a.id}${a.kind}${a.homeX}`)
        .join();
    const sim = wild('game', 20);
    const today = places(sim);
    expect(places(wild('game', 20))).toBe(today);
    expect(places(openSim(sim.s, sim.world, SYSTEMS, false))).toBe(today);
    sim.s.t = 1e9;
    go(sim, 2);
    expect(sim.s.day).toBe(2);
    expect(places(sim)).not.toBe(today);
  });

  it('has rabbits in twos and threes, a deer or two, birds by day only and six cats', () => {
    const w = testWorld();
    w.areas.push(
      ...['station', 'market', 'school'].map((key, i) => ({
        id: 7 + i,
        key: key as 'market',
        x: 0,
        y: 0,
        w: 9,
        l: 9,
      })),
    );
    for (const [i, region] of [7, 8, 9].entries()) w.buildings.push({ ...w.buildings[0], id: 2 + i, region });
    const sim = wild('game', 20, w);
    const sizes = new Map<number, number>();
    for (const a of animalsOf(sim)) sizes.set(a.herd, (sizes.get(a.herd) ?? 0) + 1);
    for (const a of animalsOf(sim)) {
      if (a.kind === 'cat') continue;
      const [lo, hi] = a.kind === 'deer' ? HERDS.deer : HERDS.rabbits;
      expect(sizes.get(a.herd)).toBeGreaterThanOrEqual(lo);
      expect(sizes.get(a.herd)).toBeLessThanOrEqual(hi);
    }
    expect(of(sim, 'deer').length).toBeGreaterThan(3);
    expect(of(sim, 'rabbit').length).toBeGreaterThan(10);
    expect(of(sim, 'cat')).toHaveLength(HERDS.cats);
    const birds = wild('crow', 5);
    expect(of(birds, 'crow').length).toBeGreaterThanOrEqual(15);
    birds.s.t = NIGHT_START + 100;
    expect(of(openSim(birds.s, birds.world, SYSTEMS, false), 'crow')).toHaveLength(0);
  });

  it('has deer as well as rabbits in a small forest on every single day', () => {
    const { s, world } = wild('game', 9);
    for (s.day = 1; s.day <= 40; s.day++) {
      const today = openSim(s, world, SYSTEMS, false);
      const herds = (kind: 'deer' | 'rabbit'): number => new Set(of(today, kind).map(a => a.herd)).size;
      expect([4, 5]).toContain(herds('deer'));
      expect(herds('rabbit')).toBe(9 - herds('deer'));
    }
  });

  it('puts nobody under a roof, not even where the crows gather along a house', () => {
    const w = testWorld();
    const b = w.buildings[0];
    for (let i = 0; i < 24; i++) {
      const x = (b.x + (b.w * (i % 8)) / 7) * TILE;
      w.spots.push({ kind: 'crow', x, y: (b.y + b.l) * TILE, region: 3, building: 0, n: 0, angle: 0 });
    }
    const flock = of(testSim({}, SYSTEMS, w), 'crow');
    expect(flock.length).toBeGreaterThan(60);
    const inside = flock.filter(a => w.building[Math.floor(a.y / TILE) * MAP + Math.floor(a.x / TILE)] !== 0);
    expect(inside).toHaveLength(0);
  });

  it('does not touch the saved dice', () => {
    const sim = wild('game', 20);
    const twin = testSim({}, [], testWorld());
    put(sim, 3000, 3000);
    go(sim, 600, { mx: 1 });
    for (const name of ['ai', 'loot', 'wave', 'story'] as const)
      expect(sim.rng[name].save()).toEqual(twin.rng[name].save());
  });

  it('runs the same way twice', () => {
    const track = (): string => {
      const sim = wild('game', 20);
      put(sim, 3000, 3000);
      go(sim, 900, { mx: 0.6, my: 0.4 });
      return animalsOf(sim)
        .map(a => `${a.x.toFixed(6)},${a.y.toFixed(6)}`)
        .join();
    };
    expect(track()).toBe(track());
  });
});

describe('flight', () => {
  it('starts sooner for people who walk than for those who creep', () => {
    for (const kind of ['rabbit', 'deer'] as const) {
      const at = (crouch: boolean): number => {
        const { sim, a } = game(kind);
        put(sim, 3000 - 260, 3000);
        if (crouch) run(sim, 1, { buttons: Btn.Crouch }, SYSTEMS);
        for (let i = 0; i < 900 && a.fear <= 0; i++) go(sim, 1, { mx: 1, buttons: crouch ? Btn.Crouch : 0 });
        return gap(sim, a);
      };
      const { sight } = ANIMALS[kind];
      expect(at(false)).toBeGreaterThan(sight * 0.8);
      expect(at(false)).toBeLessThanOrEqual(sight);
      expect(at(true)).toBeLessThan(sight * 0.7);
    }
  });

  it('ends in safety, and the animal is faster than a runner', () => {
    const { sim, a } = game('rabbit');
    put(sim, 2935, 3000);
    go(sim, 600, { mx: 1, buttons: Btn.Run });
    expect(gap(sim, a)).toBeGreaterThan(ANIMALS.rabbit.sight);
    put(sim, 2000, 3000);
    a.rest = 0;
    go(sim, 60 * 6);
    expect(['stand', 'feed', 'walk']).toContain(a.stance);
  });

  it('is caused by noise and by the dead, but not by sleepers', () => {
    const { sim, a } = game('deer');
    put(sim, 2650, 3000);
    sim.bus.emit(Ev.Noise, 2800, 3000, 300, From.Weapon);
    go(sim, 1);
    expect(a.fear).toBe(0);
    // Whichever way it looks: it turns round and is gone.
    for (const angle of [0, 1.57, 3.14, -1.57]) {
      Object.assign(a, { x: 3000, y: 3000, fear: 0, angle });
      sim.bus.emit(Ev.Noise, 2800, 3000, 420, From.Weapon);
      go(sim, 45);
      expect(a.fear).toBeGreaterThan(0);
      expect(a.x).toBeGreaterThan(3030);
    }
    const other = game('deer');
    const z = zombie(other.sim, 'walker', 3050, 3000);
    other.sim.s.zombies.state[z] = 0;
    go(other.sim, 30);
    expect(other.a.fear).toBe(0);
    other.sim.s.zombies.state[z] = 1;
    go(other.sim, 30);
    expect(other.a.fear).toBeGreaterThan(0);
    expect(other.a.x).toBeLessThan(3000);
  });

  it('is not the only thing that turns it round: a nose against a wall does, too', () => {
    const { sim, a } = game('rabbit');
    editWorld(sim, Layer.EdgeW, 187 * MAP + 188, Edge.Wall);
    for (let k = 0; k < 8; k++) {
      Object.assign(a, { x: 3004.9, y: 3000, z: 0, angle: 0, stance: 'feed', rest: 0.1, dice: 4 + k * 50 });
      let far = 0;
      for (let i = 0; i < 60 * 12; i++) {
        go(sim, 1);
        far = Math.max(far, Math.hypot(a.x - 3004.9, a.y - 3000));
      }
      expect(far).toBeGreaterThan(8);
    }
  });

  it('never leads through walls', () => {
    const w = testWorld();
    // A pen of 10 by 10 tiles around the animal.
    for (let k = 0; k < 10; k++) {
      w.edgeN[182 * MAP + 182 + k] = w.edgeN[192 * MAP + 182 + k] = Edge.Wall;
      w.edgeW[(182 + k) * MAP + 182] = w.edgeW[(182 + k) * MAP + 192] = Edge.Wall;
    }
    for (const kind of ['rabbit', 'deer'] as const) {
      const sim = wild('game', 20, w);
      const a = single(sim, kind, 187 * 16, 187 * 16);
      a.rest = 0.1;
      put(sim, 186 * 16, 190 * 16);
      for (let i = 0; i < 3600; i++) {
        go(sim, 1, { mx: i % 240 < 120 ? 1 : -1, my: i % 180 < 90 ? 1 : -1 });
        expect(a.x).toBeGreaterThan(182 * 16);
        expect(a.x).toBeLessThan(192 * 16);
        expect(a.y).toBeGreaterThan(182 * 16);
        expect(a.y).toBeLessThan(192 * 16);
      }
    }
  });
});

const meat = (sim: Sim): number =>
  sim.s.drops.filter(d => d.stack.id === 'food').reduce((n, d) => n + d.stack.n, 0);

describe('hunting', () => {
  it('takes a bullet or two, and gives 1 to 3 meals', () => {
    const { sim, a } = game('deer');
    put(sim, 2850, 3000, { angle: 0 });
    const pistol = WEAPON_IDS.indexOf('pistol');
    let n = 0;
    while (a.stance !== 'dead' && n < 9) {
      sim.bus.emit(Ev.Tracer, 2850, 3000, a.x + 50, a.y, pistol);
      go(sim, 1);
      if (n++ === 0) expect(a.fear).toBeGreaterThan(0);
      Object.assign(a, { x: 3000, y: 3000 });
    }
    expect(n).toBeGreaterThan(1);
    expect(n).toBeLessThan(5);
    expect(meat(sim)).toBeGreaterThanOrEqual(2);
    expect(meat(sim)).toBeLessThanOrEqual(3);
    expect(sim.s.player.stats.game).toBe(1);
    go(sim, HERDS.lies * 60 + 2);
    expect(animalsOf(sim)).toHaveLength(0);
  });

  it('works with a bow and with a crowbar', () => {
    const { sim, a } = game('rabbit');
    put(sim, 2880, 3000, { angle: 0, crouch: true });
    sim.s.player.slots.fill(null);
    sim.s.player.slots[0] = { ...makeStack('bow'), mag: 1 };
    go(sim, 1, { buttons: Btn.Fire, ax: 3000, ay: 3000 });
    expect(sim.s.shots).toHaveLength(1);
    // Dead straight, so that the test does not depend on the hand.
    Object.assign(sim.s.shots[0], { y: 3000, vy: 0, vx: 300 });
    go(sim, 60);
    expect(a.stance).toBe('dead');
    expect(sim.s.shots).toHaveLength(0);
    expect(meat(sim)).toBe(1);

    const near = game('rabbit');
    put(near.sim, 2984, 3000, { angle: 0, crouch: true });
    near.sim.s.player.slots[0] = makeStack('crowbar');
    near.sim.s.player.swing = 0;
    go(near.sim, 30, { ax: 3000, ay: 3000 });
    expect(near.a.stance).toBe('dead');
  });

  it('is remembered for two days, so that loading brings nothing back', () => {
    const sim = wild('game', 20);
    const a = of(sim, 'rabbit')[0];
    sim.bus.emit(Ev.Explosion, a.x, a.y, 5);
    go(sim, 1);
    expect(a.stance).toBe('dead');
    const ids = (): number[] => animalsOf(openSim(sim.s, sim.world, SYSTEMS, false)).map(b => b.id);
    expect(ids()).not.toContain(a.id);
    sim.s.day += 1;
    expect(ids()).not.toContain(a.id);
    let back = false;
    for (let d = 0; d < 6; d++) {
      sim.s.day += 1;
      back ||= ids().includes(a.id);
    }
    expect(back).toBe(true);
  });

  it('also happens under a truck, but never to a cat', () => {
    const { sim, a } = game('deer');
    const v = addVehicle(sim, 'truck', 2960, 3000, 0);
    Object.assign(v, {
      hasBattery: true,
      hasTyre: true,
      engine: true,
      fuel: 10,
      battery: 100,
      hp: 300,
      vx: 180,
      speed: 180,
    });
    sim.s.story.flags.truckRuns = 1;
    put(sim, 2960, 3000, { vehicle: v.id, mode: 'drive' });
    // A healthy deer gets away for a while, a limping one does not.
    a.hp = 20;
    go(sim, 40, { mx: 1 });
    expect(a.stance).toBe('dead');
    expect(meat(sim)).toBeGreaterThanOrEqual(2);

    const town = wild(null, 0);
    const cat = single(town, 'cat');
    Object.assign(town.s.vehicles, [addVehicle(town, 'truck', 2990, 3000, 0)]);
    town.s.vehicles[0].speed = 150;
    town.bus.emit(Ev.Explosion, cat.x, cat.y, 60);
    town.bus.emit(Ev.Tracer, 2900, cat.y, 3100, cat.y, WEAPON_IDS.indexOf('sniper'));
    go(town, 5);
    expect(cat.hp).toBe(ANIMALS.cat.hp);
    expect(cat.stance).not.toBe('dead');
  });
});

describe('birds', () => {
  it('fly up together, tell the neighbourhood, and come back later', () => {
    const sim = wild('crow');
    const n = of(sim, 'crow').length;
    put(sim, 2900, 3000);
    for (let i = 0; i < 600 && events(sim, Ev.Birds).length === 0; i++) go(sim, 1, { mx: 1 });
    const [e] = events(sim, Ev.Birds);
    expect(sim.bus.a(e)).toBeGreaterThanOrEqual(HERDS.crows[0]);
    expect(sim.bus.a(e)).toBeLessThanOrEqual(n);
    const loud = events(sim, Ev.Noise).filter(k => sim.bus.b(k) === From.World);
    expect(sim.bus.a(loud[0])).toBe(BIRDS.noise);
    go(sim, 60);
    expect(of(sim, 'crow').some(a => a.stance === 'fly' && a.z > 30)).toBe(true);
    go(sim, 60 * 5);
    expect(of(sim, 'crow').length).toBeLessThan(n);
    // As long as somebody stands there they stay away.
    put(sim, 3000, 3000);
    go(sim, 60 * 90);
    expect(of(sim, 'crow')).toHaveLength(0);
    put(sim, 2700, 3000);
    go(sim, 60 * 10);
    expect(of(sim, 'crow')).toHaveLength(n);
    expect(of(sim, 'crow').every(a => a.z < 3 && a.stance !== 'fly' && a.stance !== 'glide')).toBe(true);
  });

  it('leave at dusk and sleep elsewhere', () => {
    const sim = wild('crow');
    sim.s.t = NIGHT_START - 60 * 12;
    go(sim, 60 * 30);
    expect(of(sim, 'crow')).toHaveLength(0);
    expect(events(sim, Ev.Birds)).toHaveLength(0);
  });

  it('get bodies when something else startles them', () => {
    const sim = wild(null, 0);
    sim.bus.emit(Ev.Birds, 2750, 3000);
    go(sim, 1);
    const flock = of(sim, 'crow');
    expect(flock.length).toBeGreaterThanOrEqual(BIRDS.strangers[0]);
    expect(flock.length).toBeLessThanOrEqual(BIRDS.strangers[1]);
    go(sim, 60 * 6);
    expect(of(sim, 'crow')).toHaveLength(0);
  });
});

describe('cats', () => {
  it('can be stroked, which chases the dark away', () => {
    const sim = wild(null, 0);
    const cat = single(sim, 'cat');
    put(sim, 2985, 3000, { angle: 0, dark: 40 });
    go(sim, 5);
    expect(sim.s.player.focus).toMatchObject({ kind: 'pet', label: 'act.pet' });
    go(sim, Math.ceil(CAT.pet * 60) + 2, { buttons: Btn.Interact });
    expect(sim.s.player.dark).toBeLessThan(1);
    expect(sim.s.news.at(-1)?.key).toMatch(/^say\.cat[0-3]$/);
    expect(sim.s.player.stats.cats).toBe(1);
    expect(cat.stance).toBe('sit');
    // Not through a wall, however close it sits.
    editWorld(sim, Layer.EdgeW, 187 * MAP + 187, Edge.Wall);
    go(sim, 5);
    expect(sim.s.player.focus).toBeNull();
  });

  it('come over to somebody who stands still, and mind only runners', () => {
    const sim = wild(null, 0);
    const cat = single(sim, 'cat');
    cat.rest = 1;
    put(sim, 2930, 3000);
    let least = 1e9;
    for (let i = 0; i < 60 * 60; i++) {
      go(sim, 1);
      least = Math.min(least, gap(sim, cat));
    }
    expect(least).toBeLessThan(CAT.close + 6);
    Object.assign(cat, { x: 3000, y: 3000, rest: 1e6, fear: 0 });
    put(sim, 2940, 3000);
    go(sim, 60, { mx: 0.5 });
    expect(cat.fear).toBe(0);
    go(sim, 60, { mx: 1, buttons: Btn.Run });
    expect(gap(sim, cat)).toBeGreaterThan(20);
    expect(cat.x).not.toBe(3000);
  });
});
