import { afterEach, describe, expect, it } from 'vitest';
import { DAY } from '../../src/data/game.ts';
import { assist, onTap, watchGame } from '../../src/input/index.ts';
import { touchLayout, type ButtonId } from '../../src/input/layout.ts';
import { angleBetween } from '../../src/input/math.ts';
import { ASSIST, STICK } from '../../src/input/tuning.ts';
import { Btn } from '../../src/sim/input.ts';
import type { Sim } from '../../src/sim/sim.ts';
import { spawnZombie } from '../../src/sim/spawn.ts';
import { ZState } from '../../src/sim/state.ts';
import { TILE } from '../../src/world/grid.ts';
import { HOUSE, testSim } from '../helpers.ts';
import { Desk, edges, PHONE, send } from './input-kit.ts';

afterEach(() => onTap(() => undefined));

/** A phone in the hands of somebody who plays on the test meadow. */
function phone(change = {}, shape = PHONE): Desk & { sim: Sim; mid(id: ButtonId): [number, number] } {
  const desk = new Desk(change, { shape, fingers: true });
  const sim = testSim();
  sim.s.player.light.owned = true;
  sim.s.player.slots.fill(null);
  watchGame(sim, false);
  const { spots } = touchLayout(shape, desk.settings.touchSize, desk.settings.leftHanded);
  return Object.assign(desk, {
    sim,
    mid: (id: ButtonId): [number, number] => [spots[id].x + spots[id].w / 2, spots[id].y + spots[id].h / 2],
  });
}
const RADIUS = STICK.radius;
const LYING = { ...PHONE, w: PHONE.h, h: PHONE.w };

