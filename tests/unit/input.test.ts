import { afterEach, describe, expect, it } from 'vitest';
import { setLang } from '../../src/i18n/index.ts';
import { codeLabel, deadzone, onAway, padLabel, readLayout } from '../../src/input/index.ts';
import { screenToWorld, watchGame } from '../../src/input/index.ts';
import { forgetLayout, learnKey } from '../../src/input/labels.ts';
import { TILT } from '../../src/input/math.ts';
import { AIM } from '../../src/input/tuning.ts';
import { TILT as DRAWN_TILT } from '../../src/render/bake.ts';
import { Camera } from '../../src/render/camera.ts';
import { Btn } from '../../src/sim/input.ts';
import type { Player } from '../../src/sim/state.ts';
import { testSim } from '../helpers.ts';
import { Desk, edges, send } from './input-kit.ts';

afterEach(() => {
  onAway(() => undefined);
  forgetLayout();
  setLang('tr');
});

describe('screen and world', () => {
  it('undoes what the camera does, from all eight sides', () => {
    expect(TILT).toBe(DRAWN_TILT);
    const cam = new Camera();
    for (let turn = 0; turn < 8; turn++) {
      cam.setTurn(turn);
      const w = screenToWorld(30, -17, cam.angle);
      expect(cam.sx(w.x, w.y) - cam.sx(0, 0)).toBeCloseTo(30, 9);
      expect(cam.sy(w.x, w.y) - cam.sy(0, 0)).toBeCloseTo(-17, 9);
    }
  });

  it('rescales a stick after its dead zone', () => {
    expect(deadzone(0.14, 0.18)).toEqual({ x: 0, y: 0 });
    expect(deadzone(0.25, 0).x).toBeLessThan(0.02);
    expect(deadzone(0.6, 0.8)).toEqual({ x: expect.closeTo(0.6, 9), y: expect.closeTo(0.8, 9) });
  });
});

