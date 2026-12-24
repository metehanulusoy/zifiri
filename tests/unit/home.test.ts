import { describe, expect, it } from 'vitest';
import { DAY } from '../../src/data/game.ts';
import { BAG, type ItemId } from '../../src/data/items.ts';
import { HOME } from '../../src/data/loot.ts';
import { LIGHTS, NEEDS } from '../../src/data/player.ts';
import { BASE_LEVELS, BUILD } from '../../src/data/structures.ts';
import { countIn, makeStack } from '../../src/sim/bag.ts';
import { build } from '../../src/sim/build.ts';
import { Cause, Ev } from '../../src/sim/bus.ts';
import { clock, timeScale } from '../../src/sim/clock.ts';
import { nextBaseLevel } from '../../src/sim/economy/level.ts';
import { canSleep, home } from '../../src/sim/home.ts';
import { hurtPlayer, hurtStructure } from '../../src/sim/hurt.ts';
import { Btn, type Command } from '../../src/sim/input.ts';
import { interact } from '../../src/sim/interact.ts';
import { items } from '../../src/sim/items.ts';
import { lampLight } from '../../src/sim/light.ts';
import { power } from '../../src/sim/power.ts';
import type { Sim, System } from '../../src/sim/sim.ts';
import { spawnZombie } from '../../src/sim/spawn.ts';
import { ZState, type Person, type Structure } from '../../src/sim/state.ts';
import { dayLength } from '../../src/sim/time.ts';
import { TILE } from '../../src/world/grid.ts';
import { place, run, testSim, testWorld } from '../helpers.ts';

const LIST: System[] = [interact, items, build, power, home];
const DAYS = [clock, ...LIST];

const go = (sim: Sim, seconds: number, buttons = 0, list = LIST): void =>
  run(sim, Math.round(seconds * 60), { buttons }, list);
const give = (sim: Sim, ...cmds: Command[]): void => run(sim, 1, { cmds }, LIST);
const has = (sim: Sim, id: ItemId): number => countIn(sim.s.player.slots, id);
const said = (sim: Sim): string[] => sim.s.news.map(n => n.key);
function at(sim: Sim, tx: number, ty: number): void {
  Object.assign(sim.s.player, { x: (tx + 0.5) * TILE, y: (ty + 0.5) * TILE });
}
function people(sim: Sim, n: number, role: Person['role'] = 'cook'): void {
  for (let k = 0; k < n; k++) sim.s.people.push({ role, state: 'base', x: 0, y: 0 } as Person);
}

/** Tired, at noon, standing in the house beside the bed of the base. */
function bedroom(): { sim: Sim; bed: Structure } {
  const sim = testSim({}, LIST);
  const { s } = sim;
  const bed = place(sim, 'bed', 101, 103);
  s.base.bed = bed.id;
  s.base.x = 101.5 * TILE;
  s.base.y = 103.5 * TILE;
  s.player.sleep = 40;
  s.t = DAY.dawn + 3000;
  at(sim, 102, 103);
  return { sim, bed };
}