describe('touch', () => {
  it('walks quietly inside the ring and runs beyond it', () => {
    const p = phone();
    p.finger('down', 1, 100, 700);
    p.frames();
    expect(p.speed).toBe(0);
    p.finger('move', 1, 100 + RADIUS * 0.3, 700);
    p.frames();
    expect(p.speed).toBeGreaterThan(STICK.creep);
    expect(p.speed).toBeLessThan(1);
    p.finger('move', 1, 100 + RADIUS * 0.55, 700);
    p.frames(30);
    expect([p.speed, p.f.buttons]).toEqual([expect.closeTo(1, 6), 0]);
    expect(p.shakes).toEqual([]);
    // Crossing the ring counts after a moment, and the phone says so once.
    p.finger('move', 1, 100 + RADIUS * 0.9, 700);
    p.frames(3);
    expect(p.f.buttons).toBe(0);
    p.frames(9);
    expect([p.f.buttons, p.shakes.length]).toEqual([Btn.Run, 1]);
    // A thumb that trembles on the ring does not flicker.
    p.finger('move', 1, 100 + RADIUS * 0.56, 700);
    p.frames(2);
    expect(p.f.buttons).toBe(Btn.Run);
    p.finger('move', 1, 100 + RADIUS * 0.4, 700);
    p.frames(2);
    expect(p.f.buttons).toBe(0);
    p.finger('up', 1, 128, 700);
    p.frames();
    expect(p.speed).toBe(0);
  });

  it('aims quietly inside the ring and strikes beyond it', () => {
    const p = phone();
    p.finger('down', 1, 290, 700);
    p.finger('move', 1, 290, 700 - RADIUS * 0.5);
    p.frames(20);
    expect([p.facing, p.f.buttons]).toEqual([expect.closeTo(-Math.PI / 2, 1), 0]);
    p.finger('move', 1, 290, 700 - RADIUS * 1.6);
    p.frames(12);
    expect(p.f.buttons).toBe(Btn.Fire);
    p.finger('up', 1, 290, 700 - RADIUS * 1.6);
    p.frames(12);
    expect([p.facing, p.f.buttons]).toEqual([expect.closeTo(-Math.PI / 2, 1), 0]);
  });

  it('knows a flick and a tap, each good for one blow', () => {
    const p = phone();
    p.finger('down', 1, 290, 700);
    p.finger('move', 1, 290 - RADIUS, 700);
    p.frames();
    p.finger('up', 1, 290 - RADIUS, 700);
    expect(edges(p.steps(9), Btn.Fire)).toBe(1);
    expect(Math.abs(p.facing)).toBeCloseTo(Math.PI, 1);
    // A tap on the picture strikes there.
    p.finger('down', 2, 195, 320);
    p.t += 60;
    p.finger('up', 2, 197, 321);
    expect(edges(p.steps(9), Btn.Fire)).toBe(1);
    expect(p.facing).toBeCloseTo(Math.PI / 2, 1);
    // Unless the canvas had something there.
    onTap(() => true);
    p.finger('down', 3, 195, 320);
    p.finger('up', 3, 195, 320);
    expect(edges(p.steps(9), Btn.Fire)).toBe(0);
  });

  it('strikes on the side that walks only when somebody was touched', () => {
    const p = phone({}, LYING);
    Object.assign(p.ctx, { px: LYING.w / 2, py: LYING.h / 2 });
    p.sim.s.t = DAY.dawn + 1000;
    p.sim.s.player.slots[0] = { id: 'pistol', n: 1, mag: 12 };
    const tap = (x: number, y: number): number => {
      p.finger('down', 1, x, y);
      p.t += 60;
      p.finger('up', 1, x, y);
      return edges(p.steps(9), Btn.Fire);
    };
    const [x, y] = [p.ctx.px - 60, p.ctx.py - 40];
    // A thumb that comes down again and again must not wake the street.
    expect(tap(x, y)).toBe(0);
    expect(tap(p.ctx.px + 80, y)).toBe(1);
    const { player: me } = p.sim.s;
    const spawn = (u: number, v: number): void =>
      void spawnZombie(p.sim, me.x + u / p.ctx.scale, me.y + v / p.ctx.scale / 0.72, 'walker', ZState.Chase);
    spawn(-60, -40);
    expect(tap(x, y)).toBe(1);
    expect(p.facing).toBeCloseTo(Math.atan2(-40 / 0.72, -60), 1);
    // Where the thumb rests nothing strikes, whoever stands behind it.
    const { move } = touchLayout(LYING, 1, false);
    spawn(move.x - p.ctx.px, move.y - p.ctx.py);
    expect(tap(move.x, move.y)).toBe(0);
  });

  it('strikes at somebody under a finger that rests on him, and at nobody else', () => {
    const p = phone();
    p.sim.s.t = DAY.dawn + 1000;
    p.sim.s.player.slots[0] = { id: 'pistol', n: 1, mag: 12 };
    const rest = (ms: number, x: number, y: number, slip = 0): number => {
      p.finger('down', 1, x, y);
      p.t += ms;
      if (slip > 0) p.finger('move', 1, x + slip, y);
      p.finger('up', 1, x + slip, y);
      return edges(p.steps(9), Btn.Fire);
    };
    const { player: me } = p.sim.s;
    const [x, y] = [p.ctx.px + 70, p.ctx.py - 50];
    expect(rest(450, x, y)).toBe(0);
    spawnZombie(p.sim, me.x + 70 / p.ctx.scale, me.y - 50 / p.ctx.scale / 0.72, 'walker', ZState.Chase);
    expect(rest(450, x, y)).toBe(1);
    expect(p.facing).toBeCloseTo(Math.atan2(-50 / 0.72, 70), 1);
    // A thumb that has settled there, or that slides, means something else.
    expect(rest(1200, x, y)).toBe(0);
    expect(rest(450, x, y, 20)).toBe(0);
  });

  it('gives both sticks to thumbs that come down a little above their strip', () => {
    const p = phone();
    const y = PHONE.h - touchLayout(PHONE, 1, false).band - 2;
    p.finger('down', 1, 62, y);
    p.finger('down', 2, 328, y);
    p.finger('move', 1, 62 - RADIUS * 0.6, y);
    p.finger('move', 2, 328, y - RADIUS * 0.6);
    p.frames(20);
    expect([p.f.mx, p.facing]).toEqual([expect.closeTo(-1, 1), expect.closeTo(-Math.PI / 2, 1)]);
  });

  it('gives quick slots to the canvas at the first touch', () => {
    const p = phone();
    const taps: number[][] = [];
    onTap((x, y) => void taps.push([x, y]));
    const { slots } = touchLayout(PHONE, 1, false);
    const [x, y] = [slots.x + 20, slots.y + 30];
    p.finger('down', 1, x, y);
    expect(taps).toEqual([[x, y]]);
    p.finger('up', 1, x, y);
    expect([taps.length, edges(p.steps(9), Btn.Fire)]).toEqual([1, 0]);
  });

  it('finds the quick slots again when the display grows with the letters', () => {
    const p = phone({}, LYING);
    let taps = 0;
    onTap(() => void taps++);
    // Beside the first slot of the small display, on the first slot of the large one.
    const slotAt = (x: number, y: number): boolean => {
      taps = 0;
      p.finger('down', 1, x, y);
      const hit = taps > 0;
      p.finger('cancel', 1, x, y);
      return hit;
    };
    p.frames(3);
    expect([slotAt(290, 360), slotAt(262, 360)]).toEqual([true, false]);
    p.dot = 8 / 3;
    p.frames(3);
    expect([slotAt(290, 360), slotAt(262, 360)]).toEqual([true, true]);
  });

  it('turns the picture with two fingers and with its button', () => {
    const p = phone();
    const turn = (degrees: number): [number, number] => {
      const a = (degrees * Math.PI) / 180;
      return [200 + 60 * Math.cos(a), 300 + 60 * Math.sin(a)];
    };
    p.finger('down', 1, 200, 300);
    p.finger('down', 2, ...turn(0));
    for (let d = 0; d <= 90; d += 5) p.finger('move', 2, ...turn(d));
    // The first step comes after 24 degrees, the second one 40 later.
    expect(p.frames()).toEqual(['turnRight', 'turnRight']);
    for (let d = 90; d >= 25; d -= 5) p.finger('move', 2, ...turn(d));
    expect(p.frames()).toEqual(['turnLeft']);
    p.finger('up', 2, 200, 300);
    p.finger('up', 1, 200, 300);
    expect([edges(p.steps(9), Btn.Fire), p.speed]).toEqual([0, 0]);
    p.finger('down', 3, ...p.mid('camera'));
    p.finger('up', 3, ...p.mid('camera'));
    expect(p.frames()).toEqual(['turnRight']);
    p.finger('down', 3, ...p.mid('camera'));
    expect(p.frames(40)).toEqual(['turnLeft']);
    p.finger('up', 3, ...p.mid('camera'));
    expect(p.frames()).toEqual([]);
  });

  it('uses five fingers at the same time', () => {
    const p = phone();
    p.finger('down', 1, 100, 700);
    p.finger('move', 1, 100, 700 - RADIUS * 0.5);
    p.finger('down', 2, 300, 730);
    p.finger('move', 2, 300 + RADIUS, 730);
    p.finger('down', 3, ...p.mid('crouch'));
    p.finger('down', 4, ...p.mid('light'));
    p.finger('down', 5, ...p.mid('bag'));
    p.finger('down', 6, ...p.mid('map'));
    expect(p.frames(12)).toEqual(['bag']);
    expect(p.f.my).toBeCloseTo(-1, 6);
    // The torch hears how long its button is down: held, it is turned down.
    expect(p.f.buttons).toBe(Btn.Fire | Btn.Crouch | Btn.Light);
  });

  it('changes the meaning of its buttons with the situation', () => {
    const p = phone();
    const press = (id: ButtonId): [number, string[], string[]] => {
      p.frames(1, 0);
      p.finger('down', 1, ...p.mid(id));
      const list = p.frames();
      const now: ReturnType<typeof press> = [p.f.buttons, p.f.cmds.map(c => c.type), list];
      p.finger('up', 1, ...p.mid(id));
      p.frames(2);
      return now;
    };
    const { player } = p.sim.s;
    expect(press('weapon')[0]).toBe(Btn.Alt);
    player.slots[0] = { id: 'pistol', n: 1, mag: 3 };
    player.slots[1] = { id: 'ammo9', n: 10 };
    expect(press('weapon')[0]).toBe(Btn.Reload);
    // Somebody is one step away and comes nearer. That is the moment for a shove, not for a new magazine.
    const near = spawnZombie(p.sim, player.x + 36, player.y, 'walker', ZState.Chase);
    p.frames(40);
    expect(press('weapon')[0]).toBe(Btn.Alt);
    p.sim.s.zombies.alive[near] = 0;
    p.frames(40);
    expect(press('weapon')[0]).toBe(Btn.Reload);
    // Without anything in front of the player there is no context button.
    expect(press('context')[0]).toBe(0);
    player.focus = { kind: 'door', id: 1, x: 0, y: 0, label: 'act.open', arg: '', hold: 0 };
    expect(press('context')[0]).toBe(Btn.Interact);
    watchGame(p.sim, true);
    // For a moment the buttons sleep, then they mean the new thing.
    p.frames(40);
    expect(press('context')[0]).toBe(Btn.Fire);
    expect(press('weapon')[0]).toBe(Btn.Reload);
    expect(press('roll')).toEqual([0, [], ['pause']]);
    watchGame(p.sim, false);
    p.ctx.inVehicle = true;
    player.vehicle = 0;
    p.sim.s.vehicles[0] = { ...p.sim.s.vehicles[0], kind: 'truck' };
    p.frames(40);
    expect(press('weapon')).toEqual([0, ['horn'], []]);
    // The handbrake is held.
    p.finger('down', 1, ...p.mid('roll'));
    expect(p.steps(30).every(b => b === Btn.Roll)).toBe(true);
  });

  it('forgets all fingers when a menu opens or the phone rings', () => {
    const p = phone();
    for (const lose of [() => p.input.setMenuMode(true), () => send([p.page], 'blur')]) {
      p.finger('down', 1, 100, 700);
      p.finger('move', 1, 100, 600);
      p.finger('down', 2, 300, 700);
      p.finger('move', 2, 300, 600);
      p.frames(12);
      expect(p.f.buttons).toBe(Btn.Run | Btn.Fire);
      lose();
      p.input.setMenuMode(false);
      p.finger('move', 1, 100, 640);
      p.frames(12);
      expect([p.speed, p.f.buttons]).toEqual([0, 0]);
      p.finger('up', 1, 100, 640);
      p.finger('cancel', 2, 300, 600);
    }
  });

  it('never clicks in a menu that has opened under the thumb', () => {
    const p = phone();
    const stopped = (type: string, cancelable = true): boolean =>
      send([p.surface], type, { cancelable }).defaultPrevented;
    p.finger('down', 1, ...p.mid('bag'));
    // Some browsers do not let the beginning of a touch be cancelled. Then its end decides.
    expect(stopped('touchstart', false)).toBe(false);
    expect(p.frames()).toEqual(['bag']);
    p.input.setMenuMode(true);
    p.finger('up', 1, ...p.mid('bag'));
    expect(stopped('touchend')).toBe(true);
    // What begins in the menu clicks as it should.
    p.finger('down', 1, 200, 300);
    expect([stopped('touchstart'), stopped('touchend')]).toEqual([false, false]);
    p.finger('up', 1, 200, 300);
    p.input.setMenuMode(false);
    p.finger('down', 1, 200, 300);
    expect([stopped('touchstart'), stopped('touchend')]).toEqual([true, true]);
  });

  it('turns everything over for left-handed players', () => {
    const p = phone({ leftHanded: true });
    p.finger('down', 1, 290, 700);
    p.finger('move', 1, 290 + RADIUS * 0.5, 700);
    p.finger('down', 2, 100, 700);
    p.finger('move', 2, 100, 700 + RADIUS * 0.5);
    p.frames();
    expect([p.f.mx, p.facing]).toEqual([expect.closeTo(1, 6), expect.closeTo(Math.PI / 2, 1)]);
    expect(p.mid('roll')[0]).toBeLessThan(195);
    expect(phone().mid('roll')[0]).toBeGreaterThan(195);
  });
});

