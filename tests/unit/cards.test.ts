import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RECIPES } from '../../src/data/recipes.ts';
import { t } from '../../src/i18n/index.ts';
import { DEAF_MS } from '../../src/ui/parts/sure.ts';
import { place, testSim } from '../helpers.ts';
import { Booth } from './page-kit.ts';

describe('what the cards say', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('tells for every recipe what the thing is for', () => {
    const b = new Booth(testSim());
    b.ui.open('bag');
    for (const r of RECIPES) {
      expect(b.page.body.textContent).not.toContain(t(`item.${r.makes}.d`));
      b.page.press('craft-' + r.id);
      expect(b.page.body.textContent, r.id).toContain(t(`item.${r.makes}.d`));
      b.page.press('craft-' + r.id);
    }
  });

  it('writes on the button for taking down what comes back, and asks once more', () => {
    const sim = testSim();
    const { player: p } = sim.s;
    const { id } = place(sim, 'barricade', Math.floor(p.x / 16) + 1, Math.floor(p.y / 16));
    const b = new Booth(sim);
    b.ui.open('build');
    const down = b.page.find('down')!;
    expect(down.textContent).toMatch(/^Sök \+\d/);
    expect(down.getAttribute('aria-label')).toMatch(/Geri alırsın: \d+ Odun/);
    b.page.press('down');
    b.page.press('sure-yes');
    expect(b.sent, 'the second tap of the same finger').toEqual([]);
    vi.advanceTimersByTime(DEAF_MS);
    b.page.press('sure-no');
    expect(b.page.at).toBe('down');
    b.page.press('down');
    vi.advanceTimersByTime(DEAF_MS);
    b.page.press('sure-yes');
    expect(b.sent).toEqual([{ type: 'dismantle', id }]);
    expect(b.ui.current).toBeNull();
  });

  it('takes down at once what was put up a moment ago', () => {
    const sim = testSim();
    const { player: p } = sim.s;
    const { id } = place(sim, 'barricade', Math.floor(p.x / 16) + 1, Math.floor(p.y / 16));
    Object.assign(sim.s.story.flags, { built: id, builtAt: sim.s.tick });
    const b = new Booth(sim);
    b.ui.open('build');
    b.page.press('down');
    expect(b.sent).toEqual([{ type: 'dismantle', id }]);
  });
});
