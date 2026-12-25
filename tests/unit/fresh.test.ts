import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Sim } from '../../src/sim/sim.ts';
import { updateWaits } from '../../src/ui/parts/device.ts';
import { testSim } from '../helpers.ts';
import { Booth, settle } from './page-kit.ts';

afterEach(() => vi.unstubAllGlobals());

const PLACES = [['pause'], ['notebook', 'goal']] as const;

function open(sim: Sim, [id, tab]: (typeof PLACES)[number]): { b: Booth; done: string[] } {
  const b = new Booth(sim);
  // What was called before the page went away.
  const done: string[] = [];
  vi.stubGlobal('location', { search: '', href: '', reload: () => void done.push(...b.calls, 'reload') });
  b.ui.open(id, tab);
  return { b, done };
}

describe('a newer version', () => {
  it('is not spoken of before there is one', () => {
    for (const at of PLACES) expect(open(testSim(), at).b.page.find('update')).toBeNull();
  });

  it('can be taken from the pause and from the notebook, and the game is saved first', async () => {
    updateWaits();
    for (const at of PLACES) {
      const { b, done } = open(testSim(), at);
      b.page.press('update');
      await settle();
      expect(
        done.filter(c => /saveNow|reload/.test(c)),
        at[0],
      ).toEqual(['saveNow', 'reload']);
    }
  });

  it('writes no save where the player could not either', async () => {
    updateWaits();
    const sim = testSim();
    sim.s.player.x -= 900;
    const { b, done } = open(sim, ['pause']);
    b.page.press('update');
    await settle();
    expect(done.filter(c => /saveNow|reload/.test(c))).toEqual(['reload']);
  });
});
