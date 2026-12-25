import { afterEach, describe, expect, it, vi } from 'vitest';
import { testSim } from '../helpers.ts';
import { Booth } from './page-kit.ts';

afterEach(() => vi.unstubAllGlobals());

function open(): Booth {
  const b = new Booth(testSim());
  b.ui.open('map');
  return b;
}

/** Only the button that still changes something can be pressed. */
const isNear = (b: Booth): boolean => b.page.find('out') !== null;

// What is typed, and where it lies: an American, a Turkish and a German keyboard and the block of numbers.
const LARGER = [
  ['=', 'Equal'],
  ['+', 'Digit4'],
  ['+', 'BracketRight'],
  ['+', 'NumpadAdd'],
] as const;
const SMALLER = [
  ['-', 'Minus'],
  ['-', 'Equal'],
  ['-', 'Slash'],
  ['-', 'NumpadSubtract'],
] as const;

describe('plus and minus on the map', () => {
  it('do what they say, wherever they lie on the keyboard', () => {
    const b = open();
    LARGER.forEach(([key, code], i) => {
      b.page.key(code, { key });
      expect(isNear(b), `${key} on ${code}`).toBe(true);
      const [minus, place] = SMALLER[i]!;
      b.page.key(place, { key: minus });
      expect(isNear(b), `${minus} on ${place}`).toBe(false);
    });
  });

  it('are not what another sign on their place does', () => {
    const b = open();
    b.page.press('in');
    b.page.key('Minus', { key: '*' });
    expect(isNear(b)).toBe(true);
  });

  it('are left to the browser together with the control key', () => {
    const b = open();
    const preventDefault = vi.fn();
    for (const held of ['ctrlKey', 'metaKey']) b.page.key('Equal', { key: '=', [held]: true, preventDefault });
    expect(isNear(b)).toBe(false);
    expect(preventDefault).not.toHaveBeenCalled();
  });
});
