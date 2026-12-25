import { describe, expect, it } from 'vitest';
import { PI } from '../../src/core/dmath.ts';
import { ITEMS, type ItemId } from '../../src/data/items.ts';
import { HOME } from '../../src/data/loot.ts';
import { HEAT, NOISE } from '../../src/data/player.ts';
import { SKILLS } from '../../src/data/skills.ts';
import { BUILD, POWER_ORDER } from '../../src/data/structures.ts';
import { countIn, makeStack } from '../../src/sim/bag.ts';
import { Ev } from '../../src/sim/bus.ts';
import { items } from '../../src/sim/items.ts';
import { Btn, type Command } from '../../src/sim/input.ts';
import { interact } from '../../src/sim/interact.ts';
import { collectLamps } from '../../src/sim/light.ts';
import { From, heatCell } from '../../src/sim/noise.ts';
import { power, powerReport } from '../../src/sim/power.ts';
import type { Sim } from '../../src/sim/sim.ts';
import type { Structure } from '../../src/sim/state.ts';
import { addProp } from '../../src/world/builder.ts';
import { TILE } from '../../src/world/grid.ts';
import { place, run, testSim, testWorld } from '../helpers.ts';

const LIST = [interact, items, power];

/** The player beside a running generator with a full tank, tile 104/108. */
function game(more: Partial<Structure> = {}): { sim: Sim; gen: Structure } {
  const sim = testSim({}, LIST);
  const gen = place(sim, 'generator', 104, 108, 0, { fuel: BUILD.generatorTank, ...more });
  return { sim, gen };
}
const go = (sim: Sim, seconds: number, buttons = 0): void => run(sim, Math.round(seconds * 60), { buttons }, LIST);
const give = (sim: Sim, ...cmds: Command[]): void => run(sim, 1, { cmds }, LIST);
const has = (sim: Sim, id: ItemId): number => countIn(sim.s.player.slots, id);
const said = (sim: Sim): string[] => sim.s.news.map(n => n.key);
/** Events of one kind since the last look, as their first value. */
function heard(sim: Sim, type: number): number[] {
  const { bus } = sim;
  const list = [...Array(bus.n).keys()].filter(e => bus.type[e] === type).map(e => bus.a(e));
  bus.clear();
  return list;
}

describe('sharing out the power', () => {
  /** Two floodlights, two turrets and a radio: eleven, one more than a generator gives. */
  function board(): { sim: Sim; lamps: Structure[]; turrets: Structure[]; radio: Structure } {
    const { sim } = game();
    const lamps = [place(sim, 'projector', 100, 110), place(sim, 'projector', 101, 110)];
    const turrets = [place(sim, 'turret', 102, 110), place(sim, 'turret', 105, 110)];
    const radio = place(sim, 'radio', 104, 104);
    return { sim, lamps, turrets, radio };
  }
  const lit = (list: Structure[]): boolean[] => list.map(st => st.powered);

  it('feeds everything while there is enough', () => {
    const { sim, lamps, turrets, radio } = board();
    radio.on = false;
    go(sim, 0.2);
    expect([...lit(lamps), ...lit(turrets), radio.powered]).toEqual([true, true, true, true, false]);
    expect(powerReport(sim.s)).toMatchObject({ supply: 10, load: 10 });
    expect(said(sim)).toEqual([]);
  });

  it('switches off from the end of the list when there is too little', () => {
    const { sim, lamps, turrets, radio } = board();
    radio.on = false;
    go(sim, 0.2);
    heard(sim, Ev.Power);
    give(sim, { type: 'toggle', id: radio.id });
    go(sim, 0.2);
    // Radio, fence, turrets, floodlights: the last floodlight goes dark.
    expect([...lit(lamps), ...lit(turrets), radio.powered]).toEqual([true, false, true, true, true]);
    expect(heard(sim, Ev.Power)).toEqual([2]);
    expect(said(sim)).toEqual(['say.overload']);
  });

  it('follows the order the player chose', () => {
    const { sim, lamps, turrets, radio } = board();
    give(sim, { type: 'priority', order: ['projector', 'turret', 'radio', 'projector', 'nonsense'] });
    expect(sim.s.base.order).toEqual(['projector', 'turret', 'radio', 'electricFence', 'street']);
    expect([...sim.s.base.order].sort()).toEqual([...POWER_ORDER].sort());
    go(sim, 0.2);
    expect([...lit(lamps), ...lit(turrets), radio.powered]).toEqual([true, true, true, true, false]);
    give(sim, { type: 'priority', order: ['radio', 'projector'] });
    go(sim, 0.2);
    // Eleven asked, ten given: one turret of three goes, and that is enough.
    expect([...lit(lamps), ...lit(turrets), radio.powered]).toEqual([true, true, true, false, true]);
  });

  it('gives nothing outside the base', () => {
    const { sim, lamps } = board();
    sim.s.base.x += 800;
    go(sim, 0.2);
    expect(lamps[0].powered).toBe(false);
  });
});

