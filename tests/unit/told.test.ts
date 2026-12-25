import { describe, expect, it } from 'vitest';
import { DAY } from '../../src/data/game.ts';
import { GLARE, LIGHTS } from '../../src/data/player.ts';
import { TRUCK } from '../../src/data/vehicles.ts';
import { SHAPES } from '../../src/sim/vehicle/body.ts';
import { Camera } from '../../src/render/camera.ts';
import { Hud, type HudView } from '../../src/render/hud/hud.ts';
import { INK } from '../../src/render/hud/ink.ts';
import { clock } from '../../src/sim/clock.ts';
import { needs } from '../../src/sim/needs.ts';
import type { Sim } from '../../src/sim/sim.ts';
import type { Wave } from '../../src/sim/state.ts';
import { NIGHT_START } from '../../src/sim/time.ts';
import { Ground } from '../../src/world/grid.ts';
import { run, testSim } from '../helpers.ts';
import { go, pack, plain, SYSTEMS } from './vehicle-kit.ts';

describe('the line beside the clock at night', () => {
  /** How many dots of the display have the colour of a wave that is coming. */
  function alarm(sim: Sim): number {
    const { player: p } = sim.s;
    const cam = new Camera();
    cam.follow(p.x, p.y, 0, 0, 0, true);
    const none = { top: 0, right: 0, bottom: 0, left: 0 };
    const hud = new Hud();
    hud.resize(480, 270);
    hud.draw({
      ...{
        sim,
        cam,
        touch: false,
        css: 2,
        corner: { w: 0, h: 0 },
        inset: none,
        time: 0.6,
        placing: false,
        bright: 0,
      },
      key: () => 'E',
    } as unknown as HudView);
    return hud.s.px.reduce((n, c) => n + (c === INK.wave ? 1 : 0), 0);
  }

  it('calls a wave over once nobody of it is left, and the next one by its number', () => {
    const sim = testSim();
    const { s } = sim;
    s.t = NIGHT_START + 60 * 60;
    const wave = (state: number, at: number): Wave => ({ at, ways: [], budget: 10, state }) as never;
    s.night.waves = [wave(2, s.t - 600), wave(0, s.t + 3000), wave(0, s.t + 6000)];
    s.base.traceT = GLARE.grace + 1;
    expect(alarm(sim), 'the pause between two of them').toBe(0);
    s.night.waves[1] = wave(1, s.t + 60);
    s.base.traceT = 0;
    expect(alarm(sim), 'the next one is on its way').toBeGreaterThan(20);
  });
});

describe('the price in the words over the truck', () => {
  it('says how many plates and cans it is going to take', () => {
    const w = plain(Ground.Concrete);
    w.spots.push({ kind: 'truck', x: 2000, y: 2000, region: 1, building: 0, n: 0, angle: 0 });
    const sim = testSim({}, SYSTEMS, w);
    sim.s.base.x = 0;
    const [v] = sim.s.vehicles;
    const { player: p } = sim.s;
    Object.assign(v, {
      hasBattery: true,
      battery: TRUCK.battery,
      hasTyre: true,
      hp: TRUCK.hp - 2 * TRUCK.repairHp,
    });
    // The plates go on at the bonnet, the cans in from the side.
    Object.assign(p, { x: 2000 + SHAPES.truck.long + 10, y: 2000 });
    pack(sim, 'metal', 5);
    go(sim, 5, { ax: -1 });
    expect(p.focus).toMatchObject({ kind: 'refit', label: 'act.weld', arg: '2' });
    v.hp = TRUCK.hp;
    Object.assign(p, { x: 2002, y: 2000 - 18 });
    pack(sim, 'fuel', 9);
    go(sim, 5, { ay: 1 });
    expect(p.focus).toMatchObject({ kind: 'refit', label: 'act.pourFuel', arg: `${TRUCK.needsFuel}` });
    // Without a tyre it goes nowhere, and the generator could do with the cans.
    v.hasTyre = false;
    go(sim, 5, { ay: 1 });
    expect(p.focus).toMatchObject({ kind: 'vehicle', label: 'act.truckLook' });
    v.hasTyre = true;
    // It has run before and is low: at the door it is a door, at the cap it takes what fits.
    sim.s.story.flags.truckRuns = 1;
    v.fuel = 1;
    go(sim, 5, { ay: 1 });
    expect(p.focus).toMatchObject({ kind: 'vehicle', label: 'act.drive' });
    p.x = 2000 - SHAPES.truck.long * 0.6;
    go(sim, 5, { ay: 1 });
    expect(p.focus).toMatchObject({ kind: 'refit', arg: `${Math.min(9, TRUCK.tank - 1)}` });
  });
});

describe('a flashlight left burning', () => {
  const half = LIGHTS.flashlight.life / 2;
  const told = (hour: number, charge: number): string[] => {
    const sim = testSim({}, [clock, needs]);
    const { s } = sim;
    s.t = hour;
    Object.assign(s.player.light, { owned: true, on: true, charge });
    run(sim, 60, {}, [clock, needs]);
    return s.news.map(n => n.key).filter(key => key.startsWith('say.battery'));
  };

  it('is mentioned by day, once half of its battery is gone', () => {
    const noon = DAY.dawn + 4000;
    expect(told(noon, half + 0.5)).toEqual(['say.batteryHalf']);
    expect(told(noon, half - 5)).toEqual([]);
    // At night it burns for a reason.
    expect(told(NIGHT_START + 4000, half + 0.5)).toEqual([]);
    expect(told(noon, 0.5)).toEqual(['say.battery']);
  });
});
