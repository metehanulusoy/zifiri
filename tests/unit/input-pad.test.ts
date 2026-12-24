import { afterEach, describe, expect, it } from 'vitest';
import { onAway, onMenu, rumble, watchGame } from '../../src/input/index.ts';
import { Btn } from '../../src/sim/input.ts';
import { testSim } from '../helpers.ts';
import { Desk, send } from './input-kit.ts';

afterEach(() => {
  onAway(() => undefined);
  onMenu(() => undefined);
});

describe('pad', () => {
  it('walks, aims and remembers the last aim', () => {
    const p = new Desk();
    p.pad([0.1, 0.1, 0, 0]);
    p.frames();
    expect([p.speed, p.input.device]).toEqual([0, 'keyboard']);
    p.pad([0.6, 0, 0, -0.8]);
    p.frames(2);
    expect(p.speed).toBeCloseTo((0.6 - 0.18) / (0.95 - 0.18), 6);
    expect(p.facing).toBeCloseTo(-Math.PI / 2, 1);
    expect(p.input.device).toBe('pad');
    p.pad([0, 0, 0, 0]);
    p.frames(60);
    expect(p.facing).toBeCloseTo(-Math.PI / 2, 1);
    // At rest for a while and walking again: the eyes follow the feet.
    p.pad([1, 0, 0, 0]);
    p.frames(30);
    expect(p.facing).toBeCloseTo(0, 6);
  });

  it('pulls a trigger once although it trembles', () => {
    const p = new Desk();
    const seen: number[] = [];
    for (const v of [0.1, 0.3, 0.4, 0.33, 0.37, 0.3, 0.1, 0]) {
      p.pad([0, 0, 0, 0], { 7: v });
      p.frames();
      seen.push(p.f.buttons);
    }
    expect(seen.map(b => b & Btn.Fire)).toEqual([0, 0, 1, 1, 1, 1, 0, 0]);
  });

  it('runs after a click on the stick until the stick rests', () => {
    const p = new Desk();
    p.pad([0, -1, 0, 0], { 10: 1 });
    p.frames(2);
    p.pad([0, -1, 0, 0]);
    p.frames(9);
    expect(p.f.buttons & Btn.Run).toBe(Btn.Run);
    p.pad([0, 0, 0, 0]);
    p.frames();
    p.pad([0, -1, 0, 0]);
    p.frames();
    expect(p.f.buttons & Btn.Run).toBe(0);
  });

  it('moves the focus in menus and rolls nobody afterwards', () => {
    const p = new Desk();
    const heard: unknown[][] = [];
    onMenu((...a) => heard.push(a));
    p.pad([0, 0, 0, 0], { 9: 1 });
    expect(p.frames()).toEqual(['pause']);
    p.input.setMenuMode(true);
    p.pad([0, 0.9, 0, 0]);
    p.frames();
    p.pad([0, 0, 0, 0], { 0: 1 });
    p.frames();
    p.input.setMenuMode(false);
    p.frames(5);
    expect(p.f.buttons).toBe(0);
    p.pad([0, 0, 0, 0]);
    p.frames();
    p.pad([0, 0, 0, 0], { 0: 1 });
    p.frames();
    expect(p.f.buttons).toBe(Btn.Roll);
    expect(heard).toEqual([
      [0, 1, false, false],
      [0, 0, true, false],
    ]);
  });

  it('builds with one button and changes its mind with the other', () => {
    const p = new Desk();
    watchGame(testSim(), true);
    p.pad([0, 0, 0, 0], { 0: 1 });
    p.frames();
    expect([p.f.buttons, p.input.labelOf('fire'), p.input.labelOf('pause')]).toEqual([Btn.Fire, 'A', 'B']);
    p.pad([0, 0, 0, 0], { 1: 1 });
    expect(p.frames()).toEqual(['pause']);
  });

  it('comes and goes, and shakes only when that is wanted', () => {
    const p = new Desk();
    const left: string[] = [];
    onAway(why => left.push(why));
    p.pad([1, 0, 0, 0], { 7: 1 });
    const shaken: unknown[] = [];
    const pad = {
      ...p.pads[0]!,
      vibrationActuator: { playEffect: (...a: unknown[]) => Promise.resolve(shaken.push(a)) },
    };
    p.pads[0] = pad;
    p.frames();
    rumble(0.5, 1, 100);
    rumble(0.1, 0.1, 50);
    expect(shaken).toHaveLength(1);
    p.input.settingsChanged({ ...p.settings, vibration: false });
    p.t += 500;
    rumble(1, 1, 100);
    expect([shaken.length, p.shakes.length]).toEqual([1, 0]);
    p.pads[0] = null;
    send([p.page], 'gamepaddisconnected', { gamepad: pad });
    p.frames();
    expect([p.f.buttons, p.speed, p.input.device, left]).toEqual([0, 0, 'keyboard', ['pad']]);
  });

  it('follows the hand from device to device without flicker', () => {
    const p = new Desk();
    p.pad([0, 0, 0, 0], { 2: 1 });
    p.frames();
    expect([p.input.device, p.input.labelOf('interact')]).toEqual(['pad', 'X']);
    // The table shakes a little: the mouse has moved, but nobody has taken it.
    p.mouse(100, 100);
    p.mouse(103, 100);
    expect(p.input.device).toBe('pad');
    p.t += 600;
    p.mouse(140, 100);
    expect([p.input.device, p.input.labelOf('interact')]).toEqual(['keyboard', 'E']);
    p.pad([0, 0.5, 0, 0]);
    p.frames();
    expect(p.input.device).toBe('keyboard');
    p.finger('down', 1, 100, 300);
    expect(p.input.device).toBe('touch');
    p.down('KeyW');
    expect(p.input.device).toBe('keyboard');
  });
});
