import { expect, test } from '@playwright/test';
import { running, watch, type Watch } from './play.ts';

let w: Watch;

test.beforeEach(({ page, baseURL }) => {
  w = watch(page, baseURL!);
});
test.afterEach(() => {
  expect(w.errors, 'errors in the console').toEqual([]);
});

test('news and sounds in words leave the titles and the buttons of an open page free', async ({ page }) => {
  await page.goto('./?seed=1234&debug=1&day=5&hour=12');
  await running(page);
  // Who begins on the fifth day may choose a card, and that page would push itself in between.
  await page.evaluate(() => {
    const { ui, sim } = window.zifiri!;
    Object.assign(sim!.s.player, { xp: -1e6, picks: 0, offer: [] });
    // One sound in words that never ends, whatever the game would have to say.
    const line = { key: 'sub.horde', angle: 0, near: false, far: true, behind: false };
    const hear = ui.hear.bind(ui);
    ui.hear = () => hear([line]);
  });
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
        // The first picture brings the words, and with the second one they have their place.
        for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame);
        const box = (e: Element): DOMRect => e.getBoundingClientRect();
        const seen = (e: Element): boolean => e.getClientRects().length > 0;
        const words = [...document.querySelectorAll<HTMLElement>('.toast, .caption')].filter(seen);
        const needed = [...document.querySelectorAll('[data-screen]:not([hidden]) :is(h1, h2, button)')].filter(
          seen,
        );
        const covers = (a: DOMRect, b: DOMRect): boolean =>
          Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 &&
          Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2;
        const names = needed.filter(b => !b.closest('[data-scroll]') && words.some(q => covers(box(q), box(b))));
        return { words: words.length, names: names.map(b => b.textContent) };
      });
      expect(hidden, `${id} with text size ${textSize}`).toEqual({ words: 2, names: [] });
    }
});

for (const [width, height] of [
  [667, 375],
  [568, 320],
])
  test(`news come one at a time and below the goal, ${width}x${height}`, async ({ page, hasTouch }) => {
    test.skip(!hasTouch, 'with a mouse they have a corner of their own');
    await page.setViewportSize({ width, height });
    await page.goto('./?seed=1234&debug=1&hour=8');
    await running(page);
    const seen = await page.evaluate(async () => {
      const { ui, screen } = window.zifiri!;
      ui.say('event.trader.warn');
      ui.say('say.calmSleep');
      // They slide in from the side.
      await new Promise(done => setTimeout(done, 400));
      const words = [...document.querySelectorAll('.toast')].map(e => e.getBoundingClientRect());
      const { goal, signs } = screen.rooms!;
      const hidden = [goal!, ...signs].filter(([l, t, r, b]) =>
        words.some(q => q.right > l + 2 && q.left < r - 2 && q.bottom > t + 2 && q.top < b - 2),
      );
      return { words: words.length, hidden };
    });
    expect(seen).toEqual({ words: 1, hidden: [] });
  });

test('a sound too long for its strip pushes the news up on an upright phone', async ({ page, hasTouch }) => {
  test.skip(!hasTouch, 'with a mouse they have a corner of their own');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('./?seed=1234&debug=1&day=2&hour=21');
  await running(page);
  const seen = await page.evaluate(async () => {
    const { ui, sim, settings } = window.zifiri!;
    settings.textSize = 2;
    dispatchEvent(new Event('resize'));
    Object.assign(sim!.s.player, { xp: -1e6, picks: 0, offer: [] });
    // Longer than any sound of today.
    const line = { key: 'ui.slots.forgets', angle: 0, near: true, far: false, behind: true };
    const hear = ui.hear.bind(ui);
    ui.hear = () => hear([line]);
    const rest = (ms: number): Promise<unknown> => new Promise(done => setTimeout(done, ms));
    // The game may have begun with news of its own.
    do await rest(500);
    while (document.querySelector('.toast'));
    const words = document.querySelector('.caption')!;
    ui.say('event.trader.warn');
    await rest(600);
    const [a, b] = [document.querySelector('.toast')!, words].map(e => e.getBoundingClientRect());
    const text = document.createRange();
    text.selectNodeContents(words);
    const lines = new Set([...text.getClientRects()].map(r => Math.round(r.bottom / 8)));
    return { lines: lines.size, room: Math.round(b.top - a.bottom) };
  });
  expect(seen.lines).toBeGreaterThan(1);
  expect(seen.room).toBeGreaterThan(0);
});

for (const [width, height] of [
  [844, 390],
  [667, 375],
])
  test(`large words leave the player free on a phone lying down, ${width}x${height}`, async ({
    page,
    hasTouch,
  }) => {
    test.skip(!hasTouch, 'with a mouse they have a corner of their own');
    await page.setViewportSize({ width, height });
    await page.goto('./?seed=1234&debug=1&hour=16');
    await running(page);
    const seen = await page.evaluate(async () => {
      const { ui, screen, sim, settings } = window.zifiri!;
      settings.textSize = 2;
      dispatchEvent(new Event('resize'));
      // A goal and a lesson take three lines, and one sound never ends.
      const { story, player } = sim!.s;
      Object.assign(player, { xp: -1e6, picks: 0, offer: [] });
      story.quest = 11;
      story.flags['q.lesson'] = 12;
      const line = { key: 'sub.groan', angle: 0, near: true, far: false, behind: false };
      const hear = ui.hear.bind(ui);
      ui.hear = () => hear([line]);
      const rest = (seconds: number): Promise<unknown> => new Promise(done => setTimeout(done, seconds * 1000));
      const lie = async (): Promise<{ low: boolean; hides: boolean; words: number }> => {
        await rest(0.5);
        const boxes = [...document.querySelectorAll('.toast, .caption')].map(e => e.getBoundingClientRect());
        // The room of the news ends over his head, the one beside him begins at his arm.
        const { news, beside, goal } = screen.rooms!;
        return {
          words: boxes.length,
          low: boxes.some(q => q.bottom > news[3] + 2 && q.left < beside![0] - 2),
          hides: boxes.some(q => q.bottom > goal![1] && q.top < goal![3] - 2),
        };
      };
      // The game may have begun with news of its own.
      do await rest(0.5);
      while (document.querySelector('.toast'));
      story.flags['q.told'] = 0;
      const alone = await lie();
      ui.say('event.trader.warn');
      return { alone, both: await lie() };
    });
    expect(seen.alone, 'a sound hides neither him nor the goal').toEqual({ words: 1, low: false, hides: false });
    expect(seen.both, 'news stand where the goal was').toEqual({ words: 2, low: false, hides: true });
  });