describe('fuel', () => {
  const night = 270;

  it('lasts as the brief says: three cans a night at ten power, less than one when idle', () => {
    const { sim, gen } = game();
    for (let k = 0; k < 5; k++) place(sim, 'projector', 100 + k, 111);
    go(sim, night);
    expect(BUILD.generatorTank - gen.fuel).toBeCloseTo(3, 1);
    const quiet = game();
    go(quiet.sim, night);
    expect(BUILD.generatorTank - quiet.gen.fuel).toBeCloseTo(0.9, 1);
  });

  it('lasts longer in thrifty hands, and the board knows for how long', () => {
    const { sim, gen } = game({ fuel: 1 });
    for (let k = 0; k < 5; k++) place(sim, 'projector', 100 + k, 111);
    sim.s.player.skills.push('thrifty');
    go(sim, 0.1);
    const { seconds } = powerReport(sim.s);
    expect(seconds).toBeCloseTo(HOME.canLasts / SKILLS.thrifty.value, -1);
    go(sim, seconds - 1);
    expect(gen.powered).toBe(true);
    go(sim, 2);
    expect(gen).toMatchObject({ powered: false, fuel: 0 });
  });

  it('runs out with a word before and after, and everything goes dark', () => {
    const { sim, gen } = game({ fuel: 1.02 });
    const lamp = place(sim, 'projector', 100, 111);
    go(sim, 0.5);
    expect(lamp.powered).toBe(true);
    expect([heard(sim, Ev.Power), said(sim)]).toEqual([[1], []]);
    go(sim, 10);
    expect(said(sim)).toEqual(['say.lowFuel']);
    go(sim, 300);
    expect(said(sim)).toEqual(['say.lowFuel', 'say.noFuel']);
    expect([gen.powered, lamp.powered]).toEqual([false, false]);
    const { bus } = sim;
    const last = [...Array(bus.n).keys()].filter(e => bus.type[e] === Ev.Generator || bus.type[e] === Ev.Power);
    expect(last.map(e => [bus.type[e], bus.a(e)])).toEqual([
      [Ev.Generator, 0],
      [Ev.Power, 0],
    ]);
  });

  it('is poured in can by can while the key is held', () => {
    const { sim, gen } = game({ fuel: 0, on: false });
    sim.s.player.slots[1] = makeStack('fuel', ITEMS.fuel.stack);
    go(sim, 0.1);
    expect(sim.s.player.focus).toMatchObject({ kind: 'refuel', label: 'do.refuel' });
    go(sim, HOME.pour * 2 + 0.1, Btn.Interact);
    go(sim, 0.1);
    expect([gen.fuel, has(sim, 'fuel')]).toEqual([2, 3]);
    // With something in the tank the same key starts it first and then goes on pouring.
    expect(sim.s.player.focus).toMatchObject({ kind: 'starter', label: 'do.start', hold: 0 });
    go(sim, 0.1, Btn.Interact);
    go(sim, 0.2);
    expect(gen).toMatchObject({ on: true, powered: true });
    expect(sim.s.player.focus).toMatchObject({ kind: 'refuel' });
    go(sim, HOME.pour * 3 + 0.2, Btn.Interact);
    expect(gen.fuel).toBeGreaterThan(4.9);
    expect(has(sim, 'fuel')).toBe(0);
  });

  it('fits six cans and gives them back on demand', () => {
    const { sim, gen } = game({ fuel: 3.4, on: false });
    sim.s.player.slots[1] = makeStack('fuel', 5);
    give(sim, { type: 'fuel', id: gen.id, n: 5 });
    expect(gen.fuel).toBeCloseTo(5.4);
    expect(has(sim, 'fuel')).toBe(3);
    give(sim, { type: 'fuel', id: gen.id, n: -9 });
    expect(gen.fuel).toBeCloseTo(0.4);
    expect(has(sim, 'fuel')).toBe(8);
    sim.s.player.x += 200;
    give(sim, { type: 'fuel', id: gen.id, n: 1 });
    expect(said(sim)).toEqual(['why.far']);
  });

  it('is needed to start', () => {
    const { sim, gen } = game({ fuel: 0, on: false });
    give(sim, { type: 'toggle', id: gen.id });
    expect(gen.on).toBe(false);
    expect(said(sim)).toEqual(['why.noFuel']);
  });
});

