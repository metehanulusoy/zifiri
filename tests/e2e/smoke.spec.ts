import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { tr } from '../../src/i18n/tr.ts';
import { colours, look, openDoor, play, running, shoot, watch, type Watch } from './play.ts';

const SEED = 'seed=1234&debug=1';
let w: Watch;

test.beforeEach(({ page, baseURL }) => {
  w = watch(page, baseURL!);
});
test.afterEach(() => {
  expect(w.errors, 'errors in the console').toEqual([]);
  expect(w.abroad, 'requests to other places').toEqual([]);
});

test('plays for a minute and goes on where it was left', async ({ page, hasTouch }, info) => {
  await page.goto(`./?${SEED}`);
  const start = page.getByRole('button', { name: tr['menu.play'] }).first();
  await expect(start).toBeVisible();
  await shoot(page, info, w, 'menu');
  if (hasTouch) await start.tap();
  else await start.click();
  await running(page);
  const first = await look(page);
  expect(await play(page, 60, hasTouch), 'steps from the bed').toBeGreaterThan(16);
  await shoot(page, info, w, 'minute');

  const last = await look(page);
  // A slow machine may fall behind, but the town has to be alive. Sixty steps are one second.
  expect(last.tick - first.tick).toBeGreaterThan(20 * 60);

  // Closing the page is all a player ever does. Nothing may be lost.
  await page.reload();
  const again = page.getByRole('button', { name: tr['menu.continue'] }).first();
  await expect(again).toBeVisible();
  if (hasTouch) await again.tap();
  else await again.click();
  // Whoever left with a cupboard open comes back to an open cupboard, so a page may well be there.
  await page.waitForFunction(() => Boolean(window.zifiri?.sim));
  const back = await look(page);
  expect({ seed: back.seed, day: back.day }).toEqual({ seed: last.seed, day: last.day });
  expect(back.tick).toBeGreaterThanOrEqual(last.tick);
  expect(Math.hypot(back.x - last.x, back.y - last.y), 'the same place').toBeLessThan(60);
});

test('draws day, night, a room and the bag', async ({ page }, info) => {
  await page.goto(`./?${SEED}&day=2&hour=12`);
  await running(page);
  await page.waitForTimeout(1500);
  await shoot(page, info, w, 'day');
  expect(await colours(page)).toBeGreaterThan(300);

  // The middle of the largest room in town.
  await page.evaluate(() => {
    const { world, s } = window.zifiri!.sim!;
    const room = world.rooms.reduce((a, b) => (b.w * b.l > a.w * a.l ? b : a));
    const [x, y] = [(room.x + room.w / 2) * 16, (room.y + room.l / 2) * 16];
    Object.assign(s.player, { x, y, px: x, py: y });
  });
  await page.waitForTimeout(1500);
  await shoot(page, info, w, 'room');
  expect(await colours(page)).toBeGreaterThan(200);

  await page.keyboard.press('Tab');
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.waitForTimeout(400);
  await shoot(page, info, w, 'bag');

  await page.goto(`./?${SEED}&day=3&hour=23`);
  await running(page);
  await page.waitForTimeout(1500);
  await shoot(page, info, w, 'night');
  expect(await colours(page)).toBeGreaterThan(200);
});

test('gives a card to share at the end', async ({ page }, info) => {
  // The share sheet of the system cannot be driven from here. Without it the card is saved as a file.
  await page.addInitScript(() => Object.defineProperty(navigator, 'canShare', { value: undefined }));
  await page.goto(`./?${SEED}&day=4&hour=12`);
  await running(page);
  await page.waitForTimeout(1000);
  // A single life, and an infection that has won.
  await page.evaluate(() => {
    const { s } = window.zifiri!.sim!;
    s.oneLife = true;
    Object.assign(s.player, { infection: 100, hp: 0.01 });
  });
  const days = page.getByRole('button', { name: tr['ui.death.result'] });
  await expect(days).toBeVisible();
  await shoot(page, info, w, 'death');
  // Buttons are asleep for a moment after a page opens, so that a hurried click does not hit one by accident.
  await page.waitForTimeout(600);
  await days.click();
  const share = page.getByRole('button', { name: tr['ui.result.share'] });
  await expect(share).toBeVisible();
  await shoot(page, info, w, 'result');
  await page.waitForTimeout(600);
  const [file] = await Promise.all([page.waitForEvent('download'), share.click()]);
  expect(file.suggestedFilename()).toBe('zifiri-4.png');
  const path = info.outputPath('card.png');
  await file.saveAs(path);
  await info.attach('card', { path, contentType: 'image/png' });
  const png = readFileSync(path);
  expect([png.readUInt32BE(16), png.readUInt32BE(20)], 'width and height').toEqual([1200, 630]);
  expect(png.length).toBeGreaterThan(15_000);
});

test('starts without a network after the first visit', async ({ page, baseURL }) => {
  const door = await openDoor(baseURL!);
  w.home = door.url;
  const start = page.getByRole('button', { name: tr['menu.play'] }).first();
  await page.goto(door.url);
  await expect(start).toBeVisible();
  expect(await page.evaluate(() => window.zifiri), 'the way in for tests is closed to players').toBeUndefined();
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
  await door.shut();
  await page.goto(`${door.url}?seed=5`);
  await expect(start).toBeVisible();
});

test('offers a new version and opens it', async ({ page, baseURL }) => {
  const door = await openDoor(baseURL!);
  w.home = door.url;
  const version = () => page.locator('meta[name=zifiri-build]').getAttribute('content');
  await page.goto(door.url);
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
  const old = (await version())!;
  const button = page.getByRole('button', { name: tr['menu.update'] });
  await expect(button).toHaveCount(0);

  const fresh = 'f'.repeat(old.length);
  door.release(old, fresh);
  await page.reload();
  await expect(button).toBeVisible();
  expect(await version(), 'nothing changes unasked').toBe(old);
  await button.click();
  await expect.poll(version).toBe(fresh);
  await expect(page.getByRole('button', { name: tr['menu.play'] }).first()).toBeVisible();
  await door.shut();
});

test('hears of a new version that was found before the page listened', async ({ page, baseURL }) => {
  const door = await openDoor(baseURL!);
  w.home = door.url;
  await page.goto(door.url);
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
  const old = (await page.locator('meta[name=zifiri-build]').getAttribute('content'))!;
  // The browser looks for a new version by itself as soon as a page opens. Here the page learns of it too late:
  // the first word about it is said, the files are still on their way.
  await page.addInitScript(() => {
    const all = navigator.serviceWorker;
    const register = all.register.bind(all);
    all.register = async (...how) => {
      const link = await register(...how);
      while (!link.installing && !link.waiting) await new Promise(next => setTimeout(next, 1));
      return link;
    };
  });
  door.release(old, 'f'.repeat(old.length));
  await page.reload();
  await expect(page.getByRole('button', { name: tr['menu.update'] })).toBeVisible();
  await door.shut();
});
