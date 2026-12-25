import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setLang, t } from '../../src/i18n/index.ts';
import { clockIn, clockText, dayLength, NIGHT_START } from '../../src/sim/time.ts';
import { TICKS } from '../../src/data/game.ts';
import { testSim } from '../helpers.ts';
import { Booth, type El } from './page-kit.ts';

beforeEach(() => {
  vi.useFakeTimers();
  setLang('tr');
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('a page that opens by itself', () => {
  const root = (b: Booth): El => b.page.html.querySelector('[data-screen="skills"]')!;
  const asleep = (b: Booth): boolean => root(b).classList.contains('wait');
  function offered(): Booth {
    const sim = testSim();
    sim.s.player.offer = ['quickHands', 'coldEye', 'calmVoice'];
    const b = new Booth(sim);
    b.ui.frame(0.2);
    expect(b.ui.current).toBe('skills');
    return b;
  }

  it('takes nothing from a hand that is still busy with the fight', () => {
    const b = offered();
    expect(asleep(b)).toBe(true);
    b.page.key('Enter');
    vi.advanceTimersByTime(500);
    b.page.key('Enter');
    vi.advanceTimersByTime(400);
    // The second press came late and put it off once more.
    expect(asleep(b)).toBe(true);
    expect(b.sent).toEqual([]);
    vi.advanceTimersByTime(60);
    expect(asleep(b)).toBe(false);
    b.page.press('card-1');
    vi.advanceTimersByTime(1000);
    expect(b.sent).toHaveLength(1);
  });

  it('does not wait for ever for somebody who goes on hitting', () => {
    const b = offered();
    for (let ms = 0; ms < 1800; ms += 100) {
      b.page.key('Space');
      vi.advanceTimersByTime(100);
    }
    expect(asleep(b)).toBe(false);
  });
});

describe('the key of a page', () => {
  const open = (id: 'bag' | 'map', keys = {}): Booth => {
    const b = new Booth(testSim(), keys);
    b.ui.open(id);
    return b;
  };

  it('closes the bag again, although Tab walks through every other page', () => {
    const bag = open('bag');
    bag.page.key('Tab');
    expect(bag.ui.current).toBeNull();
    const map = open('map');
    const before = map.page.at;
    map.page.key('Tab');
    expect(map.ui.current).toBe('map');
    expect(map.page.at).not.toBe(before);
  });

  it('walks through the bag as well when the player opens it with another key', () => {
    const b = open('bag');
    b.settings.keys = { ...b.settings.keys, bag: ['KeyI'] };
    b.page.key('Tab');
    expect(b.ui.current).toBe('bag');
    b.page.key('KeyI');
    expect(b.ui.current).toBeNull();
  });
});

describe('the time in the words about the fuel', () => {
  it('is the clock of the town, and nothing once the day is over', () => {
    const { s } = testSim();
    s.t = NIGHT_START;
    expect(clockText(s)).toBe('20:00');
    expect(clockIn(s, 0)).toBe('20:00');
    const rest = (dayLength(s) - s.t) / TICKS;
    expect(clockIn(s, rest / 2)).toBe('01:00');
    expect(clockIn(s, rest)).toBe('');
  });

  it('stands on the fuse board beside what is left in the tank', () => {
    const sim = testSim();
    const { s } = sim;
    s.t = NIGHT_START;
    const { x, y } = s.base;
    s.structures.push({
      id: 0,
      kind: 'generator',
      x: x / 16,
      y: y / 16,
      on: true,
      fuel: 0.3,
      hp: 100,
      level: 1,
    } as never);
    const b = new Booth(sim);
    b.ui.open('switches');
    b.ui.frame(0.2);
    const words = b.page.html.textContent;
    expect(words).not.toContain(t('ui.power.noEngine'));
    expect(words).toMatch(/\d\d[.:]\d\d/);
  });
});

describe('the page about the controls', () => {
  const words = (b: Booth): string => b.page.html.querySelector('[data-screen="settings"]')!.textContent;
  const open = (device: Booth['device']): Booth => {
    const b = new Booth(testSim());
    b.device = device;
    b.ui.open('settings');
    b.page.press('tab-keys');
    return b;
  };

  it('explains the buttons to somebody who plays on the glass', () => {
    const b = open('touch');
    for (const key of ['set.glass.walk', 'set.glass.light', 'set.glass.master', 'set.glass.turn'])
      expect(words(b)).toContain(t(key));
    expect(words(b)).not.toContain(t('set.keys.d'));
  });

  it('keeps the table of the keys one button further', () => {
    const b = open('touch');
    b.page.press('glass-keys');
    expect(words(b)).toContain(t('set.keys.d'));
    expect(words(b)).not.toContain(t('set.glass.walk'));
  });

  it('shows the keys at once to everybody else', () => {
    for (const device of ['keyboard', 'pad'] as const) expect(words(open(device))).toContain(t('set.keys.d'));
  });
});
