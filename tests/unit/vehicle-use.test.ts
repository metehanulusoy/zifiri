import { describe, expect, it } from 'vitest';
import { NOISE, PLAYER } from '../../src/data/player.ts';
import { BIKE, TRUCK } from '../../src/data/vehicles.ts';
import { ZOMBIES } from '../../src/data/zombies.ts';
import { countIn } from '../../src/sim/bag.ts';
import { Ev } from '../../src/sim/bus.ts';
import { openSim } from '../../src/sim/create.ts';
import { Btn } from '../../src/sim/input.ts';
import { From } from '../../src/sim/noise.ts';
import type { Sim } from '../../src/sim/sim.ts';
import type { Vehicle } from '../../src/sim/state.ts';
import { isReady } from '../../src/sim/vehicle.ts';
import { Edge, Ground } from '../../src/world/grid.ts';
import { testSim } from '../helpers.ts';
import { events, go, pack, plain, press, ride, roll, SYSTEMS, WALL_Y, zombie } from './vehicle-kit.ts';

describe('getting the truck going', () => {
  /** The truck as it stands in the garage, the player at its left door. */
  function found(): { sim: Sim; v: Vehicle } {
    const w = plain(Ground.Concrete);
    w.spots.push({ kind: 'truck', x: 2000, y: 2000, region: 1, building: 0, n: 0, angle: 0 });
    const sim = testSim({}, SYSTEMS, w);
    Object.assign(sim.s.player, { x: 2002, y: 2000 - 18 });
    sim.s.base.x = 0;
    return { sim, v: sim.s.vehicles[0] };
  }

  it('is found broken and says what it lacks', () => {
    const { sim, v } = found();
    expect(v).toMatchObject({ kind: 'truck', hasBattery: false, hasTyre: false, fuel: 0, engine: false });
    press(sim);
    expect(sim.s.player.mode).toBe('free');
    expect(sim.s.news.at(-1)?.key).toBe('say.truckNeeds3');
  });

  it('runs after a battery, a tyre and three cans, all with the same key', () => {
    const { sim, v } = found();
    pack(sim, 'carBattery');
    pack(sim, 'tyre');
    pack(sim, 'fuel', 4);
    go(sim, 5);
    expect(sim.s.player.focus).toMatchObject({ kind: 'refit', label: 'act.fitBattery' });
    // The hands are on the truck, whatever the mouse does: it stands south of the player.
    go(sim, 20, { buttons: Btn.Interact, ay: -1 });
    expect(sim.s.player.angle).toBeCloseTo(Math.PI / 2, 1);
    go(sim, 180, { buttons: Btn.Interact });
    go(sim, 5);
    expect(v).toMatchObject({ hasBattery: true, battery: TRUCK.battery, hasTyre: false });
    go(sim, 240, { buttons: Btn.Interact });
    go(sim, 5);
    expect(v.hasTyre).toBe(true);
    // Letting go after two cans keeps those two.
    go(sim, 110, { buttons: Btn.Interact });
    go(sim, 5);
    expect(v.fuel).toBe(2);
    expect(countIn(sim.s.player.slots, 'fuel')).toBe(2);
    expect(isReady(sim.s, v)).toBe(false);
    go(sim, 120, { buttons: Btn.Interact });
    go(sim, 5);
    // Held on long enough for a fourth, but it takes no more than it needs to start. The rest is for the generator.
    expect(v.fuel).toBe(TRUCK.needsFuel);
    expect(countIn(sim.s.player.slots, 'fuel')).toBe(1);
    expect(sim.s.news.map(n => n.key)).toContain('say.truckReady');
    // There is room for more in the tank, but the big moment belongs to the key.
    pack(sim, 'fuel', 4);
    go(sim, 2);
    expect(sim.s.player.focus).toMatchObject({ label: 'act.drive' });
    press(sim);
    expect(sim.s.player).toMatchObject({ mode: 'drive', vehicle: v.id });
    expect(v.engine).toBe(true);
    expect(events(sim, Ev.Engine).map(e => sim.bus.a(e))).toContain(1);
  });

  it('gets in and out with the same key, never both at once', () => {
    const { sim, v } = ride(plain());
    go(sim, 1, { buttons: Btn.Interact });
    expect(sim.s.player).toMatchObject({ mode: 'free', vehicle: -1 });
    expect(v.engine).toBe(false);
    // Holding on does not open the door again.
    go(sim, 20, { buttons: Btn.Interact });
    expect(sim.s.player.vehicle).toBe(-1);
    go(sim, 1);
    go(sim, 1, { buttons: Btn.Interact });
    expect(sim.s.player.vehicle).toBe(v.id);
    go(sim, 20, { buttons: Btn.Interact });
    expect(sim.s.player.vehicle).toBe(v.id);
  });

  it('brakes before the driver gets out at speed', () => {
    const { sim, v } = ride(plain());
    go(sim, 180, { mx: 1 });
    go(sim, 1, { mx: 1, buttons: Btn.Interact });
    expect(sim.s.player.mode).toBe('drive');
    go(sim, 60, { mx: 1 });
    expect(sim.s.player.mode).toBe('free');
    go(sim, 60);
    expect(v.speed).toBe(0);
  });

  it('lets the driver out on the side that is free', () => {
    // A wall right along the driver's door: he has to use the other one.
    const { sim, v } = ride(plain(Ground.Asphalt, Edge.Wall), 2000, WALL_Y + 13);
    go(sim, 2);
    go(sim, 1, { cmds: [{ type: 'leave' }] });
    go(sim, 2);
    const { player: p } = sim.s;
    expect(p.mode).toBe('free');
    expect(p.y).toBeGreaterThan(v.y + TRUCK.width / 2);
  });

  it('cannot be entered through a wall', () => {
    const { sim, v } = ride(plain(Ground.Asphalt, Edge.Wall), 2000, WALL_Y + 13);
    const { player: p } = sim.s;
    Object.assign(p, { vehicle: -1, mode: 'free', x: v.x, y: WALL_Y - 7 });
    go(sim, 5);
    expect(p.focus).toBeNull();
    Object.assign(p, { y: v.y + 17 });
    go(sim, 5);
    expect(p.focus?.kind).toBe('vehicle');
  });

  it('is a wall for people on foot', () => {
    const { sim, v } = ride(plain());
    press(sim);
    const { player: p } = sim.s;
    Object.assign(p, { x: v.x, y: v.y - 40 });
    go(sim, 180, { my: 1 });
    expect(p.y).toBeLessThan(v.y - TRUCK.width / 2 - PLAYER.radius + 1.2);
    // Rolling through it does not work either.
    go(sim, 30, { my: 1, buttons: Btn.Roll });
    expect(p.y).toBeLessThan(v.y);
  });

  it('keeps its lights on the battery only while the engine rests, and never strands anybody', () => {
    const { sim, v } = ride(plain());
    press(sim, Btn.Light);
    expect(v.lights).toBe(true);
    v.battery = 100;
    go(sim, 60);
    expect(v.battery).toBeGreaterThan(100);
    press(sim);
    const left = v.battery;
    go(sim, 600);
    expect(left - v.battery).toBeCloseTo(10, 0);
    v.battery = 0.5;
    go(sim, 60);
    expect(v).toMatchObject({ lights: false, battery: expect.closeTo(0, 0) });
    press(sim);
    expect(sim.s.player.vehicle).toBe(-1);
    expect(sim.s.news.at(-1)?.key).toBe('say.truckFlat');
    // After a minute the battery has recovered enough for one more start.
    go(sim, 75 * 60);
    press(sim);
    expect(sim.s.player.vehicle).toBe(v.id);
  });

  it('sounds the horn once a second as a lure', () => {
    const { sim } = ride(plain());
    sim.bus.clear();
    for (let i = 0; i < 90; i++) go(sim, 1, { cmds: [{ type: 'horn' }] });
    const horns = events(sim, Ev.Horn);
    expect(horns).toHaveLength(2);
    const lures = events(sim, Ev.Noise).filter(e => sim.bus.b(e) === From.Lure);
    expect(lures).toHaveLength(2);
    expect(sim.bus.a(lures[0])).toBe(NOISE.horn);
  });
});