describe('noise and warmth', () => {
  it('hums once a second, quieter with a muffler', () => {
    const { sim } = game();
    go(sim, 0.5);
    heard(sim, Ev.Noise);
    go(sim, 5);
    expect(heard(sim, Ev.Noise)).toEqual(new Array(5).fill(NOISE.generator));
    sim.s.player.skills.push('muffler');
    go(sim, 1);
    const { bus } = sim;
    const e = [...Array(bus.n).keys()].find(k => bus.type[k] === Ev.Noise)!;
    expect(bus.a(e)).toBeCloseTo(NOISE.generator * SKILLS.muffler.value);
    expect(bus.b(e)).toBe(From.Generator);
    expect(sim.s.heat[heatCell(104 * TILE, 108 * TILE)]).toBeCloseTo(6 * HEAT.generator, 1);
  });
});

describe('switches', () => {
  it('work within 400 px of a generator, and beside a thing', () => {
    const { sim } = game();
    const lamp = place(sim, 'projector', 100, 100);
    const toggle = (): void => give(sim, { type: 'toggle', id: lamp.id });
    sim.s.player.x = 104 * TILE + 390;
    toggle();
    expect(lamp.on).toBe(false);
    sim.s.player.x = 104 * TILE + 420;
    toggle();
    expect(lamp.on).toBe(false);
    expect(said(sim)).toEqual(['why.switchFar']);
    sim.s.structures[0] = null;
    sim.s.player.x = 101.5 * TILE;
    sim.s.player.y = 100.5 * TILE;
    toggle();
    expect(lamp.on).toBe(true);
  });

  it('turns a floodlight to where the player looks, not at once', () => {
    const { sim } = game();
    const lamp = place(sim, 'projector', 102, 108, 0, { angle: 0 });
    sim.s.player.angle = PI / 2;
    go(sim, 0.1);
    sim.s.structures[0]!.hp = 300;
    give(sim, { type: 'aimAt', id: lamp.id, angle: PI / 2 });
    go(sim, 0.2);
    expect(lamp.angle).toBeGreaterThan(0.4);
    expect(lamp.angle).toBeLessThan(0.8);
    go(sim, 0.6);
    expect(lamp.angle).toBeCloseTo(PI / 2, 5);
    // The short way round.
    give(sim, { type: 'aimAt', id: lamp.id, angle: -PI / 4 });
    go(sim, 0.4);
    expect(lamp.angle).toBeLessThan(PI / 2);
    go(sim, 1);
    expect(lamp.angle).toBeCloseTo(1.75 * PI, 5);
  });

  it('lets a floodlight warm up in a second and a bit, and go dark much faster', () => {
    const { sim } = game();
    const lamp = place(sim, 'projector', 102, 108, 0, { on: false });
    const light = (): number => {
      const { list, n } = collectLamps(sim);
      return list.slice(0, n).find(l => l.id === lamp.id)?.glow ?? 0;
    };
    go(sim, 0.2);
    expect(light()).toBe(0);
    lamp.on = true;
    go(sim, HOME.warm / 2);
    expect(light()).toBeGreaterThan(0.3);
    expect(light()).toBeLessThan(0.7);
    go(sim, HOME.warm);
    expect(light()).toBe(1);
    lamp.on = false;
    go(sim, HOME.cool + 0.2);
    expect(light()).toBe(0);
  });

  it('loads nails into a turret up to the brim', () => {
    const { sim } = game();
    const st = place(sim, 'turret', 102, 108, 0, { fuel: 10 });
    sim.s.structures[0] = null;
    sim.s.player.slots[1] = makeStack('nails', 80);
    sim.s.player.slots[2] = makeStack('nails', 80);
    go(sim, 0.1);
    expect(sim.s.player.focus).toMatchObject({ kind: 'nails', label: 'do.nails' });
    go(sim, HOME.load + 0.1, Btn.Interact);
    expect([st.fuel, has(sim, 'nails')]).toEqual([BUILD.turretNails, 10]);
  });
});

