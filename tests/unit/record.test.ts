import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Mode } from '../../src/data/game.ts';
import { t } from '../../src/i18n/index.ts';
import { testSim } from '../helpers.ts';
import { Booth } from './page-kit.ts';

afterEach(() => vi.unstubAllGlobals());

/** A browser in which somebody has once lasted twelve nights. */
function open(mode: Mode | null): Booth {
  const b = new Booth(mode && testSim({ mode }));
  b.page.kept.set('zifiri.records', JSON.stringify({ nights: 12, kills: 340, done: [] }));
  return b;
}

describe('the best endless game', () => {
  const line = t('ui.record', { n: 12 });

  it('is known before the next one begins', () => {
    const { page, ui } = open(null);
    ui.open('newgame');
    expect(page.find('mode-endless')?.textContent).toContain(line);
    expect(page.find('mode-story')?.textContent).not.toContain(line);
  });

  it('stands in the notebook while an endless game runs', () => {
    for (const mode of ['endless', 'story'] as const) {
      const { page, ui } = open(mode);
      ui.open('notebook', 'stats');
      expect(page.html.textContent.includes(line), mode).toBe(mode === 'endless');
    }
  });
});