describe('sleep', () => {
  it('starts with the key at the bed, passes quickly and ends when the player is rested', () => {
    const { sim } = bedroom();
    const { s } = sim;
    s.player.torch = 100;
    go(sim, 0.1);
    expect(s.player.focus).toMatchObject({ kind: 'bed', label: 'do.sleep' });
    go(sim, 0.6, Btn.Interact);
    expect(s.player.mode).toBe('sleep');
    expect(s.player.torch).toBe(0);
    expect(timeScale(s)).toBe(DAY.sleepSpeed);
    go(sim, 10);
    expect(s.player.sleep).toBeCloseTo(40 + 10 * NEEDS.sleepGain, 0);
    go(sim, 60 / NEEDS.sleepGain - 10);
    expect(s.player.mode).toBe('free');
    expect(s.player.sleep).toBe(100);
    expect(said(sim)).toEqual(['say.slept']);
    // Out of bed and on the same side of the wall.
    const { x, y } = s.player;
    expect([Math.floor(x / TILE), Math.floor(y / TILE)]).not.toEqual([101, 103]);
    expect(sim.world.building[Math.floor(y / TILE) * 256 + Math.floor(x / TILE)]).toBe(1);
  });

  it('is refused while bleeding, rested, or with the dead or a wave near', () => {
    const { sim, bed } = bedroom();
    const { s } = sim;
    expect(canSleep(s, bed)).toBe('');
    s.player.bleed = 3;
    expect(canSleep(s, bed)).toBe('why.bleeding');
    s.player.bleed = 0;
    const z = spawnZombie(sim, 110 * TILE, 110 * TILE, 'walker', ZState.Sleep);
    expect(canSleep(s, bed)).toBe('');
    s.zombies.state[z] = ZState.Wander;
    expect(canSleep(s, bed)).toBe('why.zombies');
    s.zombies.alive[z] = 0;
    s.night.waves = [{ at: 100, budget: 1, ways: [0], state: 1 }];
    expect(canSleep(s, bed)).toBe('why.wave');
    s.night.waves[0].state = 2;
    expect(canSleep(s, bed)).toBe('');
    s.player.sleep = 99;
    give(sim, { type: 'sleep' });
    expect(s.player.mode).toBe('free');
    expect(said(sim)).toEqual(['why.rested']);
  });

  const wakers: [string, (sim: Sim) => void, string | null][] = [
    ['a blow', sim => hurtPlayer(sim, 5, Cause.Zombie, 0, 0), null],
    ['the command', sim => give(sim, { type: 'wake' }), null],
    ['the warning of a wave', sim => sim.bus.emit(Ev.WaveWarn, 0, 0), 'say.startled'],
    ['the start of a wave', sim => sim.bus.emit(Ev.WaveStart, 0, 0), 'say.startled'],
    ['blows on the walls', sim => hurtStructure(sim, sim.s.structures[1]!, 5), 'say.startled'],
    ['the evening', sim => sim.bus.emit(Ev.Phase, 0, 0, 2, 1), 'say.evening'],
    ['the morning', sim => sim.bus.emit(Ev.Phase, 0, 0, 0, 2), 'say.morning'],
  ];
  it.each(wakers)('ends with %s', (_name, wake, key) => {
    const { sim } = bedroom();
    place(sim, 'barricade', 103, 106);
    give(sim, { type: 'sleep' });
    go(sim, 2);
    expect(sim.s.player.mode).toBe('sleep');
    wake(sim);
    go(sim, 0.1);
    expect(sim.s.player.mode).toBe('free');
    expect(said(sim)).toEqual(key ? [key] : []);
  });

  it('is not disturbed by hunger, but by a zombie that is looking for somebody close by', () => {
    const { sim } = bedroom();
    give(sim, { type: 'sleep' });
    go(sim, 1);
    hurtPlayer(sim, 1, Cause.Hunger);
    go(sim, 0.5);
    expect(sim.s.player.mode).toBe('sleep');
    spawnZombie(sim, 107 * TILE, 109 * TILE, 'walker', ZState.Investigate);
    go(sim, 0.5);
    expect(sim.s.player.mode).toBe('free');
    expect(said(sim)).toEqual(['say.startled']);
  });

  it('ends when the player moves, but not from the key that began it', () => {
    const { sim } = bedroom();
    give(sim, { type: 'sleep' });
    run(sim, 20, { mx: 1 }, LIST);
    expect(sim.s.player.mode).toBe('sleep');
    go(sim, 0.5);
    run(sim, 2, { mx: 1 }, LIST);
    expect(sim.s.player.mode).toBe('free');
  });
});

