import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { t } from '../../src/i18n/index.ts';
import { Booth } from './page-kit.ts';

const [A, B, START, DOWN] = [0, 1, 9, 13];

describe('the table of keys', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  const buttons = Array.from({ length: 17 }, () => ({ pressed: false, value: 0 }));

  /** The page of keys, with a pad on the table and a hand that presses its buttons. */
  const open = (): { b: Booth; press: (button: number) => void } => {
    const b = new Booth();
    buttons.forEach(x => (x.pressed = false));
    b.page.pads.push({ index: 0, id: 'Xbox', connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons });
    b.ui.open('settings');
    b.page.press('tab-keys');
    /** Four frames: up, down, down, up. What the input layer would pass on goes to the interface. */
    const press = (button: number): void => {
      if (button === START) b.ui.onAction('pause');
      for (const on of [false, true, true, false]) {
        buttons[button].pressed = on;
        vi.advanceTimersByTime(20);
        b.ui.frame(0.02);
        b.ui.padFocus(0, on && button === DOWN ? 1 : 0, on && button === A, on && button === B);
      }
      vi.advanceTimersByTime(300);
    };
    press(START + 1);
    return { b, press };
  };
  const waits = (b: Booth): boolean => b.page.find('cancel') !== null;

  it('lets somebody go who has only a pad and waits for a key of the keyboard', () => {
    const { b, press } = open();
    for (const way of [B, START, A]) {
      b.page.find('k-right-0')!.focus();
      press(A);
      expect(waits(b)).toBe(true);
      press(way);
      expect(waits(b), `button ${way}`).toBe(false);
      expect(b.page.at).toBe('k-right-0');
      expect(b.ui.current).toBe('settings');
    }
    press(A);
    press(DOWN);
    expect(b.page.at).not.toBe('k-right-0');
  });

  it('waits only for some seconds, whatever it waits for', () => {
    const { b, press } = open();
    for (const key of ['k-right-0', 'p-run-0']) {
      b.page.press(key);
      vi.advanceTimersByTime(7000);
      expect(waits(b)).toBe(true);
      vi.advanceTimersByTime(1500);
      expect(waits(b)).toBe(false);
    }
    // Afterwards the pad moves the focus again.
    press(DOWN);
    expect(b.page.at).not.toBe('p-run-0');
  });

  it('ends the waiting when something else is tapped', () => {
    const { b } = open();
    b.page.press('p-run-0');
    b.page.press('k-left-0');
    expect(b.page.find('k-left-0')!.classList.contains('here')).toBe(true);
    expect(b.page.find('p-run-0')!.classList.contains('here')).toBe(false);
    b.page.press('k-left-0');
    expect(waits(b)).toBe(false);
    b.page.press('p-run-0');
    b.page.key('Escape');
    expect(waits(b)).toBe(false);
  });

  it('says so when the browser knows none of the pads', () => {
    const { b } = open();
    const line = (): boolean =>
      b.page.html.querySelector('.keys-table')!.textContent.includes(t('set.keys.strange'));
    expect(line()).toBe(false);
    b.page.pads[0] = { ...b.page.pads[0], mapping: '' };
    b.ui.frame(0.2);
    expect(line()).toBe(true);
    // A receiver that calls itself a pad says nothing against the real one beside it.
    b.page.pads.push({ ...b.page.pads[0], index: 1, mapping: 'standard' });
    b.ui.frame(0.2);
    expect(line()).toBe(false);
  });

  it('gives an action another button of the pad', () => {
    const { b, press } = open();
    b.page.find('p-run-0')!.focus();
    press(A);
    press(11);
    expect(b.settings.pad.run).toEqual([11]);
    expect(waits(b)).toBe(false);
  });

  it('never takes the last button for the pause or the bag from the pad', () => {
    const { b, press } = open();
    b.page.find('p-run-0')!.focus();
    press(A);
    press(START);
    expect(b.settings.pad.run, 'the run keeps its own').toEqual([10]);
    expect(b.settings.pad.pause).toEqual([START]);
    expect(b.page.html.querySelector('.keys-bar')!.textContent).toContain('Duraklat');
    for (const a of ['pause', 'bag'] as const) {
      b.page.press(`p-${a}-0`);
      b.page.press('clear');
      expect(b.settings.pad[a]).toHaveLength(1);
      expect(b.page.at).toBe(`p-${a}-0`);
    }
    // Another button is fine, and then the old one is free.
    b.page.find('p-pause-0')!.focus();
    press(A);
    press(11);
    b.page.find('p-run-0')!.focus();
    press(A);
    press(START);
    expect([b.settings.pad.pause, b.settings.pad.run]).toEqual([[11], [START]]);
  });
});
