import { describe, expect, it } from 'vitest';
import { BAG } from '../../src/data/items.ts';
import { Camera } from '../../src/render/camera.ts';
import { Hud } from '../../src/render/hud/hud.ts';
import { INK } from '../../src/render/hud/ink.ts';
import { sizesFor, type Pose } from '../../src/render/size.ts';
import { testSim } from '../helpers.ts';

/** Width and height in CSS pixels, device pixels per CSS pixel, and how the page lies. */
type Window = [number, number, number, Pose];

/** What the thumbs take below the picture. */
const STRIP = 220;

function steps([w, h, dpr, pose]: Window): number[] {
  const tall = pose === 'standing' ? h - STRIP : h;
  return ([0, 1, 2] as const).map(
    size => sizesFor(Math.round(w * dpr), Math.round(tall * dpr), dpr, pose, size).display,
  );
}

describe('the three text sizes', () => {
  it('all show on the display, on every usual screen', () => {
    const windows: Window[] = [
      [390, 664, 3, 'standing'],
      [360, 640, 3, 'standing'],
      [375, 667, 2, 'standing'],
      [430, 860, 3, 'standing'],
      [412, 915, 2.625, 'standing'],
      [768, 1024, 2, 'standing'],
      [844, 390, 3, 'thumbs'],
      [667, 375, 2, 'thumbs'],
      [915, 412, 2.625, 'thumbs'],
      [1024, 768, 2, 'thumbs'],
      [1024, 768, 1, 'lying'],
      [1280, 720, 1, 'lying'],
      [1366, 650, 1, 'lying'],
      [1440, 900, 2, 'lying'],
      [1536, 730, 1.25, 'lying'],
      [1920, 1080, 1, 'lying'],
      [2560, 1440, 1, 'lying'],
      [3440, 1440, 1, 'lying'],
    ];
    for (const at of windows) {
      const [small, medium, large] = steps(at);
      expect(medium, at.join(' ')).toBeGreaterThan(small);
      expect(large, at.join(' ')).toBeGreaterThan(medium);
    }
  });

  it('at least grow once where the page is too small for a third', () => {
    for (const at of [
      [320, 568, 2, 'standing'],
      [568, 320, 2, 'thumbs'],
      [640, 480, 1, 'lying'],
    ] as Window[]) {
      const [small, medium, large] = steps(at);
      expect(medium, at.join(' ')).toBeGreaterThan(small);
      expect(large, at.join(' ')).toBe(medium);
    }
  });
});

describe('the display', () => {
  /** The picture of a player with a full belt, a gun or a crowbar in his hand and a torch that burns. */
  function drawn(hud: Hud, w: number, h: number, held: 'pistol' | 'crowbar'): Uint32Array {
    const sim = testSim();
    const { player: p } = sim.s;
    p.slots[0] = { id: held, n: 1, q: 1, ...(held === 'pistol' ? { mag: 0 } : {}) };
    for (let i = 1; i < BAG.hot; i++) p.slots[i] = { id: 'bandage', n: 5 };
    p.slots[BAG.hot] = { id: 'ammo9', n: 60 };
    p.hot = 0;
    Object.assign(p.light, { owned: true, on: true });
    const none = { top: 0, right: 0, bottom: 0, left: 0 };
    hud.resize(w, h);
    const more = { css: 1, corner: { w: 0, h: 0 }, inset: none, time: 0, placing: false, bright: 0 };
    hud.draw({ sim, cam: new Camera(), touch: false, key: a => a, ...more });
    return hud.s.px.slice();
  }

  it('keeps bars, quick slots and rounds apart, however large its letters are', () => {
    for (const [w, h] of [
      [204, 153],
      [256, 144],
      [273, 130],
      [300, 200],
      [319, 180],
      [320, 180],
      [426, 240],
    ]) {
      const hud = new Hud();
      const gun = drawn(hud, w, h, 'pistol');
      const club = drawn(hud, w, h, 'crowbar');
      const row = Array.from({ length: h }, (_, y) => y).findIndex(y => hud.slotAt(w >> 1, y) >= 0) + 8;
      const slots = Array.from({ length: w }, (_, x) => x).filter(x => hud.slotAt(x, row) >= 0);
      const name = `${w}x${h}`;
      expect(slots.at(-1), name).toBeLessThan(w - 1);
      let bar = 0;
      for (let i = 0; i < gun.length; i++) if (gun[i] === INK.hp) bar = Math.max(bar, i % w);
      expect(bar, name).toBeGreaterThan(50);
      expect(bar, name).toBeLessThan(slots[0]);
      // Whatever the gun adds to the picture leaves the other five slots as they are.
      let more = 0;
      for (let i = 0; i < gun.length; i++) {
        if (gun[i] === club[i]) continue;
        const slot = hud.slotAt(i % w, Math.floor(i / w));
        expect(slot, name).toBeLessThan(1);
        if (slot < 0) more++;
      }
      expect(more, name).toBeGreaterThan(200);
    }
  });
});
