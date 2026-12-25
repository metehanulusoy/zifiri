import { afterEach, expect, it, vi } from 'vitest';
import { Booth } from './page-kit.ts';

afterEach(() => vi.unstubAllGlobals());

it('fades a list out where it goes on, until its end is reached', () => {
  const b = new Booth();
  b.ui.open('achievements');
  const list = b.page.html.querySelector('.scroll')!;
  /** The page kit knows no layout, so the heights are told. */
  const fades = (scrollHeight: number, scrollTop: number): boolean => {
    Object.assign(list, { scrollHeight, scrollTop, clientHeight: 100 });
    b.ui.frame(0.2);
    return list.classList.contains('more');
  };
  expect(fades(100, 0)).toBe(false);
  expect(fades(400, 0)).toBe(true);
  expect(fades(400, 300)).toBe(false);
  // One that begins at its lower end counts backwards.
  expect(fades(400, -120)).toBe(true);
  expect(fades(400, -300)).toBe(false);
});
