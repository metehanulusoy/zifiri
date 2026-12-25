import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RECIPES } from '../../src/data/recipes.ts';
import { t } from '../../src/i18n/index.ts';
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

  it('writes on the button for taking down what comes back', () => {
    const sim = testSim();
    const { player: p } = sim.s;
    place(sim, 'barricade', Math.floor(p.x / 16) + 1, Math.floor(p.y / 16));
    const b = new Booth(sim);
    b.ui.open('build');
    const down = b.page.find('down')!;
    expect(down.textContent).toMatch(/^Sök \+\d/);
    expect(down.getAttribute('aria-label')).toMatch(/Geri alırsın: \d+ Odun/);
    b.page.press('down');
    expect(b.sent.at(-1)).toMatchObject({ type: 'dismantle' });
  });
});
