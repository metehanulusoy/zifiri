import { expect, test, type Page } from '@playwright/test';
import { watch, type Watch } from './play.ts';

let w: Watch;

test.beforeEach(({ page, baseURL }) => {
  w = watch(page, baseURL!);
});
test.afterEach(() => {
  expect(w.errors, 'errors in the console').toEqual([]);
});

/** Whatever stands in the settings, as one flat list of names and values. */
function stand(page: Page): Promise<Record<string, unknown>> {
  return page.evaluate(() => {
    const { volume, keys, pad, ...rest } = window.zifiri!.settings;
    const loud = Object.entries(volume).map(([k, v]) => [`volume.${k}`, v]);
    return { ...rest, ...Object.fromEntries(loud), keys: JSON.stringify(keys), pad: JSON.stringify(pad) };
  });
}

/** Changes every control of the open page once, each to something it did not say before. */
async function turnEverything(page: Page): Promise<void> {
  const desk = page.locator('[data-screen="settings"]');
  const names = await desk
    .locator('[role="switch"], input[type="range"], [role="radiogroup"]')
    .evaluateAll(list =>
      list.map(el => (el as HTMLElement).dataset.key ?? `group:${el.querySelector('button')!.dataset.key}`),
    );
  expect(names.length).toBeGreaterThan(3);
  for (const name of names) {
    if (name.startsWith('group:')) {
      const group = desk.locator('[role="radiogroup"]', {
        has: page.locator(`[data-key="${name.slice(6)}"]`),
      });
      await group.locator('[role="radio"][aria-checked="false"]').last().click();
      continue;
    }
    const control = desk.locator(`[data-key="${name}"]`);
    if ((await control.getAttribute('type')) === 'range') {
      await control.focus();
      const old = await control.inputValue();
      await control.press('ArrowLeft');
      if ((await control.inputValue()) === old) await control.press('ArrowRight');
    } else await control.click();
  }
}

test('every setting does something and is still there after a reload', async ({ page, hasTouch }) => {
  await page.goto('./?debug=1');
  await page.waitForFunction(() => Boolean(window.zifiri));
  const before = await stand(page);
  const open = async (): Promise<void> => {
    await page.locator('[data-screen="menu"]:not([data-wait]) [data-key="settings"]').click();
    await page.locator('[data-screen="settings"]:not([data-wait])').waitFor();
  };
  await open();
  for (const tab of ['look', 'sound', 'play']) {
    await page.locator(`[data-key="tab-${tab}"]`).click();
    await turnEverything(page);
  }
  const after = await stand(page);
  const same = Object.keys(before).filter(k => before[k] === after[k]);
  // The keys have a page of their own. Without glass there are no buttons on it and nothing that shakes.
  const other = ['keys', 'pad', ...(hasTouch ? [] : ['touchSize', 'vibration'])];
  expect(same.filter(k => k !== 'fullScreen').sort(), 'settings no control has changed').toEqual(other.sort());

  await page.reload();
  await page.waitForFunction(() => Boolean(window.zifiri));
  expect(await stand(page)).toEqual(after);
  await open();
});
