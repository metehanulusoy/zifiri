import { expect, test, type Page } from '@playwright/test';
import { tr } from '../../src/i18n/tr.ts';
import { ZState } from '../../src/sim/state.ts';
import type { ScreenId } from '../../src/ui/types.ts';
import { look, running, watch, type Watch } from './play.ts';

const SEED = 'seed=1234&debug=1';
let w: Watch;

test.beforeEach(({ page, baseURL }) => {
  w = watch(page, baseURL!);
});
test.afterEach(() => {
  expect(w.errors, 'errors in the console').toEqual([]);
});

const open = (page: Page, id: ScreenId): Promise<void> => page.evaluate(i => window.zifiri!.ui.open(i), id);
const screen = async (page: Page): Promise<string | null> => (await look(page)).screen;

test('the buttons in the bag and on the fuse box do what they say', async ({ page, hasTouch }) => {
  await page.goto(`./?${SEED}&day=6&hour=12`);
  await running(page);
  const press = async (name: string): Promise<void> => {
    const b = page.getByRole('button', { name, exact: true });
    await (hasTouch ? b.tap() : b.click());
  };
  const slots = () =>
    page.evaluate(() => {
      const { player, drops } = window.zifiri!.sim!.s;
      return { bag: player.slots.map(x => (x ? `${x.id} ${x.n}` : '')), ground: drops.map(d => d.stack.id) };
    });
  await page.evaluate(() => {
    const { player: p } = window.zifiri!.sim!.s;
    // Without a new level, or the cards would come up in the middle of it.
    Object.assign(p, { xp: -1e6, picks: 0, offer: [] });
    p.slots.fill(null, 6);
    p.slots[7] = { id: 'wood', n: 8 };
  });
  await open(page, 'bag');
  const wood = page.locator('.slot[data-place="bag"][data-i="7"]');
  await (hasTouch ? wood.tap() : wood.click());
  await press(tr['ui.do.split'].replace('{n}', '4'));
  await expect.poll(async () => (await slots()).bag.slice(6, 8)).toEqual(['wood 4', 'wood 4']);
  await press(tr['ui.do.drop']);
  await expect.poll(async () => (await slots()).bag[7]).toBe('');
  expect((await slots()).ground).toContain('wood');

  await page.evaluate(() => window.zifiri!.ui.closeAll());
  await open(page, 'switches');
  const lamps = () =>
    page.evaluate(() => window.zifiri!.sim!.s.structures.filter(x => x?.kind === 'projector').map(x => x!.on));
  const before = await lamps();
  expect(before.length).toBeGreaterThan(0);
  const knob = page.getByRole('switch', { name: new RegExp(`^${tr['build.projector']}`) }).first();
  await (hasTouch ? knob.tap() : knob.click());
  await expect.poll(async () => (await lamps())[0]).toBe(!before[0]);
});

test('going back pauses the game and does not leave it', async ({ page, hasTouch }) => {
  await page.goto(`./?${SEED}`);
  const start = page.getByRole('button', { name: tr['menu.play'] }).first();
  await (hasTouch ? start.tap() : start.click());
  await running(page);
  await page.goBack();
  expect(await screen(page)).toBe('pause');
  const go = page.getByRole('button', { name: tr['ui.pause.go'] });
  await (hasTouch ? go.tap() : go.click());
  await running(page);

  // An open page of the game is what goes back first.
  await open(page, 'map');
  await page.goBack();
  expect(await screen(page)).toBeNull();
  await page.goBack();
  expect(await screen(page)).toBe('pause');

  const menu = page.getByRole('button', { name: tr['ui.toMenu'] });
  await (hasTouch ? menu.tap() : menu.click());
  await expect.poll(() => screen(page).catch(() => 'menu')).toBe('menu');
  expect(await page.evaluate(() => history.state as unknown), 'nothing is left under the menu').toBeNull();
});

test('a turned phone waits', async ({ page, hasTouch }) => {
  test.skip(!hasTouch, 'only for hands that hold the screen');
  // The window of a browser on the whole screen cannot be turned from outside.
  await page.addInitScript(() => localStorage.setItem('zifiri:settings', JSON.stringify({ fullScreen: false })));
  await page.goto(`./?${SEED}&day=2&hour=12`);
  await running(page);
  const { width, height } = page.viewportSize()!;
  await page.touchscreen.tap(width / 2, height / 3);
  await page.waitForTimeout(300);
  await page.setViewportSize({ width: height, height: width });
  await expect.poll(() => screen(page)).toBe('pause');
});

test('counts to three only when somebody waits behind the pause', async ({ page }) => {
  await page.goto(`./?${SEED}&day=2&hour=12`);
  await running(page);
  const tick = async (): Promise<number> => (await look(page)).tick;
  // Nobody near: it goes on at once.
  const calm = await page.evaluate(() => {
    const { ui, sim } = window.zifiri!;
    ui.open('pause');
    sim!.s.zombies.alive.fill(0);
    ui.close();
    return sim!.s.tick;
  });
  await page.waitForTimeout(900);
  expect((await tick()) - calm).toBeGreaterThan(15);

  // All in one go: with a single step between, the zombie might have thought better of it.
  const held = await page.evaluate(chase => {
    const { ui, sim } = window.zifiri!;
    const { zombies: z, player: p } = sim!.s;
    ui.open('pause');
    Object.assign(p, { hp: 100, safe: 60 });
    z.n = Math.max(z.n, 1);
    z.alive[0] = 1;
    z.hp[0] = 30;
    z.kind[0] = 0;
    z.x[0] = z.px[0] = p.x + 60;
    z.y[0] = z.py[0] = p.y;
    z.state[0] = chase;
    ui.close();
    return sim!.s.tick;
  }, ZState.Chase);
  await page.waitForTimeout(700);
  expect(await tick(), 'the hands get a moment').toBe(held);
  await expect.poll(tick).toBeGreaterThan(held + 10);
});