describe('keyboard and mouse', () => {
  it('walks at the same speed in every direction and from every side', () => {
    const p = new Desk();
    const ways: [string[], number, number][] = [
      [['KeyW'], 0, -1],
      [['KeyD'], 1, 0],
      [['KeyW', 'KeyD'], 1, -1],
      [['ArrowDown', 'KeyA'], -1, 1],
    ];
    for (const [keys, x, y] of ways)
      for (let turn = 0; turn < 8; turn++) {
        p.ctx.angle = (turn * Math.PI) / 4;
        for (const k of keys) p.down(k);
        p.steps(1);
        expect(p.speed).toBeCloseTo(1, 9);
        // Straight on the screen stays straight on the screen, however the camera is turned.
        const [c, s] = [Math.cos(p.ctx.angle), Math.sin(p.ctx.angle)];
        const seen = Math.atan2((p.f.mx * s + p.f.my * c) * TILT, p.f.mx * c - p.f.my * s);
        expect(Math.cos(seen - Math.atan2(y, x))).toBeCloseTo(1, 9);
        for (const k of keys) p.up(k);
      }
    p.steps(1);
    expect(p.speed).toBe(0);
  });

  it('holds an action as long as one of its keys is down', () => {
    const p = new Desk();
    p.down('KeyW');
    p.down('ArrowUp');
    p.up('KeyW');
    p.steps(1);
    expect(p.f.my).toBeLessThan(0);
    p.up('ArrowUp');
    p.steps(1);
    expect(p.f.my).toBe(0);
  });

  it('hands every press over exactly once, however many steps a frame has', () => {
    const p = new Desk();
    for (const [code, bit] of [
      ['Space', Btn.Roll],
      ['KeyR', Btn.Reload],
      ['KeyF', Btn.Light],
    ] as const) {
      p.press(code);
      p.frames(3, 0);
      expect(edges(p.steps(5), bit)).toBe(1);
      p.down(code);
      expect(edges(p.steps(9), bit)).toBe(1);
      p.up(code);
      expect(edges(p.steps(3), bit)).toBe(0);
    }
    // Two quick clicks between two frames are two blows.
    for (const b of [1, 0, 1, 0]) p.mouse(200, 100, b);
    expect(edges(p.steps(6), Btn.Fire)).toBe(2);
    // A press that nobody has fetched for long is forgotten, the button that is still down is not.
    p.press('Space');
    p.down('KeyE');
    p.t += 2000;
    const late = p.steps(3);
    expect([edges(late, Btn.Roll), edges(late, Btn.Interact)]).toEqual([0, 1]);
  });

  it('switches or holds, as the player likes', () => {
    const p = new Desk({ toggleRun: true, toggleCrouch: true });
    p.press('ShiftLeft');
    expect(p.steps(2)[1]).toBe(Btn.Run);
    p.press('KeyC');
    expect(p.steps(2)[1]).toBe(Btn.Crouch);
    p.press('KeyC');
    expect(p.steps(1)[0]).toBe(0);
    p.input.settingsChanged({ ...p.settings, toggleRun: false, toggleCrouch: false });
    p.down('KeyC');
    expect(p.steps(1)[0]).toBe(Btn.Crouch);
    p.up('KeyC');
    expect(p.steps(1)[0]).toBe(0);
  });

  describe('at work', () => {
    const work = { kind: 'deed:search', id: 1, t: 0, total: 2, slot: -1 };
    /** A search that has begun with one short press. */
    const search = (settings = {}): { p: Desk; player: Player } => {
      const p = new Desk(settings);
      const sim = testSim();
      watchGame(sim, false);
      p.press('KeyE');
      expect(edges(p.steps(3), Btn.Interact)).toBe(1);
      sim.s.player.action = { ...work };
      return { p, player: sim.s.player };
    };
    const holds = (list: number[]): boolean => list.every(b => (b & Btn.Interact) !== 0);

    it('goes on after one press until it is done', () => {
      const { p, player } = search();
      expect(holds(p.steps(90))).toBe(true);
      player.action = null;
      expect(p.steps(2)[1]).toBe(0);
      // Doors open at once. The next press must not be swallowed.
      p.press('KeyE');
      p.steps(4);
      p.press('KeyE');
      expect(edges(p.steps(4), Btn.Interact)).toBe(1);
    });

    it('ends when the feet set off and with a second press', () => {
      const one = search();
      one.p.steps(2);
      one.p.down('KeyD');
      expect(one.p.steps(2)[1] & Btn.Interact).toBe(0);
      const two = search();
      two.p.steps(100);
      two.p.press('KeyE');
      expect(two.p.steps(20).some(b => (b & Btn.Interact) !== 0)).toBe(false);
    });

    it('ends a row with a second press as well, but not with the one meant for the next', () => {
      const { p, player } = search();
      p.steps(80);
      // The next pocket begins by itself.
      player.action = { ...work, id: 2 };
      p.steps(6);
      p.press('KeyE');
      expect(holds(p.steps(20))).toBe(true);
      p.steps(20);
      p.press('KeyE');
      expect(p.steps(10).some(b => (b & Btn.Interact) !== 0)).toBe(false);
    });

    it('makes way for whatever else the hands are to do, once they are free', () => {
      for (const [code, bit] of [
        ['Space', Btn.Roll],
        ['KeyR', Btn.Reload],
      ] as const) {
        const { p } = search();
        p.steps(2);
        p.press(code);
        // One empty step in between, or the simulation would still see the hands at work.
        expect(p.steps(3)).toEqual([0, bit, 0]);
      }
      const { p } = search();
      p.steps(2);
      p.press('Digit3');
      p.steps(1);
      expect(p.f.cmds).toEqual([]);
      p.steps(1);
      expect(p.f.cmds).toEqual([{ type: 'slot', i: 2 }]);
      // The lamp and the camera disturb nobody.
      const other = search();
      for (const code of ['KeyF', 'KeyX', 'KeyC']) other.p.press(code);
      expect(holds(other.p.steps(10))).toBe(true);
    });

    it('lasts only as long as the key is held for those who want it so', () => {
      const { p } = search({ holdWork: true });
      expect(p.steps(2)).toEqual([0, 0]);
      p.down('KeyE');
      expect(holds(p.steps(90))).toBe(true);
      p.up('KeyE');
      expect(p.steps(1)).toEqual([0]);
    });
  });

  it('lets go when the page loses the keyboard', () => {
    const p = new Desk();
    const left: string[] = [];
    onAway(why => left.push(why));
    const losses = [
      () => send([p.page], 'blur'),
      () => {
        p.doc.hidden = true;
        send([p.doc], 'visibilitychange');
      },
      () => send([p.doc], 'fullscreenchange'),
      () => p.down('MetaLeft', { metaKey: true }),
    ];
    for (const lose of losses) {
      p.down('KeyD');
      p.down('ShiftLeft');
      p.mouse(300, 100, 1);
      expect(p.steps(1)[0]).toBe(Btn.Run | Btn.Fire);
      lose();
      expect(p.steps(2)).toEqual([0, 0]);
      expect(p.speed).toBe(0);
      p.mouse(300, 100, 0);
      p.doc.hidden = false;
    }
    expect(left).toEqual(['blur', 'hidden', 'fullscreen']);
  });

  it('sleeps under a menu and wakes up without old blows', () => {
    const p = new Desk();
    p.down('KeyW');
    p.mouse(300, 100, 1);
    p.steps(1);
    p.down('Tab');
    expect(p.frames(1, 0)).toEqual(['bag']);
    p.input.setMenuMode(true);
    // In a menu Space presses buttons and Tab moves on; that is not for us to stop.
    expect(p.down('Space').defaultPrevented).toBe(false);
    expect([...p.steps(2), p.speed]).toEqual([0, 0, 0]);
    p.down('KeyM');
    expect(p.frames()).toEqual(['map']);
    p.input.setMenuMode(false);
    expect([p.steps(2)[1], p.speed]).toEqual([0, expect.closeTo(1, 9)]);
    p.mouse(300, 100, 0);
    p.mouse(300, 100, 1);
    expect(p.steps(1)[0]).toBe(Btn.Fire);
  });

  it('leaves the browser, AltGr and text fields alone', () => {
    const p = new Desk();
    expect(p.down('KeyR', { ctrlKey: true }).defaultPrevented).toBe(false);
    expect(p.down('F5').defaultPrevented).toBe(false);
    p.down('KeyE', { key: 'e', target: { tagName: 'INPUT', type: 'text' } });
    // Turkish keyboards write € with AltGr and E, and Windows sends a Control before it.
    const keys = { ...p.settings.keys, crouch: ['ControlLeft'] };
    p.input.settingsChanged({ ...p.settings, keys, toggleCrouch: false });
    p.down('ControlLeft', { ctrlKey: true });
    p.down('AltRight', { key: 'AltGraph', ctrlKey: true, altKey: true });
    const graph = { ctrlKey: true, altKey: true, getModifierState: (m: string) => m === 'AltGraph' };
    p.down('KeyE', { key: '€', ...graph });
    expect(p.steps(6)).toEqual([0, 0, 0, 0, 0, 0]);
    p.up('KeyE');
    p.up('AltRight');
    // A Control alone is a Control.
    p.down('ControlLeft', { ctrlKey: true });
    expect(p.steps(4)[3]).toBe(Btn.Crouch);
    for (const code of ['Tab', 'Space', 'ArrowUp', 'PageDown']) expect(p.down(code).defaultPrevented).toBe(true);
    expect(send([p.surface], 'contextmenu').defaultPrevented).toBe(true);
  });

  it('gives one slot per notch of the wheel and few per swipe of a touch pad', () => {
    const p = new Desk();
    const turned = (delta: number, props = {}): number[] => {
      p.wheel(delta, props);
      p.steps(1);
      return p.f.cmds.map(c => (c.type === 'cycle' ? c.by : 0));
    };
    expect(turned(100)).toEqual([1]);
    p.t += 200;
    expect(turned(-3, { deltaMode: 1 })).toEqual([-1]);
    p.t += 200;
    expect(turned(0, { deltaX: 100, shiftKey: true })).toEqual([1]);
    p.t += 200;
    const swipe = Array.from({ length: 20 }, () => turned(12)).flat();
    expect(swipe.length).toBeGreaterThan(1);
    expect(swipe.length).toBeLessThan(5);
  });

  it('follows new bindings at once', () => {
    const p = new Desk();
    const keys = { ...p.settings.keys, fire: ['KeyL'], interact: ['Mouse0'], bag: ['KeyU'] };
    p.input.settingsChanged({ ...p.settings, keys });
    p.mouse(200, 100, 1);
    p.down('KeyL');
    p.down('KeyU');
    expect(p.steps(1)[0]).toBe(Btn.Fire | Btn.Interact);
    expect(p.frames(1, 0)).toEqual(['bag']);
    expect(p.input.labelOf('fire')).toBe('L');
  });

  it('aims at the point under the mouse, before that along the way', () => {
    const p = new Desk();
    p.down('KeyD');
    p.steps(30);
    expect([p.facing, p.f.ax]).toEqual([expect.closeTo(0, 6), expect.closeTo(AIM.walk, 6)]);
    p.mouse(p.ctx.px, p.ctx.py - 72);
    p.steps(1);
    expect([p.f.ax, p.f.ay]).toEqual([expect.closeTo(0, 6), expect.closeTo(-50, 6)]);
  });

  it('wraps a wound with whatever fits it', () => {
    const p = new Desk();
    const sim = testSim();
    watchGame(sim, false);
    const { player } = sim.s;
    player.slots.fill(null);
    p.press('KeyG');
    expect([p.frames(), p.f.cmds]).toEqual([['bandage'], []]);
    player.slots[2] = { id: 'medkit', n: 1 };
    player.slots[4] = { id: 'bandage', n: 2 };
    for (const [hp, i] of [
      [80, 4],
      [10, 2],
    ]) {
      player.hp = hp;
      p.press('KeyG');
      p.steps(1);
      expect(p.f.cmds).toEqual([{ type: 'use', i }]);
    }
  });

  it('drops all listeners in the end', () => {
    const p = new Desk();
    p.input.dispose();
    expect([p.page, p.doc, p.surface, p.overlay].map(e => e.listeners)).toEqual([0, 0, 0, 0]);
  });
});

