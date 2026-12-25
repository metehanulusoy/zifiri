import { chromium, expect, test, type Page } from '@playwright/test';
import { colours, look, running, watch } from './play.ts';

/** Width of the picture on the page, and how many dots of the screen one pixel of the drawings takes. */
const fit = (page: Page): Promise<{ width: number; dots: number }> =>
  page.evaluate(() => {
    const c = document.querySelector<HTMLCanvasElement>('canvas#game')!;
    const width = parseFloat(c.style.width);
    return { width, dots: Math.round((width / c.width) * devicePixelRatio * 1000) / 1000 };
  });

test('the picture fits any window and any screen', async ({ page, context, browserName, baseURL, hasTouch }) => {
  test.skip(hasTouch, 'the window of a phone is the phone');
  const w = watch(page, baseURL!);
  await page.goto('./?seed=1234&debug=1&day=2&hour=12');
  await running(page);
  const usual = page.viewportSize()!;
  const fits = async (width: number): Promise<void> => {
    await expect(async () => {
      const now = await fit(page);
      expect(now.width).toBeGreaterThanOrEqual(width);
      expect(now.width).toBeLessThan(width + 12);
      expect(now.dots % 1, `${now.dots} dots for a pixel`).toBe(0);
    }).toPass({ timeout: 10_000 });
    expect(await colours(page)).toBeGreaterThan(100);
  };
  // Half a screen, a window that somebody has made as small as it gets, and back again.
  for (const size of [{ width: 640, height: 360 }, { width: 200, height: 150 }, usual]) {
    await page.setViewportSize(size);
    await fits(size.width);
  }
  if (browserName === 'chromium') {
    // The window is moved to a screen with other dots and keeps its size.
    const cdp = await context.newCDPSession(page);
    for (const deviceScaleFactor of [1.25, 3, 1.5]) {
      await cdp.send('Emulation.setDeviceMetricsOverride', { ...usual, deviceScaleFactor, mobile: false });
      await expect.poll(() => page.evaluate(() => devicePixelRatio)).toBe(deviceScaleFactor);
      await fits(usual.width);
    }
  }
  expect(w.errors, 'errors in the console').toEqual([]);
});

test('the game waits when the player comes back with the back button', async ({ baseURL }, info) => {
  test.skip(info.project.name !== 'desktop', 'one browser is enough');
  // Only a complete Chrome keeps the page it leaves, and only when nobody forbids it.
  const browser = await chromium.launch({
    channel: 'chromium',
    ignoreDefaultArgs: ['--disable-back-forward-cache'],
  });
  try {
    const page = await browser.newPage({ baseURL });
    const w = watch(page, baseURL!);
    await page.goto('./?seed=1234&debug=1&day=2&hour=12');
    await running(page);
    await page.evaluate(() => Object.assign(window, { kept: true }));
    await page.goto('about:blank');
    await page.goBack({ waitUntil: 'commit' });
    await page.waitForFunction(() => Boolean(window.zifiri?.sim));
    const kept = await page.evaluate(() => 'kept' in window);
    test.skip(!kept, 'the browser was free to load the page anew, and did');
    const back = await look(page);
    expect(back).toMatchObject({ screen: 'pause', seed: 1234 });
    await page.keyboard.press('Escape');
    await expect.poll(async () => (await look(page)).tick, 'it goes on').toBeGreaterThan(back.tick + 30);
    expect(w.errors, 'errors in the console').toEqual([]);
  } finally {
    await browser.close();
  }
});
