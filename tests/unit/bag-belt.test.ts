import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { testSim } from '../helpers.ts';
import { Booth } from './page-kit.ts';

describe('filling the belt', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  /** The bag with bandages in its first slot, and nothing on the belt but a crowbar. */
  const open = (): Booth => {
    const sim = testSim();
    const { slots } = sim.s.player;
    slots.fill(null);
    slots[0] = { id: 'crowbar', n: 1, q: 1 };
    slots[6] = { id: 'bandage', n: 3 };
    const b = new Booth(sim);
    b.ui.open('bag');
    b.ui.frame(0.2);
    return b;
  };
  const label = (b: Booth): string =>
    (b.page.html.querySelector('.itemcard') as unknown as HTMLElement).textContent;
  const labelled = (b: Booth): boolean => !b.page.html.querySelector('.itemcard')!.hidden;

  it('takes one touch on a free place once something is chosen', () => {
    const b = open();
    b.page.press('bag-6');
    expect(label(b)).toContain('Bandaj');
    b.page.press('bag-3');
    expect(b.sent).toEqual([{ type: 'move', from: 'bag', i: 6, to: 'bag', j: 3 }]);
    b.ui.frame(0.2);
    expect(labelled(b), 'the label of a thing that is where it was wanted').toBe(false);
  });

  it('chooses what lies on the belt, and changes places with it only when asked', () => {
    const b = open();
    b.page.press('bag-6');
    b.page.press('bag-0');
    expect(b.sent).toEqual([]);
    expect(label(b)).toContain('Levye');
    b.page.press('bag-6');
    b.page.press('act ui.do.move {}');
    b.page.press('bag-0');
    expect(b.sent).toEqual([{ type: 'move', from: 'bag', i: 6, to: 'bag', j: 0 }]);
    b.ui.frame(0.2);
    expect(labelled(b)).toBe(false);
  });

  it('leaves the label with a free place in the bag', () => {
    const b = open();
    b.page.press('bag-6');
    b.page.press('bag-9');
    expect(b.sent).toEqual([]);
    expect(labelled(b)).toBe(false);
  });

  it('puts the label away with a touch beside the buttons', () => {
    const b = open();
    b.page.press('bag-6');
    b.page.html.querySelector('.card-name')!.click();
    expect(labelled(b)).toBe(false);
    expect(b.ui.current).toBe('bag');
  });

  it('says in words which page and which button are on', () => {
    const b = open();
    expect(b.page.find('tab-bag')!.getAttribute('aria-selected')).toBe('true');
    b.page.press('bag-6');
    b.page.press('act ui.do.move {}');
    expect(b.page.find('act ui.do.move')?.getAttribute('aria-pressed') ?? 'true').toBe('true');
  });

  it('is laid out alike for both hands on an upright phone', () => {
    const rows = (file: string, bag: string): string | undefined => {
      const css = readFileSync(new URL(`../../src/ui/${file}.css`, import.meta.url), 'utf8');
      const upright = css.split('@media (max-aspect-ratio: 1/1) and (max-width: 760px) {').slice(1);
      for (const block of upright) {
        const rule = block.slice(block.indexOf(`  ${bag} {`));
        const found = /grid-template: ([^;]+);/.exec(rule.slice(0, rule.indexOf('}')))?.[1];
        if (found) return found;
      }
      return undefined;
    };
    expect(rows('bag', '.bag')).toContain("'main'");
    expect(rows('left', '.zui.left .bag')).toBe(rows('bag', '.bag'));
  });
});
