import { expect, test, type Page } from '@playwright/test';
import { tr } from '../../src/i18n/tr.ts';
import { look, press, running, watch, type Watch } from './play.ts';

/** Two tabs of the same browser share everything that is saved. */
let w: Watch;

test.beforeEach(({ page, baseURL }) => {
  w = watch(page, baseURL!);
});
test.afterEach(() => {
  expect(w.errors, 'errors in the console').toEqual([]);
});

/** Days are long. This is as if the tab had been played in for that many. */
const playOn = (page: Page, days: number): Promise<boolean> =>
  page.evaluate(n => {
    const { s } = window.zifiri!.sim!;
    s.day += n;
    s.tick += n * 60_000;
    return window.zifiri!.saveNow();
  }, days);

const games = (page: Page): Promise<string[]> =>
  page.evaluate(async () =>
    (await window.zifiri!.saves.list()).map(s => (s ? `seed ${s.seed}, day ${s.day}` : 'free')),
  );

test('a game goes on in the tab that opened it last', async ({ page, context, hasTouch }) => {
  await page.goto('./?seed=77&debug=1');
  await press(page, tr['menu.play'], hasTouch);
  await running(page);
  await page.evaluate(() => window.zifiri!.ui.open('pause'));

  const second = await context.newPage();
  await second.goto('./?debug=1');
  await press(second, tr['menu.continue'], hasTouch);
  await second.waitForFunction(() => Boolean(window.zifiri?.sim));
  expect(await playOn(second, 5)).toBe(true);

  // The first tab must not write its old moment over the days in the second one. It says why it stops.
  await expect(page.getByText(tr['say.elsewhere'])).toBeVisible();
  expect((await look(second)).day).toBe(6);
  expect(await games(page)).toEqual(['seed 77, day 6', 'free', 'free']);

  await press(page, tr['menu.continue'], hasTouch);
  await page.waitForFunction(() => window.zifiri!.sim?.s.day === 6);
  await expect(second.getByText(tr['say.elsewhere'])).toBeVisible();
});

test('a new game never takes the place of one from another tab', async ({ page, context, hasTouch }) => {
  // The menu and the page for a new game stand open since before anything was saved.
  await page.goto('./?seed=11&debug=1');
  await expect(page.getByRole('button', { name: tr['menu.play'] }).first()).toBeVisible();
  const third = await context.newPage();
  await third.goto('./?seed=33&debug=1');
  await press(third, tr['menu.new'], hasTouch);
  await expect(third.locator('.place', { hasText: tr['ui.new.free'] })).toHaveCount(3);

  const second = await context.newPage();
  await second.goto('./?seed=22&debug=1');
  await press(second, tr['menu.play'], hasTouch);
  await running(second);
  expect(await playOn(second, 3)).toBe(true);

  await press(page, tr['menu.play'], hasTouch);
  await page.waitForFunction(() => Boolean(window.zifiri?.sim));
  await expect.poll(() => games(page)).toEqual(['seed 22, day 4', 'seed 11, day 1', 'free']);

  // The first press only shows what would be lost, the second one does it.
  const start = third.locator('[data-key=start]');
  await start.click();
  await expect(third.getByText(tr['ui.new.over'].replace('{n}', '4'))).toBeVisible();
  expect(await games(third)).toEqual(['seed 22, day 4', 'seed 11, day 1', 'free']);
  await start.click();
  await third.waitForFunction(() => Boolean(window.zifiri?.sim));
  await expect.poll(() => games(third)).toEqual(['seed 33, day 1', 'seed 11, day 1', 'free']);
});