describe('moving house', () => {
  it('works by day, once a day, beside another bed', () => {
    const { sim } = bedroom();
    const { s } = sim;
    s.base.level = 3;
    const other = place(sim, 'bed', 106, 104);
    s.t = DAY.dawn - 100;
    at(sim, 101, 102);
    give(sim, { type: 'makeBase', id: other.id });
    expect(said(sim)).toEqual(['why.bedFar']);
    at(sim, 105, 104);
    give(sim, { type: 'makeBase', id: other.id });
    expect(said(sim)).toContain('why.moveDay');
    s.t = DAY.dawn + 10;
    go(sim, 0.1);
    expect(s.player.focus).toMatchObject({ kind: 'bed', id: other.id, label: 'do.makeBase' });
    go(sim, 1.3, Btn.Interact);
    expect(s.base).toMatchObject({ bed: other.id, x: 106.5 * TILE, y: 104.5 * TILE, level: 1, moved: 1 });
    expect(said(sim)).toContain('say.newHome');
    at(sim, 102, 103);
    give(sim, { type: 'makeBase', id: 0 });
    expect(said(sim)).toContain('why.movedToday');
    s.day = 2;
    give(sim, { type: 'makeBase', id: 0 });
    expect(s.base.bed).toBe(0);
  });

  it('leaves the base without a bed until a new one stands', () => {
    const { sim, bed } = bedroom();
    const { s } = sim;
    hurtStructure(sim, bed, 999);
    go(sim, 0.1);
    expect(s.base.bed).toBe(-1);
    expect(said(sim)).toEqual(['say.bedLost']);
    s.player.slots[1] = makeStack('wood', 6);
    s.player.slots[2] = makeStack('cloth', 4);
    give(sim, { type: 'build', kind: 'bed', x: 104, y: 104, rot: 0 });
    go(sim, 1.4);
    expect(s.base).toMatchObject({ bed: 0, x: 104.5 * TILE, y: 104.5 * TILE });
    expect(said(sim)).toContain('say.newBed');
  });
});

describe('base levels', () => {
  it('rise as the brief says and make the chests bigger', () => {
    const { sim } = bedroom();
    const { s } = sim;
    const chest = place(sim, 'chest', 104, 103, 0, { store: new Array(BAG.chest).fill(null) });
    const level = (): number => {
      go(sim, 1.1);
      return s.base.level;
    };
    expect(level()).toBe(1);
    expect(nextBaseLevel(s)).toEqual({ level: 2, needs: [{ label: 'home.generator', have: 0, want: 1 }] });
    place(sim, 'generator', 98, 103, 0, { fuel: 6 });
    expect(level()).toBe(2);
    expect(chest.store).toHaveLength(BAG.chest + BASE_LEVELS.chestSlots);
    place(sim, 'infirmary', 106, 101);
    people(sim, 2);
    expect(level()).toBe(2);
    people(sim, 1);
    expect(level()).toBe(3);
    place(sim, 'steelWall', 98, 108);
    expect(level()).toBe(3);
    place(sim, 'turret', 97, 108);
    expect(level()).toBe(4);
    place(sim, 'garden', 96, 108);
    place(sim, 'garden', 95, 108);
    people(sim, 3);
    expect(level()).toBe(5);
    expect(chest.store).toHaveLength(BAG.chest + 4 * BASE_LEVELS.chestSlots);
    expect(nextBaseLevel(s)).toBeNull();
    // A wall lost in the night does not take the level away again.
    s.structures[4] = null;
    expect(level()).toBe(5);
    expect(s.news.filter(n => n.key === 'say.baseLevel').map(n => n.args.n)).toEqual([2, 3, 4, 5]);
  });
});