describe('help with the aim', () => {
  const DEG = Math.PI / 180;
  /** A bright day on the meadow with one zombie, `off` degrees beside the straight line. */
  function range(off: number, d: number, state: number = ZState.Chase): Sim {
    const sim = testSim();
    sim.s.t = DAY.dawn + 1000;
    const { player: p } = sim.s;
    p.slots.fill(null);
    p.slots[p.hot] = { id: 'pistol', n: 1, mag: 12 };
    spawnZombie(sim, p.x + Math.cos(off * DEG) * d, p.y + Math.sin(off * DEG) * d, 'walker', state);
    return sim;
  }

  it('bends towards the nearest line, up to twelve or eighteen degrees', () => {
    const at = (off: number, strength: 0 | 1 | 2): number => assist(range(off, 120), 0, strength) / DEG;
    expect(at(5, 1)).toBeCloseTo(5, 1);
    expect(at(5, 0)).toBe(0);
    expect(at(17, 1)).toBe(0);
    expect(at(17, 2)).toBeGreaterThan(3);
    expect(ASSIST.map(a => Math.round(a / DEG))).toEqual([0, 12, 18]);
  });

  it('glides and never jumps', () => {
    const sim = range(0, 120);
    let last = assist(sim, -30 * DEG, 1);
    for (let a = -30; a <= 30; a += 0.25) {
      const now = assist(sim, a * DEG, 1);
      expect(angleBetween(last, now)).toBeGreaterThanOrEqual(-1e-9);
      expect(angleBetween(last, now)).toBeLessThan(0.55 * DEG);
      last = now;
    }
  });

  it('does not know more than the eyes', () => {
    expect(assist(range(5, 300), 0, 1)).toBe(0);
    expect(assist(range(5, 120, ZState.Sleep), 0, 1)).toBe(0);
    const night = range(5, 120);
    night.s.t = DAY.dawn + DAY.day + DAY.dusk + 600;
    expect(assist(night, 0, 1)).toBe(0);
    // Somebody inside the house, seen from in front of a wall.
    const sim = range(5, 120);
    const { player: p, zombies: z } = sim.s;
    p.x = (HOUSE.x + 1.5) * TILE;
    p.y = (HOUSE.y + HOUSE.l + 1) * TILE;
    z.x[0] = p.x;
    z.y[0] = p.y - 40;
    expect(assist(sim, -Math.PI / 2 + 0.1, 1)).toBeCloseTo(-Math.PI / 2 + 0.1, 9);
  });

  it('helps thumbs, not the mouse', () => {
    const sim = range(5, 120);
    const p = new Desk();
    watchGame(sim, false);
    p.mouse(p.ctx.px + 200, p.ctx.py, 0);
    p.mouse(p.ctx.px + 200, p.ctx.py, 1);
    p.steps(1);
    expect(p.facing).toBeCloseTo(0, 6);
    p.mouse(p.ctx.px + 200, p.ctx.py, 0);
    p.pad([0, 0, 1, 0], { 7: 1 });
    p.frames(9);
    expect(p.facing / DEG).toBeCloseTo(5, 0);
  });
});
