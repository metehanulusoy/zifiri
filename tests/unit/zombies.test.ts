import { describe, expect, it } from 'vitest';
import { LIGHT_RULE, SENSES, SPECIAL, ZOMBIES, type ZombieKind } from '../../src/data/zombies.ts';
import { DAY } from '../../src/data/game.ts';
import { DIMMED } from '../../src/data/player.ts';
import { TILE } from '../../src/world/grid.ts';
import { fields } from '../../src/sim/fields.ts';
import { Btn } from '../../src/sim/input.ts';
import { lampLight } from '../../src/sim/light.ts';
import { needs } from '../../src/sim/needs.ts';
import { makeNoise, From, noise } from '../../src/sim/noise.ts';
import { hurtZombie, By } from '../../src/sim/hurt.ts';
import { HitKind } from '../../src/sim/bus.ts';
import { spawnZombie } from '../../src/sim/spawn.ts';
import { ZFlag, ZState } from '../../src/sim/state.ts';
import { zombies } from '../../src/sim/zombies.ts';
import type { Sim } from '../../src/sim/sim.ts';
import { HOUSE, place, run, testSim } from '../helpers.ts';

const SYSTEMS = [fields, zombies, noise];
const NIGHT = DAY.dawn + DAY.day + DAY.dusk + 600;

function atNight(): Sim {
  const sim = testSim({}, SYSTEMS);
  sim.s.t = NIGHT;
  return sim;
}

/** Way a marching zombie makes in the open in four seconds, in pixels per second. */
function pace(kind: ZombieKind, lit: boolean, day = false): number {
  const sim = testSim({}, SYSTEMS);
  sim.s.t = day ? DAY.dawn + 2000 : NIGHT;
  sim.s.player.mode = 'dead';
  if (lit) for (let k = 0; k < 6; k++) place(sim, 'projector', 150 + k * 9, 80, 0, { powered: true, on: true });
  const i = spawnZombie(sim, 156 * TILE, 82 * TILE, kind, ZState.Wander, ZFlag.Migrating);
  const { zombies: z } = sim.s;
  z.tx[i] = 230 * TILE;
  z.ty[i] = 82 * TILE;
  z.look[i] = 128;
  run(sim, 60, {}, SYSTEMS);
  const from = z.x[i];
  run(sim, 180, {}, SYSTEMS);
  return (z.x[i] - from) / 3 / 0.92;
}

describe('light rule', () => {
  it('makes zombies slower in bright light and faster in the dark', () => {
    const { speed } = ZOMBIES.walker;
    expect(pace('walker', false)).toBeCloseTo(speed * LIGHT_RULE.darkSpeed, 0);
    expect(pace('walker', true)).toBeCloseTo(speed * LIGHT_RULE.brightSpeed, 0);
    expect(pace('walker', false, true)).toBeCloseTo(speed * LIGHT_RULE.daySpeed, 0);
  });

  it('nearly stops shades', () => {
    expect(pace('shade', true)).toBeLessThan(ZOMBIES.shade.speed * 0.2);
    expect(pace('shade', false)).toBeGreaterThan(ZOMBIES.shade.speed);
  });

  it('makes blows hurt more in bright light', () => {
    const sim = atNight();
    const i = spawnZombie(sim, 150 * TILE, 80 * TILE, 'armored');
    sim.s.zombies.flags[i] = ZFlag.Bright;
    hurtZombie(sim, i, 40, HitKind.Blow, 0, 0, By.Player);
    expect(sim.s.zombies.hp[i]).toBeCloseTo(140 - 40 * LIGHT_RULE.brightDamage, 3);
  });
});

describe('senses', () => {
  const sight = (distance: number, set: (sim: Sim) => void): boolean => {
    const sim = atNight();
    const { player: p, zombies: z } = sim.s;
    p.x = 150 * TILE;
    p.y = 80 * TILE;
    set(sim);
    const i = spawnZombie(sim, p.x + distance, p.y, 'walker');
    z.angle[i] = Math.PI;
    z.cool[i] = 9;
    run(sim, 12, {}, SYSTEMS);
    return z.state[i] === ZState.Chase;
  };

  it('sees a standing player from 140 pixels', () => {
    expect(sight(SENSES.sight - 8, () => {})).toBe(true);
    expect(sight(SENSES.sight + 12, () => {})).toBe(false);
  });

  it('sees a player with a lamp from 210 and one crouching in the dark only from 55 pixels', () => {
    const lamp = (sim: Sim): void => void (sim.s.player.light.on = true);
    const crouch = (sim: Sim): void => void (sim.s.player.crouch = true);
    expect(sight(SENSES.sightLit - 8, lamp)).toBe(true);
    expect(sight(SENSES.sightHidden + 10, crouch)).toBe(false);
    expect(sight(SENSES.sightHidden - 6, crouch)).toBe(true);
  });

  it('wakes sleepers by noise, but not through distance', () => {
    const sim = atNight();
    const near = spawnZombie(sim, 150 * TILE, 80 * TILE, 'walker', ZState.Sleep);
    const far = spawnZombie(sim, 180 * TILE, 80 * TILE, 'walker', ZState.Sleep);
    makeNoise(sim, 150 * TILE + 200, 80 * TILE, 240, From.World);
    run(sim, 2, {}, SYSTEMS);
    expect(sim.s.zombies.state[near]).toBe(ZState.Investigate);
    expect(sim.s.zombies.state[far]).toBe(ZState.Sleep);
  });

  it('wakes a sleeper when a beam rests on it', () => {
    const sim = atNight();
    const { player: p, zombies: z } = sim.s;
    p.x = 150 * TILE;
    p.y = 80 * TILE;
    p.angle = 0;
    p.light.on = true;
    const i = spawnZombie(sim, p.x + 70, p.y, 'walker', ZState.Sleep);
    run(sim, Math.round(SPECIAL.beamWake * 60) - 30, {}, SYSTEMS);
    expect(z.state[i]).toBe(ZState.Sleep);
    run(sim, 60, {}, SYSTEMS);
    expect(z.state[i]).not.toBe(ZState.Sleep);
  });

  it('lets it sleep on when the torch is turned down', () => {
    const sim = atNight();
    const { player: p, zombies: z } = sim.s;
    Object.assign(p, { x: 150 * TILE, y: 80 * TILE, angle: 0 });
    Object.assign(p.light, { on: true, dim: true });
    const i = spawnZombie(sim, p.x + 40, p.y, 'walker', ZState.Sleep);
    run(sim, 300, {}, SYSTEMS);
    expect(z.state[i]).toBe(ZState.Sleep);
    expect(lampLight(sim, p.x + 40, p.y)).toBeGreaterThan(LIGHT_RULE.dark);
  });
});

