import { describe, expect, it } from 'vitest';
import { TICKS } from '../../src/data/game.ts';
import { HEAT } from '../../src/data/player.ts';
import { TRUCK } from '../../src/data/vehicles.ts';
import { ZOMBIES } from '../../src/data/zombies.ts';
import { Ev } from '../../src/sim/bus.ts';
import { Btn } from '../../src/sim/input.ts';
import { From } from '../../src/sim/noise.ts';
import { hurtVehicle, isReady } from '../../src/sim/vehicle.ts';
import { addProp } from '../../src/world/builder.ts';
import { Edge, Ground, MAP, TILE } from '../../src/world/grid.ts';
import { place } from '../helpers.ts';
import { events, go, pack, plain, press, ride, roll, WALL_Y, zombie } from './vehicle-kit.ts';

describe('truck on the road', () => {
  it('reaches 190 on asphalt within three seconds and clearly less on mud', () => {
    const road = ride(plain());
    go(road.sim, 180, { mx: 1 });
    expect(road.v.speed).toBeCloseTo(TRUCK.speed, 1);
    const mud = ride(plain(Ground.Mud));
    go(mud.sim, 300, { mx: 1 });
    expect(mud.v.speed).toBeGreaterThan(90);
    expect(mud.v.speed).toBeLessThan(TRUCK.speed * 0.65);
  });

  it('turns tightly when slow and in a wide sweep when fast', () => {
    const size = (lead: number): { size: number; speed: number } => {
      const { sim, v } = ride(plain());
      go(sim, 200, { mx: 1 });
      let [x0, x1, y0, y1] = [Infinity, -Infinity, Infinity, -Infinity];
      for (let i = 0; i < 700; i++) {
        // The stick always points a little ahead of the nose, so the truck never stops turning.
        go(sim, 1, { mx: Math.cos(v.angle + lead), my: Math.sin(v.angle + lead) });
        if (i < 250) continue;
        [x0, x1] = [Math.min(x0, v.x), Math.max(x1, v.x)];
        [y0, y1] = [Math.min(y0, v.y), Math.max(y1, v.y)];
      }
      return { size: Math.max(x1 - x0, y1 - y0), speed: v.speed };
    };
    const tight = size(Math.PI / 2);
    const wide = size(0.35);
    expect(tight.size).toBeGreaterThan(TRUCK.length * 1.2);
    expect(tight.size).toBeLessThan(TRUCK.length * 2.5);
    expect(wide.size).toBeGreaterThan(tight.size * 1.8);
    expect(wide.size).toBeLessThan(320);
    expect(wide.speed).toBeGreaterThan(tight.speed);
  });

  it('brakes first and then reverses when the stick points behind it', () => {
    const { sim, v } = ride(plain());
    go(sim, 150, { mx: 1 });
    const x = v.x;
    go(sim, 60, { mx: -1 });
    expect(v.x - x).toBeLessThan(90);
    go(sim, 30, { mx: -1 });
    expect(v.speed).toBeCloseTo(-TRUCK.reverse, 0);
    expect(Math.abs(v.angle)).toBeLessThan(0.05);
  });

  it('comes round by itself when the driver keeps pulling back, but only where there is room', () => {
    const open = ride(plain());
    go(open.sim, 210, { mx: -1 });
    expect(Math.abs(open.v.angle)).toBeGreaterThan(3);
    expect(open.v.speed).toBeGreaterThan(90);
    // An alley of two tiles: out backwards, all the way.
    const w = plain(Ground.Asphalt, Edge.Wall);
    for (let x = 0; x < MAP; x++) w.edgeN[102 * MAP + x] = Edge.Wall;
    const alley = ride(w, 2000, WALL_Y + 16);
    go(alley.sim, 300, { mx: -1 });
    expect(alley.v.x).toBeLessThan(2000 - TRUCK.reverse * 4);
    expect(Math.abs(alley.v.angle)).toBeLessThan(0.1);
    expect(alley.v.speed).toBeLessThan(-TRUCK.reverse * 0.8);
  });

  it('backs off and turns when its nose leans on something and the way leads past it', () => {
    // Nose to a wall in the east, looking south-east, and wanting to go north-east around its end.
    const w = plain();
    for (let y = 99; y < 105; y++) w.edgeW[y * MAP + 126] = Edge.Wall;
    const { sim, v } = ride(w, 2000, WALL_Y + 20, 0.87);
    go(sim, 60, { mx: 0.64, my: 0.77 });
    go(sim, 420, { mx: 0.6, my: -0.8 });
    expect(v.x).toBeGreaterThan(126 * TILE);
    expect(v.y).toBeLessThan(WALL_Y - TILE);
  });

  it('leaves a wall whichever end leans on it, and never changes gears on the spot for ever', () => {
    // Wall in the east. Place, direction of the truck, direction of the stick; each was a trap once.
    const w = plain();
    for (let y = 122; y < 128; y++) w.edgeW[y * MAP + 127] = Edge.Wall;
    const trips = [
      { x: 1996, y: 2011, angle: 2.37, stick: -0.56 },
      { x: 2001, y: 1991, angle: -2.77, stick: -0.53 },
      { x: 1992, y: 2002, angle: -2.8, stick: -0.6 },
      { x: 2005, y: 2013.6, angle: 3.06, stick: 0.62 },
    ];
    for (const { x, y, angle, stick } of trips) {
      const { sim, v } = ride(w, x, y, angle);
      go(sim, 6 * TICKS, { mx: Math.cos(stick), my: Math.sin(stick) });
      expect(Math.hypot(v.x - x, v.y - y), `from ${x}, ${y}`).toBeGreaterThan(130);
    }
  });

  it('slides more on wet mud than on a dry road, and further still with the handbrake', () => {
    const slip = (ground: number, rain: boolean, buttons = 0): number => {
      const { sim, v } = ride(plain(ground));
      if (rain) sim.s.sky.now = sim.s.sky.next = 'rain';
      go(sim, 240, { mx: 1 });
      let most = 0;
      for (let i = 0; i < 50; i++) {
        go(sim, 1, { my: 1, buttons });
        most = Math.max(most, Math.abs(v.vy * Math.cos(v.angle) - v.vx * Math.sin(v.angle)));
      }
      return most;
    };
    const dry = slip(Ground.Asphalt, false);
    expect(dry).toBeLessThan(10);
    expect(slip(Ground.Asphalt, true)).toBeGreaterThan(dry * 1.5);
    expect(slip(Ground.Mud, true)).toBeGreaterThan(30);
    expect(slip(Ground.Asphalt, false, Btn.Roll)).toBeGreaterThan(60);
  });

  it('burns one and a half cans a minute on the road and a quarter of that standing', () => {
    const driving = ride(plain(), 300);
    go(driving.sim, 1);
    const full = driving.v.fuel;
    // Round and round, so that the map does not end.
    for (let i = 0; i < 3600; i++)
      go(driving.sim, 1, { mx: Math.cos(driving.v.angle + 0.5), my: Math.sin(driving.v.angle + 0.5) });
    expect(full - driving.v.fuel).toBeCloseTo(1.5, 1);
    const idle = ride(plain());
    go(idle.sim, 3600);
    expect(TRUCK.tank - idle.v.fuel).toBeCloseTo(1.5 / 4, 2);
  });

  it('is heard twice a second and heats the area', () => {
    const { sim, v } = ride(plain());
    go(sim, 60, { mx: 1 });
    sim.bus.clear();
    sim.s.heat.fill(0);
    go(sim, 120, { mx: 1 });
    const pulses = events(sim, Ev.Noise);
    expect(pulses).toHaveLength(4);
    expect(sim.bus.a(pulses[0])).toBe(TRUCK.noise);
    expect(sim.bus.b(pulses[0])).toBe(From.Engine);
    expect(sim.s.heat.reduce((a, b) => a + b, 0)).toBeCloseTo(HEAT.engine * 2, 3);
    expect(v.engine).toBe(true);
  });

  it('stops for good when the tank runs dry', () => {
    const { sim, v } = ride(plain());
    v.fuel = 0.01;
    go(sim, 400, { mx: 1 });
    expect(v.engine).toBe(false);
    expect(v.fuel).toBe(0);
    expect(v.speed).toBe(0);
    expect(sim.s.news.map(n => n.key)).toContain('say.truckEmpty');
    press(sim);
    expect(sim.s.player.mode).toBe('free');
  });
});

