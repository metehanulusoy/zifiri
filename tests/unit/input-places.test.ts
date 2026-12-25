import { describe, expect, it } from 'vitest';
import { ACTIONS } from '../../src/app/settings.ts';
import { setLang } from '../../src/i18n/index.ts';
import {
  CONTEXT,
  CORNER,
  FIGHT,
  FINGER,
  fitWords,
  isClear,
  touchLayout,
  touches,
  type Rect,
  type Shape,
} from '../../src/input/layout.ts';
import { buttonName, touchName } from '../../src/input/names.ts';
import { newScene, type Mode } from '../../src/input/scene.ts';
import { breakLines } from '../../src/input/words.ts';
import { sizesFor } from '../../src/render/size.ts';
import { PHONE } from './input-kit.ts';

const none = { top: 0, right: 0, bottom: 0, left: 0 };
const box = (x: number, y: number, x1: number, y1: number): Rect => ({ x, y, w: x1 - x, h: y1 - y });

describe('places of the touch controls', () => {
  const notch = { top: 47, right: 0, bottom: 34, left: 0 };
  const lying = { top: 0, right: 47, bottom: 21, left: 47 };
  // prettier-ignore
  const screens: [number, number, number, Shape['inset']][] = [
    [ 360,  640, 3,     none],
    [ 640,  360, 3,     none],
    [ 390,  664, 3,     none],
    [ 390,  844, 3,     notch],
    [ 844,  390, 3,     lying],
    [ 750,  342, 3,     lying],
    [ 320,  568, 2,     none],
    [ 568,  320, 2,     none],
    [ 667,  375, 2,     none],
    [ 740,  360, 3,     none],
    [ 412,  915, 2.625, none],
    [ 915,  412, 2.625, none],
    [ 430,  932, 3,     notch],
    [ 932,  430, 3,     lying],
    [ 768, 1024, 2,     none],
    [1024,  768, 2,     none],
  ];
  /** CSS pixels per dot of the display on such a page. The strip for the thumbs does not depend on it. */
  const dotOf = (shape: Shape, size: number, textSize: 0 | 1 | 2): number => {
    const { w, h, dpr } = shape;
    const tall = h - touchLayout(shape, size, false).band;
    return sizesFor(w * dpr, tall * dpr, dpr, h > w ? 'standing' : 'thumbs', textSize).display / dpr;
  };

  it('never cover each other, the slots or the gauges, and stay in reach', () => {
    for (const [w, h, dpr, inset] of screens)
      for (const textSize of [0, 1, 2] as const)
        for (const size of [1, 1.25, 1.5])
          for (const left of [false, true]) {
            const dot = dotOf({ w, h, dpr, dot: 1.5, inset }, size, textSize);
            const l = touchLayout({ w, h, dpr, dot, inset }, size, left);
            const name = `${w}x${h} text ${textSize} buttons ${size} ${left}`;
            // Large letters and buttons may cover the signs that come and go, everybody else sees all of them.
            expect(isClear(l, textSize === 0 && size === 1), name).toBe(true);
            for (const r of Object.values(l.spots)) expect(Math.min(r.w, r.h), name).toBeGreaterThanOrEqual(FINGER);
            // Dots of the drawings are whole device pixels.
            expect((l.unit * dpr) % 1).toBeCloseTo(0, 6);
          }
  });

  it('leave the player and the rounds alone, measured in a picture of the game', () => {
    const seen = {
      player: box(406, 157, 438, 205),
      lamp: box(515, 260, 566, 277),
      reload: box(510, 286, 566, 300),
      rounds: box(474, 303, 566, 330),
      wheel: box(466, 240, 566, 310),
      slots: box(277, 336, 567, 385),
      needs: box(18, 107, 70, 136),
    };
    for (const left of [false, true]) {
      const l = touchLayout({ ...PHONE, w: PHONE.h, h: PHONE.w }, 1, left);
      for (const width of [CONTEXT.wide, null]) {
        fitWords(l, width);
        for (const id of [...FIGHT, ...CORNER])
          for (const [name, r] of Object.entries(seen))
            expect(touches(l.spots[id], r), `${id} on ${name}, left ${left}`).toBe(false);
      }
    }
  });

  it('grow when the player wants them to', () => {
    const [small, large] = [1, 1.5].map(size => touchLayout(PHONE, size, false));
    expect(large.spots.roll.w).toBeGreaterThan(small.spots.roll.w * 1.3);
    expect(large.radius).toBeGreaterThan(small.radius);
  });

  it('tell the page how far the small buttons reach', () => {
    for (const left of [false, true]) {
      const up = touchLayout(PHONE, 1, left);
      expect(up.corner).toEqual({ w: 8 + 4 * 44 + 3 * 4, h: 8 + 2 * 44 + 4 });
      // Lying down the camera button stands beside the thumb that walks and counts no more.
      const down = touchLayout({ ...PHONE, w: PHONE.h, h: PHONE.w }, 1, left);
      expect(down.corner).toEqual({ w: 8 + 3 * 44 + 2 * 4, h: 8 + 2 * 44 + 4 });
      expect(down.spots.camera.x < PHONE.h / 2).toBe(!left);
    }
  });
});

describe('words of the touch controls', () => {
  it('make their button as wide as they are, without moving it away', () => {
    const up = touchLayout(PHONE, 1, false);
    const { words } = up;
    fitWords(up, 130);
    expect(up.spots.context).toEqual({ ...words, x: words.x + words.w - 130, w: 130 });
    fitWords(up, 5000);
    expect(up.spots.context).toEqual(words);
    // Lying down they begin right beside the quick slots.
    const down = touchLayout({ ...PHONE, w: PHONE.h, h: PHONE.w }, 1, false);
    fitWords(down, 120);
    expect(down.spots.context).toEqual({ ...down.words, w: 120 });
    fitWords(down, null);
    expect(down.spots.context).toEqual(down.spots.crouch);
  });

  it('break into as few lines as possible, all of them about as wide', () => {
    expect(breakLines('Kapıyı aç', 90, 3)).toEqual(['Kapıyı aç']);
    expect(breakLines('Işığı baktığın yöne çevir', 90, 3)).toEqual(['Işığı baktığın', 'yöne çevir']);
    expect(breakLines('Işığı baktığın yöne çevir', 55, 3)).toEqual(['Işığı', 'baktığın', 'yöne çevir']);
    expect(breakLines('Işığı baktığın yöne çevir', 55, 2)).toBeNull();
    expect(breakLines('Laboratuvar', 30, 3)).toBeNull();
  });

  it('exist for every button and every action, in both languages', () => {
    const modes: Mode[] = ['foot', 'drive', 'place', 'sleep'];
    const raw = /^[a-z]+\.[A-Za-z.]+$/;
    for (const lang of ['tr', 'en'] as const) {
      setLang(lang);
      for (const a of ACTIONS)
        for (const placing of [false, true]) {
          const name = touchName(a, placing, false);
          // Quick slots are simply tapped, there is nothing to name.
          if (/^(slot\d|next|prev)$/.test(a)) expect(name).toBe('');
          else expect(name !== '' && !raw.test(name), `${lang} ${a}: ${name}`).toBe(true);
        }
      for (const mode of modes)
        for (const id of [...FIGHT, ...CORNER]) {
          const name = buttonName(
            id,
            id === 'camera' ? null : id === 'context' ? 'interact' : id === 'weapon' ? 'reload' : id,
            {
              ...newScene(),
              mode,
            },
          );
          expect(name !== '' && !raw.test(name), `${lang} ${mode} ${id}: ${name}`).toBe(true);
        }
    }
    setLang('tr');
  });
});
