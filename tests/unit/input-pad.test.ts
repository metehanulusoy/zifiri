import { afterEach, describe, expect, it } from 'vitest';
import type { ActionId } from '../../src/app/settings.ts';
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
    p.pad([0.57, 0, 0, -0.8]);
    p.frames(2);
    expect(p.speed).toBeCloseTo(0.5, 6);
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

  it('does not look away because a thumb lies on the stick', () => {
    const p = new Desk();
    p.pad([0, 0, 0, -1]);
    p.frames(2);
    p.pad([0, 0, 0.18, 0.18]);
    p.frames(60);
    expect(p.facing).toBeCloseTo(-Math.PI / 2, 1);
  });

  it('reaches the full speed in every direction with a worn stick', () => {
    const p = new Desk();
    for (let deg = 0; deg < 360; deg += 15) {
      const a = (deg * Math.PI) / 180;
      p.pad([Math.cos(a) * 0.91, Math.sin(a) * 0.91, 0, 0]);
      p.frames();
      expect(p.speed, `${deg} degrees`).toBeCloseTo(1, 6);
    }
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
      [0, 1, false, false, 0, 0],
      [0, 0, true, false, 0, 0],
    ]);
  });

  it('hands the right stick to the open page for as long as it is held', () => {
    const p = new Desk();
    const heard: unknown[][] = [];
    onMenu((...a) => heard.push(a));
    p.input.setMenuMode(true);
    p.pad([0, 0, 0, 0], { 9: 1 });
    p.frames();
    heard.length = 0;
    p.pad([0, 0, 0, 1]);
    p.frames(3);
    p.pad([0, 0, 0, 0]);
    p.frames(3);
    const pulled = [0, 0, false, false, 0, 1];
    expect(heard).toEqual([pulled, pulled, pulled, [0, 0, false, false, 0, 0]]);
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

  describe('that the browser does not know', () => {
    /** Triggers on the axes 2 and 5, the cross on the last two, as Linux gives an Xbox pad out. */
    const axes = (x: number, y: number, ax: number, ay: number): number[] => [x, y, -1, ax, ay, -1, 0, 0];
    const lay = (p: Desk, to: number[], pressed: Record<number, number> = {}): ActionId[] => {
      p.pad(to, pressed, '045e-028e-Xbox 360 Wired Controller', '');
      return p.frames(2);
    };

    it('waits for its first button', () => {
      const p = new Desk();
      const before = p.facing;
      lay(p, axes(0, 0, 0, 0));
      lay(p, axes(0, -1, 0, 0));
      expect([p.input.device, p.speed, p.facing]).toEqual(['keyboard', 0, before]);
      lay(p, axes(0, 0, 0, 0), { 2: 1 });
      expect(p.input.device).toBe('pad');
    });

    it('is heard at once, even if the browser has not announced it', () => {
      const p = new Desk();
      lay(p, axes(0, 0, 0, 0));
      // One that never came has gone, so the count says that there is none.
      send([p.page], 'gamepaddisconnected', { gamepad: { index: 3 } });
      p.frames(200);
      lay(p, axes(0, 0, 0, 0), { 2: 1 });
      expect(p.input.device).toBe('pad');
    });

    it('takes the triggers for no stick', () => {
      const p = new Desk();
      lay(p, axes(0, 0, 0, 0), { 2: 1 });
      lay(p, axes(0, 0, 0, 0));
      p.frames(60);
      const { ax, ay } = p.f;
      lay(p, axes(0, 0, 0, 0));
      expect([p.f.ax, p.f.ay, p.speed]).toEqual([ax, ay, 0]);
      lay(p, axes(0, -1, 0, 1));
      expect(p.f.my).toBeCloseTo(-1, 6);
      expect(p.facing).toBeCloseTo(Math.PI / 2, 1);
      // Pulled all the way a trigger is still none.
      lay(p, [0, 0, 1, 1, 0, 1, 0, 0]);
      expect(p.facing).toBeCloseTo(0, 1);
    });

    it('gives a stick back that was held with the first button', () => {
      const p = new Desk();
      lay(p, axes(0, -1, 0, 0), { 0: 1 });
      lay(p, axes(0, 0, 0, 0));
      p.frames(60);
      lay(p, axes(0, -1, 0, 0));
      expect(p.f.my).toBeCloseTo(-1, 6);
    });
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
