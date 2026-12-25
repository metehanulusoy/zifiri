import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BAG } from '../../src/data/items.ts';
import { nearest } from '../../src/ui/focus.ts';
import { DEAF_MS } from '../../src/ui/parts/sure.ts';
import { testSim } from '../helpers.ts';
import { Booth, settle } from './page-kit.ts';

describe('the nearest neighbour', () => {
  const box = (x: number, y: number, w = 40, h = 40) => ({ x, y, w, h });

  it('is the one beside it, not the one whose middle is closest', () => {
    expect(nearest([], box(0, 0))).toBe(-1);
    expect(nearest([box(0, 200), box(50, 0), box(0, 60)], box(0, 0))).toBe(1);
    // A broad button right above wins over a small one further down.
    expect(nearest([box(0, 0, 400, 40), box(0, 110)], box(0, 44))).toBe(0);
  });
});

describe('the focus', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  /** An open screen over a quiet game, and frames as long as it takes to be brought up to date. */
  const open = (id: 'bag' | 'switches' | 'map' | 'newgame'): Booth => {
    const sim = testSim();
    const b = new Booth(sim);
    b.ui.open(id);
    b.ui.frame(0.2);
    return b;
  };

  it('goes back to the slot when the thing on the card is gone', () => {
    const b = open('bag');
    const { slots } = b.sim!.s.player;
    slots[BAG.hot + 2] = { id: 'wood', n: 3 };
    b.ui.frame(0.2);
    b.page.press('bag-8');
    b.page.press('act ui.do.drop {}');
    expect(b.sent).toEqual([{ type: 'drop', i: 8 }]);
    b.ui.frame(0.2);
    expect(b.page.at, 'it is still there').toBe('act ui.do.drop {}');
    slots[8] = null;
    b.ui.frame(0.2);
    expect(b.page.at).toBe('bag-8');
  });

  it('goes to the card of the thing that a key or a pad has chosen, and back to its slot', () => {
    const b = open('bag');
    b.sim!.s.player.slots[8] = { id: 'wood', n: 3 };
    b.ui.frame(0.2);
    const press = (ok: boolean, back = false): void => {
      for (const on of [false, true]) {
        b.ui.frame(0.2);
        b.ui.padFocus(0, 0, on && ok, on && back);
      }
    };
    vi.advanceTimersByTime(1000);
    b.page.find('bag-8')!.focus();
    press(true);
    const first = b.page.at;
    expect(first).toMatch(/^act /);
    // Taking the thing back puts the focus where it came from. The page stays.
    press(false, true);
    b.ui.frame(0.2);
    expect([b.page.at, b.ui.current]).toEqual(['bag-8', 'bag']);
    // A finger or a mouse goes on where it is.
    b.ui.closeAll();
    b.page.html.querySelector('.by-keys')?.classList.remove('by-keys');
    b.ui.open('bag');
    b.page.press('bag-8');
    expect(b.page.at).toBe('bag-8');
  });

  it('leafs through the tabs of a page with the buttons that turn the camera', () => {
    const b = new Booth();
    b.ui.open('settings');
    const tab = (): string | undefined =>
      b.page.html.querySelectorAll('[role="tab"]').find(e => e.getAttribute('aria-selected') === 'true')?.dataset
        .key;
    const first = tab();
    const seen = [first];
    for (let i = 0; i < 4; i++) {
      vi.advanceTimersByTime(400);
      b.ui.onAction('turnRight');
      seen.push(tab());
    }
    expect(new Set(seen).size).toBe(4);
    expect(tab()).toBe(first);
    vi.advanceTimersByTime(400);
    b.ui.onAction('turnLeft');
    expect(tab()).toBe(seen[3]);
    expect(b.ui.current).toBe('settings');
  });

  it('starts from the thing that is to be carried somewhere else', () => {
    const b = open('bag');
    b.sim!.s.player.slots[8] = { id: 'wood', n: 3 };
    b.ui.frame(0.2);
    b.page.press('bag-8');
    b.page.press('act ui.do.move {}');
    expect(b.page.at).toBe('bag-8');
    b.page.press('bag-10');
    b.ui.frame(0.2);
    expect(b.sent).toEqual([{ type: 'move', from: 'bag', i: 8, to: 'bag', j: 10 }]);
    expect(b.page.at).toBe('bag-10');
  });

  it('stays with the lamp that was raised to the top', () => {
    const b = open('switches');
    const { base } = b.sim!.s;
    const [first, second] = base.order;
    b.page.press('up-' + second);
    base.order.splice(0, 2, second, first);
    b.ui.frame(0.2);
    expect(b.page.find('up-' + second), 'no higher than that').toBeNull();
    expect(b.page.at).toBe('down-' + second);
  });

  it('moves on to the other button when the map comes no closer', () => {
    const b = open('map');
    b.page.press('in');
    b.ui.frame(0.01);
    expect(b.page.at).toBe('out');
  });

  it('stays on a button that was only drawn again', () => {
    const b = open('newgame');
    b.page.press('place-1');
    b.ui.frame(0.01);
    expect(b.page.at).toBe('place-1');
  });

  it('is on the empty page after a game was deleted', async () => {
    const b = new Booth();
    b.shelf.put(0, 7);
    b.shelf.put(1, 4);
    b.ui.open('slots');
    await settle();
    b.page.press('delete-0');
    vi.advanceTimersByTime(DEAF_MS);
    b.page.press('sure-yes');
    b.ui.frame(0.01);
    await settle();
    b.ui.frame(0.01);
    expect(b.page.at).toBe('new-0');
  });

  it('is left alone when somebody has put it elsewhere', () => {
    const b = open('bag');
    b.sim!.s.player.slots[8] = { id: 'wood', n: 3 };
    b.ui.frame(0.2);
    b.page.press('bag-8');
    b.page.press('act ui.do.drop {}');
    b.ui.frame(0.01);
    // A click on the empty table.
    b.page.html.querySelector('.scr')!.focus();
    b.ui.frame(0.01);
    b.sim!.s.player.slots[8] = null;
    b.ui.frame(0.2);
    expect(b.page.activeElement.classList.contains('scr')).toBe(true);
  });
});