describe('chest, garden and rain catcher', () => {
  it('opens the chest with the key', () => {
    const { sim } = bedroom();
    const chest = place(sim, 'chest', 103, 102, 0, { store: [makeStack('wood', 5), null] });
    sim.s.structures[0] = null;
    at(sim, 103, 103);
    go(sim, 0.1);
    expect(sim.s.player.focus).toMatchObject({ kind: 'chest', label: 'do.openChest', hold: 0 });
    go(sim, 0.1, Btn.Interact);
    expect(sim.s.player.box).toEqual({ kind: 'chest', id: chest.id });
    give(sim, { type: 'takeAll' });
    expect(has(sim, 'wood')).toBe(5);
  });

  const dawn = (sim: Sim): void => {
    sim.s.t = dayLength(sim.s) - 1;
    run(sim, 1, {}, DAYS);
  };

  it('is ripe every morning, twice as much with a farmer, and waits for a hand', () => {
    const sim = testSim({}, DAYS);
    const { s } = sim;
    const garden = place(sim, 'garden', 104, 108);
    const butt = place(sim, 'rainCatcher', 102, 109);
    dawn(sim);
    expect([garden.uses, butt.uses]).toEqual([BUILD.gardenPerDay, BUILD.rainPerDay]);
    people(sim, 1, 'farmer');
    dawn(sim);
    expect([garden.uses, butt.uses]).toEqual([3, 4]);
    for (let k = 0; k < 9; k++) dawn(sim);
    // What nobody picks spoils after three days.
    expect([garden.uses, butt.uses]).toEqual([2 * HOME.piles, BUILD.rainPerDay * HOME.piles]);
    expect(has(sim, 'food') + has(sim, 'water')).toBe(0);
    go(sim, 0.1);
    expect(s.player.focus).toMatchObject({ kind: 'harvest', label: 'do.harvest', arg: '6' });
    go(sim, HOME.pick + 0.1, Btn.Interact);
    go(sim, 0.1);
    expect(s.player.focus).toMatchObject({ kind: 'harvest', label: 'do.water', arg: '6' });
    go(sim, HOME.pick + 0.1, Btn.Interact);
    expect([has(sim, 'food'), has(sim, 'water'), garden.uses, butt.uses]).toEqual([6, 6, 0, 0]);
  });

  it('catches a little more when it rains', () => {
    const sim = testSim({}, LIST);
    const butt = place(sim, 'rainCatcher', 102, 109);
    go(sim, HOME.rainBottle + 5);
    expect(butt.uses).toBe(0);
    sim.s.sky.now = sim.s.sky.next = 'rain';
    go(sim, HOME.rainBottle + 5);
    expect(butt.uses).toBe(1);
  });
});