describe('a blown fuse', () => {
  it('keeps everything dark until it is changed: five seconds, two with a spare one', () => {
    for (const spare of [false, true]) {
      const { sim, gen } = game();
      const lamp = place(sim, 'projector', 100, 111);
      if (spare) sim.s.player.slots[1] = makeStack('fuse', 2);
      go(sim, 0.2);
      expect(lamp.powered).toBe(true);
      sim.s.base.fuse = true;
      go(sim, 0.2);
      expect([gen.powered, lamp.powered]).toEqual([false, false]);
      expect(sim.s.player.focus).toMatchObject({ kind: 'fuse', label: 'do.fuse' });
      const time = spare ? HOME.spareFuse : BUILD.fuseTime;
      go(sim, time - 0.2, Btn.Interact);
      expect(sim.s.base.fuse).toBe(true);
      go(sim, 0.4, Btn.Interact);
      expect(sim.s.base.fuse).toBe(false);
      go(sim, 0.2);
      expect(lamp.powered).toBe(true);
      expect(has(sim, 'fuse')).toBe(spare ? 1 : 0);
    }
  });

  it('is what the switch for the whole yard answers with, and the lamps stay as they were', () => {
    const { sim } = game();
    const lamp = place(sim, 'projector', 100, 111);
    sim.s.base.fuse = true;
    go(sim, 0.2);
    for (const n of [1, 2]) {
      give(sim, { type: 'master' });
      expect(said(sim)).toEqual(Array(n).fill('event.fuse.now'));
      expect(lamp.on).toBe(true);
    }
    sim.s.base.fuse = false;
    give(sim, { type: 'master' });
    expect(lamp.on).toBe(false);
  });
});

describe('the switch for the whole yard while the generator stands still', () => {
  it('never takes the light away for later, however often it is pressed', () => {
    const { sim, gen } = game();
    const lamp = place(sim, 'projector', 100, 111);
    gen.on = false;
    for (let n = 1; n <= 3; n++) {
      give(sim, { type: 'master' });
      expect(said(sim)).toEqual(Array(n).fill('say.lampsWait'));
      expect(lamp.on).toBe(true);
    }
    // What was put out while there was light waits with the others.
    lamp.on = false;
    give(sim, { type: 'master' });
    expect(lamp.on).toBe(true);
    gen.on = true;
    go(sim, 0.2);
    expect(lamp.powered).toBe(true);
  });
});

describe('the street line', () => {
  function street(): Sim {
    const w = testWorld();
    for (const x of [96, 101, 106, 111, 150]) {
      addProp(w, 'lampPost', x * TILE, 118 * TILE);
      w.lamps.push({ x: x * TILE, y: 118 * TILE, prop: w.props.length - 1 });
    }
    const sim = testSim({}, LIST, w);
    place(sim, 'generator', 104, 108, 0, { fuel: 6 });
    return sim;
  }
  const lamps = (sim: Sim): number[] => {
    const { list, n } = collectLamps(sim);
    return list
      .slice(0, n)
      .filter(l => l.kind === 'street')
      .map(l => l.x / TILE);
  };

  it('costs metal and parts and lights the three nearest lamps', () => {
    const sim = street();
    give(sim, { type: 'streetLine' });
    expect(said(sim)).toEqual(['why.material']);
    sim.s.player.slots[1] = makeStack('metal', 5);
    sim.s.player.slots[2] = makeStack('parts', 2);
    give(sim, { type: 'streetLine' });
    expect([has(sim, 'metal'), has(sim, 'parts')]).toEqual([1, 0]);
    expect(sim.s.news.at(-1)).toMatchObject({ key: 'say.wired', args: { n: 3 } });
    go(sim, 0.2);
    expect(sim.s.base.street).toBe(true);
    expect(lamps(sim).sort((a, b) => a - b)).toEqual([101, 106, 111]);
    expect(powerReport(sim.s).load).toBe(BUILD.streetPower);
    give(sim, { type: 'toggle', id: -1 });
    go(sim, 0.2);
    expect(lamps(sim)).toEqual([]);
    give(sim, { type: 'toggle', id: -1 });
    go(sim, 0.2);
    expect(lamps(sim)).toHaveLength(3);
    give(sim, { type: 'streetLine' });
    expect(said(sim)).toContain('why.wired');
  });

  it('goes dark first when the power is short', () => {
    const sim = street();
    sim.s.player.slots[1] = makeStack('metal', 5);
    sim.s.player.slots[2] = makeStack('parts', 2);
    give(sim, { type: 'streetLine' });
    for (let k = 0; k < 4; k++) place(sim, 'projector', 98 + k, 111);
    go(sim, 0.2);
    expect(sim.s.base.street).toBe(false);
    expect(lamps(sim)).toEqual([]);
  });
});

describe('a loaded game', () => {
  it('goes on as it was, without announcing anything', () => {
    const { sim } = game();
    place(sim, 'projector', 100, 111);
    go(sim, 0.2);
    sim.bus.clear();
    power.init!(sim, false);
    go(sim, 0.5);
    expect(heard(sim, Ev.Power)).toEqual([]);
    expect(said(sim)).toEqual([]);
  });
});
