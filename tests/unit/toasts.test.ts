import { afterEach, describe, expect, it, vi } from 'vitest';
import { t } from '../../src/i18n/index.ts';
import { Toasts } from '../../src/ui/toasts.ts';
import { Page } from './page-kit.ts';

afterEach(() => vi.unstubAllGlobals());

const shown = (toasts: Toasts): string[] => [...toasts.el.children].map(e => e.textContent);
/** Lets the lines that stand there now have their time. */
function pass(toasts: Toasts, seconds: number): void {
  for (let i = 0; i < seconds * 10; i++) toasts.frame(null, 0.1, 1);
}

describe('news that do not fit', () => {
  it('wait until the line before them has gone', () => {
    new Page();
    const toasts = new Toasts();
    toasts.say('event.trader.warn');
    toasts.say('event.horde.past');
    toasts.frame(null, 0, 3);
    expect(shown(toasts)).toEqual([t('event.trader.warn'), t('event.horde.past')]);
    expect(toasts.fewer()).toBe(true);
    expect(toasts.fewer()).toBe(false);
    toasts.frame(null, 0.1, 3);
    expect(shown(toasts)).toEqual([t('event.trader.warn')]);
    pass(toasts, 5);
    expect(shown(toasts)).toEqual([t('event.horde.past')]);
  });

  it('come in two parts when even one is too long, and lose no word', () => {
    new Page();
    const toasts = new Toasts();
    const text = t('event.safe.warn');
    toasts.say('event.safe.warn');
    toasts.frame(null, 0, 1);
    expect(toasts.halve()).toBe(true);
    const [first] = shown(toasts);
    expect(first.length).toBeLessThan(text.length * 0.7);
    pass(toasts, 6);
    const [second] = shown(toasts);
    expect(`${first} ${second}`).toBe(text);
  });

  it('are said to the end, however much comes in between', () => {
    new Page();
    const toasts = new Toasts();
    toasts.say('event.safe.warn');
    toasts.frame(null, 0, 1);
    toasts.halve();
    const [first] = shown(toasts);
    for (const end of ['warn', 'land', 'done']) toasts.say(`event.aid.${end}`);
    for (const end of ['warn', 'here', 'leave']) toasts.say(`event.trader.${end}`);
    while (shown(toasts)[0] === first) pass(toasts, 0.1);
    expect(`${first} ${shown(toasts)[0]}`).toBe(t('event.safe.warn'));
  });

  it('are not begun again when they are said again', () => {
    new Page();
    const toasts = new Toasts();
    toasts.say('event.safe.warn');
    toasts.frame(null, 0, 1);
    toasts.halve();
    toasts.say('event.safe.warn');
    const said = new Set<string>();
    for (let i = 0; i < 20; i++) {
      for (const line of shown(toasts)) said.add(line);
      pass(toasts, 1);
    }
    expect(said.size).toBe(2);
    expect([...said].join(' ')).toBe(t('event.safe.warn'));
  });

  it('stay whole when they are short', () => {
    new Page();
    const toasts = new Toasts();
    toasts.say('event.horde');
    toasts.frame(null, 0, 1);
    expect(toasts.halve()).toBe(false);
  });

  it('go when a page opens that shows the same', () => {
    new Page();
    const toasts = new Toasts();
    toasts.say('say.lampsWait');
    toasts.say('event.trader.warn');
    toasts.say('say.lampsWait');
    toasts.frame(null, 0, 1);
    expect(shown(toasts)).toEqual([t('say.lampsWait')]);
    toasts.unsay(['say.lampsWait']);
    toasts.frame(null, 0.1, 1);
    expect(shown(toasts)).toEqual([t('event.trader.warn')]);
    pass(toasts, 12);
    expect(shown(toasts)).toEqual([]);
  });
});