describe('fire', () => {
  function hearth(more: Partial<Structure> = {}): { sim: Sim; fire: Structure } {
    const sim = testSim({}, LIST);
    const fire = place(sim, 'campfire', 104, 109, 0, { fuel: 90, ...more });
    return { sim, fire };
  }

  it('burns 45 seconds for a piece of wood, half as long in the rain', () => {
    for (const [sky, left] of [
      ['clear', 60],
      ['rain', 30],
    ] as const) {
      const { sim, fire } = hearth();
      sim.s.sky.now = sim.s.sky.next = sky;
      go(sim, 30);
      expect(fire.fuel, sky).toBeCloseTo(left, 0);
      expect(lampLight(sim, 104.5 * TILE, 110 * TILE)).toBeGreaterThan(0.3);
      go(sim, 62);
      expect(fire.fuel).toBe(0);
      expect(said(sim)).toEqual(['say.out.campfire']);
    }
  });

  it('takes wood piece by piece while the key is held', () => {
    const { sim, fire } = hearth({ fuel: 0 });
    sim.s.player.slots[1] = makeStack('wood', 10);
    go(sim, 0.1);
    expect(sim.s.player.focus).toMatchObject({ kind: 'stoke', label: 'do.addWood' });
    go(sim, HOME.pour * 6 + 0.1, Btn.Interact);
    expect(has(sim, 'wood')).toBe(10 - BUILD.campfireMax);
    expect(fire.fuel).toBeGreaterThan(BUILD.campfirePerWood * BUILD.campfireMax - 5);
    go(sim, 0.1);
    expect(sim.s.player.focus).toBeNull();
  });

  it('cooks with food in the bag', () => {
    const { sim } = hearth();
    sim.s.player.slots[1] = makeStack('wood', 1);
    sim.s.player.slots[2] = makeStack('food', 1);
    go(sim, 0.1);
    expect(sim.s.player.focus).toMatchObject({ kind: 'cook', label: 'do.cook', hold: 3 });
    go(sim, 3.1, Btn.Interact);
    expect([has(sim, 'meal'), has(sim, 'food'), has(sim, 'wood')]).toEqual([2, 0, 0]);
  });

  it('is trampled out by whoever walks through it and can be lit again', () => {
    const { sim, fire } = hearth();
    const z = spawnZombie(sim, 104.5 * TILE, 109.5 * TILE, 'walker', ZState.Wander);
    go(sim, 0.2);
    expect(fire.fuel).toBe(0);
    expect(fire.t).toBeGreaterThan(40);
    expect(sim.s.zombies.burn[z]).toBeGreaterThan(0);
    expect(said(sim)).toEqual(['say.trampled']);
    sim.s.zombies.alive[z] = 0;
    go(sim, 0.1);
    expect(sim.s.player.focus).toMatchObject({ kind: 'light', label: 'do.light' });
    go(sim, HOME.pick + 0.1, Btn.Interact);
    expect(fire.fuel).toBeGreaterThan(40);
  });

  it('wants a new torch on the stand', () => {
    const sim = testSim({}, LIST);
    const st = place(sim, 'torchStand', 104, 109, 0, { fuel: 1 });
    sim.s.player.slots[1] = makeStack('torch', 2);
    go(sim, 1.2);
    expect(said(sim)).toEqual(['say.out.torchStand']);
    expect(sim.s.player.focus).toMatchObject({ kind: 'torchUp', label: 'do.newTorch' });
    go(sim, HOME.pick + 0.1, Btn.Interact);
    expect(st.fuel).toBeGreaterThan(LIGHTS.torch.life - 1);
    expect(has(sim, 'torch')).toBe(1);
  });
});

describe('the first morning', () => {
  const spots = (): ReturnType<typeof testWorld> => {
    const w = testWorld();
    const spot = (kind: string, tx: number, ty: number): void => {
      w.spots.push({ kind, x: (tx + 0.5) * TILE, y: (ty + 0.5) * TILE, region: 3, building: 1, n: 0, angle: 0 });
    };
    spot('bunk', 101, 101);
    spot('generator', 106, 101);
    spot('projector', 104, 107);
    spot('chest', 101, 104);
    return w;
  };

  it('finds a bed, a cold generator, a floodlight and a chest in the station', () => {
    const sim = testSim({}, LIST, spots());
    const { s } = sim;
    expect(s.structures.map(st => st!.kind)).toEqual(['bed', 'generator', 'projector', 'chest']);
    expect(s.structures[1]).toMatchObject({ on: false, fuel: HOME.startFuel });
    expect(s.structures[3]!.store).toHaveLength(BAG.chest);
    expect(countIn(s.structures[3]!.store!, 'wood')).toBeGreaterThan(0);
    expect(s.base).toMatchObject({ bed: 0, x: 101.5 * TILE, y: 101.5 * TILE });
    // Nothing of it is news: the player did not build it.
    expect(sim.bus.n).toBe(0);
  });

  it('is not furnished a second time when a save is loaded', () => {
    const sim = testSim({}, LIST, spots());
    home.init!(sim, false);
    expect(sim.s.structures).toHaveLength(4);
  });
});

describe('under the own roof', () => {
  it('clothes dry quickly', () => {
    const { sim } = bedroom();
    sim.s.player.wet = 60;
    go(sim, 10);
    expect(sim.s.player.wet).toBeCloseTo(60 - 10 * HOME.dry, 0);
    at(sim, 103, 110);
    const { wet } = sim.s.player;
    go(sim, 5);
    expect(sim.s.player.wet).toBe(wet);
  });
});