describe('truck against things', () => {
  it('never passes a wall, whatever the speed and the angle', () => {
    for (let deg = 5; deg <= 90; deg += 5)
      for (const speed of [40, 110, 190]) {
        const a = (-deg * Math.PI) / 180;
        const { sim, v } = ride(plain(Ground.Asphalt, Edge.Wall), 1500, WALL_Y + 60, a);
        roll(v, speed);
        for (let i = 0; i < 150; i++) {
          go(sim, 1, { mx: Math.cos(a), my: Math.sin(a) });
          for (const at of [-11, 0, 11]) expect(v.y + Math.sin(v.angle) * at).toBeGreaterThan(WALL_Y + 3 + 9 - 1.5);
        }
      }
  });

  it('crashes head-on into a wall with a bang, a dent and hardly any rebound', () => {
    const { sim, v } = ride(plain(Ground.Asphalt, Edge.Wall), 2000, WALL_Y + 300, -Math.PI / 2);
    go(sim, 240, { my: -1 });
    const bangs = events(sim, Ev.Crash);
    expect(bangs).toHaveLength(1);
    expect(sim.bus.a(bangs[0])).toBeGreaterThan(0.9);
    expect(v.hp).toBeLessThan(TRUCK.hp - 30);
    expect(v.hp).toBeGreaterThan(TRUCK.hp - 80);
  });

  it('slides along a wall instead of sticking to it', () => {
    const a = (-35 * Math.PI) / 180;
    const { sim, v } = ride(plain(Ground.Asphalt, Edge.Wall), 1500, WALL_Y + 60, a);
    roll(v, 180);
    go(sim, 150, { mx: Math.cos(a), my: Math.sin(a) });
    expect(v.x - 1500).toBeGreaterThan(250);
    expect(v.speed).toBeGreaterThan(100);
  });

  it('glances off a tree and gets past it with the stick held straight', () => {
    for (const off of [0, 5, 10, 14]) {
      const w = plain();
      addProp(w, 'tree', 2000, 1608);
      const { sim, v } = ride(w, 2000 + off, 1900, -Math.PI / 2);
      go(sim, 420, { my: -1 });
      expect(v.y).toBeLessThan(1580);
    }
  });

  it('breaks fences and shop fronts and drives on through the hole', () => {
    for (const kind of [Edge.Fence, Edge.Hedge, Edge.Shop, Edge.Chain]) {
      const w = plain(Ground.Asphalt, kind);
      const { sim, v } = ride(w, 2005, WALL_Y + 300, -Math.PI / 2);
      go(sim, 260, { my: -1 });
      expect(v.y).toBeLessThan(WALL_Y - 60);
      expect(v.hp).toBeGreaterThan(TRUCK.hp - 40);
    }
    // Slowly pushing against a fence does not hurt it.
    const w = plain(Ground.Asphalt, Edge.Fence);
    const { sim, v } = ride(w, 2005, WALL_Y + 23.1, -Math.PI / 2);
    go(sim, 200, { my: -1 });
    expect(v.y).toBeGreaterThan(WALL_Y);
    expect(w.edgeN.filter(k => k === Edge.Fence)).toHaveLength(MAP);
  });

  it('drives through its own open gates while the wall beside them stays shut', () => {
    const { sim, v } = ride(plain(Ground.Asphalt, Edge.Wall), 125 * 16, WALL_Y + 120, -Math.PI / 2);
    for (const x of [124, 125]) {
      sim.world.edgeN[100 * MAP + x] = Edge.None;
      place(sim, 'gate', x, 100);
    }
    go(sim, 120, { my: -1 });
    expect(v.y).toBeLessThan(WALL_Y - 60);
    expect(v.hp).toBe(TRUCK.hp);
  });

  it('hits bodies with 40 to 160 points by speed, loses speed and wears', () => {
    const hit = (speed: number, bumper = false): { damage: number; slower: number; wear: number } => {
      const { sim, v } = ride(plain());
      v.bumper = bumper;
      roll(v, speed);
      const i = zombie(sim, 'walker', v.x + 24, v.y);
      sim.s.zombies.hp[i] = 1000;
      const before = sim.s.zombies.hp[i];
      go(sim, 1, { mx: 1 });
      expect(events(sim, Ev.HitZombie)).toHaveLength(1);
      return { damage: before - sim.s.zombies.hp[i], slower: v.speed / speed, wear: TRUCK.hp - v.hp };
    };
    expect(hit(TRUCK.ramFrom + 1).damage).toBeLessThan(45);
    expect(hit(TRUCK.ramFrom + 1).damage).toBeGreaterThanOrEqual(TRUCK.ramMin);
    const full = hit(TRUCK.speed);
    expect(full.damage).toBeCloseTo(TRUCK.ramMax, 0);
    expect(full.wear).toBeCloseTo(TRUCK.ramMax * TRUCK.wear, 0);
    expect(full.slower).toBeCloseTo(0.92, 2);
    const armed = hit(TRUCK.speed, true);
    expect(armed.wear).toBeCloseTo(TRUCK.ramMax * TRUCK.wearBumper, 0);
    expect(armed.slower).toBeCloseTo(1 - TRUCK.slowBumper, 2);
  });

  it('throws bodies aside and pushes them off when it is slow', () => {
    const { sim, v } = ride(plain());
    roll(v, 150);
    const i = zombie(sim, 'armored', v.x + 34, v.y + 3);
    go(sim, 10, { mx: 1 });
    expect(sim.s.zombies.vy[i]).toBeGreaterThan(40);
    const slow = ride(plain());
    const k = zombie(slow.sim, 'walker', slow.v.x + 26, slow.v.y);
    go(slow.sim, 40, { mx: 0.2 });
    expect(slow.sim.s.zombies.hp[k]).toBe(ZOMBIES.walker.hp);
    expect(slow.sim.s.zombies.x[k] - slow.v.x).toBeGreaterThan(TRUCK.length / 2 + 3);
  });

  it('dies in smoke at zero and only drives again after repairs', () => {
    const { sim, v } = ride(plain());
    hurtVehicle(sim, v, TRUCK.hp - 5);
    expect(v.engine).toBe(true);
    hurtVehicle(sim, v, 20);
    expect(v).toMatchObject({ hp: 0, engine: false });
    expect(sim.s.patches.map(p => p.kind)).toEqual(['smoke']);
    go(sim, 5);
    expect(sim.s.patches).toHaveLength(1);
    press(sim);
    expect(sim.s.player.mode).toBe('free');
    press(sim);
    expect(sim.s.player.vehicle).toBe(-1);
    // One plate of metal is enough to get home.
    pack(sim, 'metal', 1);
    go(sim, 200, { buttons: Btn.Interact });
    go(sim, 2);
    expect(v.hp).toBe(TRUCK.repairHp);
    expect(isReady(sim.s, v)).toBe(true);
    press(sim);
    expect(sim.s.player.vehicle).toBe(v.id);
    expect(v.engine).toBe(true);
  });
});

it('gives the same ride for the same inputs', () => {
  const trip = (): string => {
    const w = plain(Ground.Mud, Edge.Fence);
    addProp(w, 'tree', 2100, 1500);
    const { sim, v } = ride(w, 2000, 2000, -1.2);
    for (let i = 0; i < 5; i++) zombie(sim, 'walker', 1990 + i * 12, 1750 - i * 9);
    for (let i = 0; i < 900; i++)
      go(sim, 1, {
        mx: ((i * 37) % 21) / 10 - 1,
        my: i % 200 < 150 ? -1 : 1,
        buttons: i % 170 < 12 ? Btn.Roll : 0,
      });
    return JSON.stringify([v.x, v.y, v.angle, v.vx, v.vy, v.hp, v.fuel, [...sim.s.zombies.hp.slice(0, 5)]]);
  };
  expect(trip()).toBe(trip());
});
