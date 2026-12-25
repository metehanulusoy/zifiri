import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BAG } from '../../src/data/items.ts';
import type { Sim } from '../../src/sim/sim.ts';
import type { Slots } from '../../src/sim/state.ts';
import { testSim } from '../helpers.ts';
import { Booth } from './page-kit.ts';

describe('the page of the bag beside an open box', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  const items = (): Slots => [{ id: 'wood', n: 2 }, null, null, null, null, null];

  /** Opens the box and waits until its page is there. */
  const open = (fill: (sim: Sim) => void): Booth => {
    const sim = testSim();
    fill(sim);
    const b = new Booth(sim);
    b.ui.frame(0.2);
    b.ui.frame(0.2);
    expect(b.ui.current).toBe('bag');
    return b;
  };
  const cupboard = (sim: Sim): void => {
    sim.s.boxes.set(3, { items: items() } as never);
    sim.s.player.box = { kind: 'prop', id: 3 };
  };

  it('closes with the cupboard that has been emptied', () => {
    const b = open(cupboard);
    b.page.press('take-all');
    expect(b.sent).toEqual([{ type: 'takeAll' }]);
    b.ui.frame(0.2);
    expect(b.ui.current, 'something found no room').toBe('bag');
    b.sim!.s.player.box = null;
    b.ui.frame(0.2);
    expect(b.ui.current).toBeNull();
  });

  it('stays while something is on its way to another slot', () => {
    const b = open(cupboard);
    b.sim!.s.player.slots[BAG.hot + 2] = { id: 'wood', n: 3 };
    b.ui.frame(0.2);
    b.page.press('bag-8');
    b.page.press('act ui.do.move {}');
    b.sim!.s.player.box = null;
    b.ui.frame(0.2);
    expect(b.ui.current).toBe('bag');
  });

  it('stays when the chest is closed, and when there never was a box', () => {
    const b = open(sim => {
      sim.s.structures.push({ id: 0, kind: 'chest', x: 5, y: 5, store: items() } as never);
      sim.s.player.box = { kind: 'chest', id: 0 };
    });
    b.sim!.s.player.box = null;
    b.ui.frame(0.2);
    expect(b.ui.current).toBe('bag');
  });
});