it('is still there after loading, once and as it was left', () => {
  const w = plain();
  w.spots.push({ kind: 'bike', x: 1900, y: 1900, region: 1, building: 0, n: 0, angle: 1 });
  const sim = testSim({}, SYSTEMS, w);
  const [bike] = sim.s.vehicles;
  expect(bike).toMatchObject({ kind: 'bike', x: 1900, y: 1900, angle: 1 });
  bike.x = 1950;
  const again = openSim(sim.s, w, SYSTEMS, false);
  go(again, 30);
  expect(again.s.vehicles).toHaveLength(1);
  expect(again.s.vehicles[0].x).toBe(1950);
});

describe('bicycle', () => {
  it('is quick and quiet', () => {
    const { sim, v } = ride(plain(), 1000, 2000, 0, 'bike');
    go(sim, 180, { mx: 1 });
    expect(v.speed).toBeCloseTo(BIKE.speed, 0);
    const loud = events(sim, Ev.Noise).map(e => sim.bus.a(e));
    expect(Math.max(...loud)).toBeLessThanOrEqual(BIKE.noise);
    expect(events(sim, Ev.Noise).every(e => sim.bus.b(e) === From.Step)).toBe(true);
  });

  it('rides a tight curve instead of backing up', () => {
    const { sim, v } = ride(plain(), 2000, 2000, 0, 'bike');
    let least = 0;
    for (let i = 0; i < 90; i++) {
      go(sim, 1, { mx: -1 });
      least = Math.min(least, v.speed);
    }
    expect(least).toBe(0);
    expect(Math.abs(v.angle)).toBeGreaterThan(3);
    expect(v.speed).toBeGreaterThan(BIKE.speed * 0.8);
  });

  it('throws its rider when it runs into a wall fast, but not at walking pace', () => {
    const bump = (speed: number): Sim => {
      const { sim, v } = ride(plain(Ground.Asphalt, Edge.Wall), 2000, WALL_Y + 40, -Math.PI / 2, 'bike');
      roll(v, speed);
      go(sim, 60, { my: -speed / BIKE.speed });
      return sim;
    };
    const fast = bump(BIKE.speed);
    expect(fast.s.player.mode).toBe('free');
    expect(fast.s.player.hp).toBeLessThan(100);
    expect(fast.s.player.hp).toBeGreaterThan(80);
    expect(fast.s.player.y).toBeGreaterThan(WALL_Y);
    expect(events(fast, Ev.Crash)).toHaveLength(1);
    const slow = bump(50);
    expect(slow.s.player).toMatchObject({ mode: 'drive', hp: 100 });
  });

  it('squeezes past somebody without hurting him, but loses its swing', () => {
    const { sim, v } = ride(plain(), 1000, 2000, 0, 'bike');
    roll(v, 64);
    const i = zombie(sim, 'walker', v.x + 24, v.y + 3);
    let least = v.speed;
    for (let t = 0; t < 24; t++) {
      go(sim, 1, { mx: 0.5 });
      least = Math.min(least, v.speed);
    }
    expect(sim.s.player.mode).toBe('drive');
    expect(sim.s.zombies.hp[i]).toBe(ZOMBIES.walker.hp);
    expect(least).toBeLessThan(42);
    expect(least).toBeGreaterThan(25);
  });
});
