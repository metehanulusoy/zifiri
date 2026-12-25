import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ActionId } from '../../src/app/settings.ts';
import { QUEST_IDS } from '../../src/data/quests.ts';
import { nameFor, RING } from '../../src/input/names.ts';
import type { ScreenId } from '../../src/ui/types.ts';
import { testSim } from '../helpers.ts';
import { Booth, type El } from './page-kit.ts';

const PAD = 'Xbox 360 Controller';

describe('the pages on a pad', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  /** The interface with names as they stand on a pad. */
  function booth(): Booth {
    const b = new Booth(testSim());
    b.ui.input.labelOf = a => nameFor(b.device, a, b.settings, false, PAD);
    b.device = 'pad';
    return b;
  }
  const bar = (b: Booth): El => b.page.querySelector('.ring')!;

  it('are reached by the very buttons that the hint names', () => {
    const buttons: Record<string, ActionId> = { Select: 'bag', LB: 'turnLeft', RB: 'turnRight' };
    for (const page of RING) {
      const b = booth();
      for (const label of b.ui.input.labelOf(page).split('\n')) {
        b.ui.onAction(buttons[label]);
        vi.advanceTimersByTime(1000);
      }
      expect(b.ui.current).toBe(page);
    }
  });

  it('stand by name between the two buttons that leaf through them', () => {
    const b = booth();
    b.ui.frame(0.02);
    expect(bar(b).hidden, 'no page is open').toBe(true);
    b.ui.open('bag');
    b.ui.frame(0.02);
    expect(bar(b).children.map(e => e.textContent)).toEqual([
      'LB',
      'Harita',
      'Defter',
      'Çanta',
      'İnşa',
      'Sigorta panosu',
      'RB',
    ]);
    expect(bar(b).hidden).toBe(false);
    b.ui.open('settings' as ScreenId);
    b.ui.frame(0.02);
    expect(bar(b).hidden, 'the settings are no part of the ring').toBe(true);
  });

  it('name the control of the goal in the notebook, where a hint can be read again', () => {
    for (const [device, id, words] of [
      ['keyboard', 'board', 'B Ahşap barikatı'],
      ['pad', 'board', 'Select RB Ahşap barikatı'],
      ['touch', 'board', 'İnşa Ahşap barikatı'],
      ['touch', 'hit', 'Sağ çubuk Halkanın dışına'],
      ['pad', 'grocery', 'Bakkal karşıda.'],
    ] as const) {
      const b = booth();
      b.device = device;
      b.sim!.s.story.quest = QUEST_IDS.indexOf(id);
      b.ui.open('notebook');
      const now = b.page.querySelector('.book-part')!;
      expect(now.children.map(e => e.textContent).find(line => line.startsWith(words))).toBeTruthy();
    }
  });

  it('number the cards of a new skill only for somebody with number keys', () => {
    for (const device of ['keyboard', 'pad', 'touch'] as const) {
      const b = booth();
      b.device = device;
      b.sim!.s.player.offer = ['quickHands', 'coldEye', 'shove'];
      b.ui.open('skills');
      const plates = (): number[] =>
        b.page.html
          .querySelectorAll('.card.on-paper')
          .slice(-3)
          .map(c => c.querySelectorAll('.keycap').filter(k => !(k as unknown as HTMLElement).hidden).length);
      expect(plates()).toEqual(device === 'keyboard' ? [1, 1, 1] : [0, 0, 0]);
      // He may lay the pad down, or take it up, while he is still choosing.
      b.device = device === 'keyboard' ? 'pad' : 'keyboard';
      b.ui.frame(0.2);
      expect(plates()).toEqual(device === 'keyboard' ? [0, 0, 0] : [1, 1, 1]);
    }
  });

  it('show no bar to somebody with a key for each of them', () => {
    const b = booth();
    b.device = 'keyboard';
    b.ui.frame(0.02);
    b.ui.open('bag');
    b.ui.frame(0.02);
    expect(bar(b).hidden).toBe(true);
  });
});