describe('the button of the torch', () => {
  const HANDS = [needs, noise];
  const hold = (sim: Sim, ticks: number): void => {
    run(sim, ticks, { buttons: Btn.Light }, HANDS);
    run(sim, 2, {}, HANDS);
  };

  it('switches with a short press and turns the light down with a long one', () => {
    const sim = atNight();
    const { light } = sim.s.player;
    hold(sim, 3);
    expect(light).toMatchObject({ on: true, dim: false });
    hold(sim, 40);
    expect(light).toMatchObject({ on: true, dim: true });
    hold(sim, 40);
    expect(light).toMatchObject({ on: true, dim: false });
    hold(sim, 3);
    expect(light.on).toBe(false);
    // From the dark straight to the weak light, for whoever creeps through a full room.
    hold(sim, 40);
    expect(light).toMatchObject({ on: true, dim: true });
  });

  it('makes a battery last twice as long when turned down', () => {
    const used = (dim: boolean): number => {
      const sim = atNight();
      const { light } = sim.s.player;
      Object.assign(light, { on: true, dim });
      const before = light.charge;
      run(sim, 600, {}, HANDS);
      return before - light.charge;
    };
    expect(used(true)).toBeCloseTo(used(false) * DIMMED.drain, 1);
  });
});

describe('crowds', () => {
  it('a hundred at one door neither overlap nor get stuck', () => {
    const sim = atNight();
    sim.debug.god = true;
    const { player: p, zombies: z } = sim.s;
    p.x = (HOUSE.x + 4) * TILE;
    p.y = (HOUSE.y + 2) * TILE;
    sim.s.base.x = p.x;
    sim.s.base.y = p.y;
    for (let k = 0; k < 100; k++)
      spawnZombie(
        sim,
        (HOUSE.x - 4 + (k % 14)) * TILE,
        (HOUSE.y + 12 + Math.floor(k / 14) * 1.2) * TILE,
        'walker',
        ZState.Wander,
        ZFlag.Wave,
      );
    let worst = 9;
    for (let t = 0; t < 60; t++) {
      run(sim, 60, {}, SYSTEMS);
      if (t < 8) continue;
      for (let a = 0; a < z.n; a++)
        for (let b = a + 1; b < z.n; b++) {
          const d = Math.hypot(z.x[a] - z.x[b], z.y[a] - z.y[b]);
          if (d < worst) worst = d;
        }
    }
    expect(worst).toBeGreaterThan(3.5);
    let inside = 0;
    for (let i = 0; i < z.n; i++) {
      const tx = z.x[i] / TILE;
      const ty = z.y[i] / TILE;
      if (tx > HOUSE.x && tx < HOUSE.x + HOUSE.w && ty > HOUSE.y && ty < HOUSE.y + HOUSE.l) inside++;
    }
    expect(inside).toBeGreaterThan(40);
  });

  it('chooses the weaker of two walls', () => {
    const sim = atNight();
    const { player: p, zombies: z } = sim.s;
    p.mode = 'dead';
    sim.s.base.x = (HOUSE.x + 4.5) * TILE;
    sim.s.base.y = (HOUSE.y + 3.5) * TILE;
    // Door and window in the south, open door in the north: all three get a wall.
    const strong = place(sim, 'steelWall', HOUSE.x + 3, HOUSE.y + HOUSE.l, 0);
    place(sim, 'steelWall', HOUSE.x + 5, HOUSE.y + HOUSE.l, 0);
    const weak = place(sim, 'barricade', HOUSE.x + 2, HOUSE.y, 0);
    for (let k = 0; k < 12; k++)
      spawnZombie(sim, (HOUSE.x + k) * TILE, (HOUSE.y + 14) * TILE, 'walker', ZState.Wander, ZFlag.Wave);
    run(sim, 60 * 40, {}, SYSTEMS);
    expect(strong.hp).toBe(2400);
    expect(weak.hp).toBeLessThan(300);
    expect(z.n).toBe(12);
  });
});
