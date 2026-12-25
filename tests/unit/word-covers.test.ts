import { afterEach, describe, expect, it, vi } from 'vitest';
import { touch } from '../../src/render/hud/places.ts';
import type { Box } from '../../src/render/hud/edges.ts';
import { testSim } from '../helpers.ts';
import { Booth, type El } from './page-kit.ts';

afterEach(() => vi.unstubAllGlobals());

const LINE = { w: 300, h: 40 } as const;
const size = (e: El, name: string): number => parseFloat(String(e.style[name] ?? 0));

/** The page kit knows no layout: here a line of words is as large as `LINE` and stands at its end of the box. */
function open(beside: (b: Booth) => void = () => {}): { b: Booth; words: () => Box } {
  const b = new Booth(testSim());
  const all = b.page.querySelector('.messages')!;
  Object.assign(all, { offsetLeft: 8, offsetTop: 8, clientWidth: 1264, clientHeight: 704 });
  const box = all.querySelector('.toasts')!;
  Object.defineProperties(box, {
    offsetLeft: { get: () => size(box, 'left') },
    offsetTop: { get: () => size(box, 'top') },
  });
  const make = b.page.createElement.bind(b.page);
  b.page.createElement = tag =>
    Object.defineProperties(make(tag), {
      offsetWidth: { get: () => LINE.w },
      offsetHeight: { get: () => LINE.h },
      offsetLeft: { get: () => (size(box, 'width') - LINE.w) * { left: 0, mid: 0.5, right: 1 }[box.dataset.side]! },
      offsetTop: { get: () => (box.dataset.end === 'low' ? size(box, 'height') - LINE.h : 0) },
    });
  // The first look at a game forgets what was said before it.
  b.ui.frame(0.02);
  b.ui.open('notebook', 'stats');
  beside(b);
  b.ui.say('event.horde');
  b.ui.frame(0.02);
  const words = (): Box => {
    const { offsetLeft: l, offsetTop: t } = box.children[0] as unknown as HTMLElement;
    const [x, y] = [8 + size(box, 'left') + l, 8 + size(box, 'top') + t];
    return [x, y, x + LINE.w, y + LINE.h];
  };
  return { b, words };
}

/** Something on the page that lies exactly there. */
function lay(e: El, [left, top, right, bottom]: Box): El {
  return Object.assign(e, { getBoundingClientRect: () => ({ left, top, right, bottom }) });
}

const pass = (b: Booth, each: () => void = () => {}): void => {
  for (let i = 0; i < 20; i++) {
    each();
    b.ui.frame(0.02);
  }
};

describe('words over an open page', () => {
  it('move away when the page puts a button under them', () => {
    const { b, words } = open();
    const first = words();
    pass(b);
    expect(words(), 'nothing has changed').toEqual(first);
    b.page.querySelector('[data-screen]')!.append(lay(b.page.createElement('button'), first));
    pass(b);
    expect(touch(words(), first)).toBe(false);
  });

  it('stay where they are while a list glides along below them', () => {
    const { b, words } = open();
    const first = words();
    const button = b.page.createElement('button');
    b.page.querySelector('[data-screen]')!.append(button);
    let at = 0;
    pass(b, () => lay(button, [first[0], first[1] - ++at, first[2], first[3] - at]));
    expect(words()).toEqual(first);
    pass(b);
    expect(words(), 'it has come to rest').not.toEqual(first);
  });

  it('leave the strip with the names of the other pages alone', () => {
    const strip = open().words();
    const { words } = open(({ page }) => {
      const el = lay(page.createElement('div'), strip);
      el.className = 'ring';
      page.querySelector('.zui')!.append(el);
    });
    expect(touch(words(), strip)).toBe(false);
  });
});
