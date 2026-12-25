import { expect, test } from '@playwright/test';
import { running, watch, type Watch } from './play.ts';

let w: Watch;

test.beforeEach(({ page, baseURL }) => {
  w = watch(page, baseURL!);
});
test.afterEach(() => {
  expect(w.errors, 'errors in the console').toEqual([]);
});

test('news and sounds in words leave the buttons of an open page free', async ({ page }) => {
  await page.goto('./?seed=1234&debug=1&day=5&hour=12');
  await running(page);
  // Who begins on the fifth day may choose a card, and that page would push itself in between.
  await page.evaluate(() => Object.assign(window.zifiri!.sim!.s.player, { xp: -1e6, picks: 0, offer: [] }));
  for (const textSize of [0, 2] as const)
    for (const id of ['bag', 'notebook', 'build', 'switches'] as const) {
      await page.evaluate(
        ([size, open]) => {
          const { ui, settings } = window.zifiri!;
          ui.closeAll();
          settings.textSize = size;
          dispatchEvent(new Event('resize'));
          ui.open(open);
        },
        [textSize, id] as const,
      );
      await page.waitForTimeout(400);
      const hidden = await page.evaluate(async () => {
        const { ui } = window.zifiri!;
        ui.say('event.trader.warn');
        ui.say('sub.horde');
        // The first picture brings the words, and with the second one they have their place.
        for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame);
        const box = (e: Element): DOMRect => e.getBoundingClientRect();
        const seen = (e: Element): boolean => e.getClientRects().length > 0;
        const words = [...document.querySelectorAll<HTMLElement>('.toast, .caption')].filter(seen);
        const buttons = [...document.querySelectorAll('[data-screen]:not([hidden]) button')].filter(seen);
        const covers = (a: DOMRect, b: DOMRect): boolean =>
          Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 &&
          Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2;
        const names = buttons.filter(b => !b.closest('[data-scroll]') && words.some(q => covers(box(q), box(b))));
        return { words: words.length, names: names.map(b => b.textContent) };
      });
      expect(hidden, `${id} with text size ${textSize}`).toEqual({ words: 2, names: [] });
    }
});
