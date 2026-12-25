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
