import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { ScreenId } from '../../src/ui/types.ts';
import { spawnZombie } from '../../src/sim/spawn.ts';
import { ZState } from '../../src/sim/state.ts';
import { testSim } from '../helpers.ts';
import { Booth } from './page-kit.ts';

beforeEach(() => void vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

/** The page is open, and one of the dead has seen the reader from far away. */
function reading(page: ScreenId) {
  const sim = testSim({}, []);
  const { player: p, zombies: z } = sim.s;
  Object.assign(p, { offer: [], box: null });
  const { ui } = new Booth(sim);
  ui.open(page);
  const i = spawnZombie(sim, p.x + 200, p.y, 'walker', ZState.Chase);
  z.prey[i] = 0;
  ui.frame(0.02);
  const come = (state: number = ZState.Chase): void => {
    z.state[i] = state;
    z.x[i] = p.x + 90;
    ui.frame(0.02);
  };
  return { ui, come };
}

it.each(['map', 'notebook'] as const)('somebody who comes for the reader closes the %s', page => {
  const { ui, come } = reading(page);
  expect(ui.current).toBe(page);
  come();
  expect(ui.current).toBeNull();
  // Opened once more with him standing there it is meant, and stays.
  ui.open(page);
  ui.frame(0.02);
  ui.frame(0.02);
  expect(ui.current).toBe(page);
});

it('who only wanders by disturbs nobody, and the bag is a risk one takes', () => {
  const map = reading('map');
  map.come(ZState.Wander);
  expect(map.ui.current).toBe('map');
  const bag = reading('bag');
  bag.come();
  expect(bag.ui.current).toBe('bag');
});