describe('names of keys', () => {
  it('knows the letters of Turkish keyboards', async () => {
    const at = (...codes: string[]): string => codes.map(codeLabel).join('');
    const six = ['BracketLeft', 'BracketRight', 'Quote', 'Semicolon', 'Comma', 'Period'];
    expect(at(...six)).toBe('ĞÜİŞÖÇ');
    expect([codeLabel('KeyI'), codeLabel('Space'), codeLabel('Mouse0')]).toEqual(['I', 'Boşluk', 'Sol tık']);
    // One typed letter gives a Turkish F keyboard away.
    learnKey('KeyQ', 'f');
    expect(at('KeyW', 'KeyE', 'KeyZ', 'Quote')).toBe('GĞJŞ');
    forgetLayout();
    setLang('en');
    expect(at(...six)).toBe("[]';,.");
    const map: [string, string][] = [
      ['KeyQ', 'a'],
      ['KeyI', 'i'],
      ['Semicolon', 'm'],
    ];
    await readLayout({ keyboard: { getLayoutMap: () => Promise.resolve(map) } });
    expect(at('KeyQ', 'KeyI', 'Semicolon')).toBe('AIM');
  });

  it('names pad buttons the way they are printed', () => {
    expect([0, 1, 7].map(i => padLabel(i, 'Xbox 360 Controller'))).toEqual(['A', 'B', 'RT']);
    expect([0, 1, 7].map(i => padLabel(i, 'Nintendo Switch Pro Controller'))).toEqual(['B', 'A', 'ZR']);
    expect([4, 7, 9].map(i => padLabel(i, 'DualSense (054c-0ce6)'))).toEqual(['L1', 'R2', 'Options']);
  });
});
