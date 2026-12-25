import { expect, test } from '@playwright/test';
import { running, watch, type Watch } from './play.ts';

let w: Watch;
test.beforeEach(({ page, baseURL }) => {
  w = watch(page, baseURL!);
});
test.afterEach(() => {
  expect(w.errors, 'errors in the console').toEqual([]);
});

/** Upright phones: a common one between the bars of its browser, a narrow one, and the smallest that is still about. */
const UPRIGHT = [
  [390, 664],
  [360, 640],
  [320, 480],
] as const;

for (const [width, height] of UPRIGHT)
  test(`a thumb fills the belt at ${width} by ${height}`, async ({ page, hasTouch }) => {
    await page.setViewportSize({ width, height });
    await page.goto('./?seed=1234&debug=1&day=3&hour=12');
    await running(page);
    await page.evaluate(() => {
      const { player: p } = window.zifiri!.sim!.s;
      Object.assign(p, { xp: -1e6, picks: 0, offer: [] });
      p.slots.fill(null);
      p.slots[0] = { id: 'crowbar', n: 1, q: 1 };
      p.slots[6] = { id: 'bandage', n: 3 };
      p.slots[7] = { id: 'wood', n: 8 };
      window.zifiri!.ui.open('bag');
    });
    const press = async (key: string): Promise<void> => {
      const b = page.locator(`[data-key='${key}']`);
      // Nothing may lie over it: both ways of pressing wait in vain for a covered button.
      await (hasTouch ? b.tap({ timeout: 5000 }) : b.click({ timeout: 5000 }));
    };
    const slots = () =>
      page.evaluate(() => window.zifiri!.sim!.s.player.slots.map(x => (x ? `${x.id} ${x.n}` : '')).slice(0, 9));

    await press('bag-7');
    await press('act ui.do.split {"n":4}');
    await expect.poll(slots).toEqual(['crowbar 1', '', '', '', '', '', 'bandage 3', 'wood 4', 'wood 4']);
    // On the smallest one the label hangs over the first row until it is touched.
    const label = page.locator('.card-name');
    await (hasTouch ? label.tap() : label.click());
    await expect(label).toBeHidden();
    await press('bag-6');
    await press('act ui.do.move {}');
    await press('bag-5');
    await expect.poll(slots).toEqual(['crowbar 1', '', '', '', '', 'bandage 3', '', 'wood 4', 'wood 4']);
    // Out again, and straight to a free place.
    await press('bag-5');
    await press('act ui.do.move {}');
    await press('bag-6');
    await expect.poll(slots).toEqual(['crowbar 1', '', '', '', '', '', 'bandage 3', 'wood 4', 'wood 4']);
    await press('bag-6');
    await press('bag-2');
    await expect.poll(slots).toEqual(['crowbar 1', '', 'bandage 3', '', '', '', '', 'wood 4', 'wood 4']);
    // Nothing of the page hangs over the edge, and the way out is within reach of a thumb.
    const box = (await page.locator('.bag').boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(width);
    expect((await page.locator('.bag-top .x').boundingBox())!.y).toBeGreaterThan(height * 0.7);
  });

for (const [width, height] of UPRIGHT)
  for (const leftHanded of [false, true])
    test(`the build plan stands on its feet at ${width} by ${height}, ${leftHanded ? 'left' : 'right'}-handed`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height });
      await page.goto('./?seed=1234&debug=1&day=3&hour=12');
      await running(page);
      await page.evaluate(left => {
        const { settings, sim, ui } = window.zifiri!;
        Object.assign(sim!.s.player, { xp: -1e6, picks: 0, offer: [] });
        settings.leftHanded = left;
        dispatchEvent(new Event('resize'));
        ui.open('build');
      }, leftHanded);
      const box = async (what: string): Promise<{ x: number; y: number; r: number; b: number }> => {
        const q = (await page.locator(what).boundingBox())!;
        return { x: q.x, y: q.y, r: q.x + q.width, b: q.y + q.height };
      };
      const wheel = await box('.wheel');
      const items = await page
        .locator('.wheel-item')
        .evaluateAll(all => all.map(e => e.getBoundingClientRect()).map(r => [r.left, r.right]));
      expect(Math.min(...items.flat())).toBeGreaterThanOrEqual(0);
      expect(Math.max(...items.flat())).toBeLessThanOrEqual(width);
      // The words are above, then the button, the wheel and the way out.
      const go = await box("[data-key='place']");
      const out = await box('.plan .x');
      expect(go.y).toBeGreaterThanOrEqual(0);
      expect(go.b).toBeLessThanOrEqual(wheel.y + 1);
      expect(out.y).toBeGreaterThanOrEqual(wheel.b - 1);
      expect(out.b).toBeLessThanOrEqual(height);
    });
