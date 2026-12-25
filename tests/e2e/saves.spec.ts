import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { crc32, fromText, toText } from '../../src/core/codec.ts';
import { tr } from '../../src/i18n/tr.ts';
import { look, press, running, watch, type Watch } from './play.ts';

let w: Watch;

test.beforeEach(({ page, baseURL }) => {
  w = watch(page, baseURL!);
});
test.afterEach(() => {
  expect(w.errors, 'errors in the console').toEqual([]);
});

test('a look into another day leaves the game of the player alone', async ({ page, hasTouch }) => {
  await page.goto('./?seed=77&debug=1');
  await press(page, tr['menu.play'], hasTouch);
  await running(page);

  await page.goto('./?seed=1234&debug=1&day=5&hour=12');
  await running(page);
  expect(await page.evaluate(() => window.zifiri!.saveNow()), 'it can be saved like any other').toBe(true);

  await page.goto('./?debug=1');
  await press(page, tr['menu.continue'], hasTouch);
  await page.waitForFunction(() => Boolean(window.zifiri?.sim));
  expect(await look(page)).toMatchObject({ seed: 77, day: 1 });
});

test('goes on from the save before a damaged one and says so', async ({ page, hasTouch }) => {
  await page.goto('./?seed=77&debug=1');
  await press(page, tr['menu.play'], hasTouch);
  await running(page);
  await page.evaluate(async () => {
    const game = window.zifiri!;
    for (let k = 0; k < 2; k++) {
      game.sim!.s.day++;
      await game.saveNow();
    }
    game.ui.toMenu();
    // The way a disk fails: one byte of the newest copy, and nothing is left of the moment the player went away.
    localStorage.removeItem('zifiri:suspend:0');
    const db = await new Promise<IDBDatabase>(done => {
      const ask = indexedDB.open('zifiri:saves');
      ask.onsuccess = () => done(ask.result);
    });
    const work = db.transaction(['copies', 'aside'], 'readwrite');
    work.objectStore('aside').clear();
    const all = work.objectStore('copies').openCursor();
    all.onsuccess = () => {
      const at = all.result;
      if (!at) return;
      const copy = at.value as { info: { day: number }; bytes: Uint8Array };
      if (copy.info.day === 3) copy.bytes[200] ^= 255;
      at.update(copy);
      at.continue();
    };
    await new Promise(done => (work.oncomplete = done));
    db.close();
  });
  await press(page, tr['menu.continue'], hasTouch);
  await page.waitForFunction(() => window.zifiri!.sim?.s.day === 2);
  await expect(page.getByText(tr['say.repaired'])).toBeVisible();
});

/** On a phone the list of files is a program of its own: the page is hidden while the player looks for his. */
const leave = (page: Page): Promise<void> =>
  page.evaluate(() => {
    for (const state of ['hidden', 'visible']) {
      const now = { hidden: state === 'hidden', visibilityState: state };
      for (const [k, value] of Object.entries(now))
        Object.defineProperty(document, k, { value, configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    }
  });

test('takes a game out as a file and back in, and refuses any other file', async ({ page, hasTouch }) => {
  await page.goto('./?seed=77&debug=1');
  await press(page, tr['menu.play'], hasTouch);
  await running(page);
  await page.evaluate(() => window.zifiri!.ui.toMenu());
  await press(page, tr['menu.saves'], hasTouch);
  const [out] = await Promise.all([page.waitForEvent('download'), page.locator('[data-key=export-0]').click()]);
  expect(out.suggestedFilename()).toBe('zifiri-1-1.json');
  const good = readFileSync(await out.path(), 'utf8');

  const note = page.locator('.album-note');
  const load = async (slot: number, buffer: Buffer | string): Promise<void> => {
    const [chooser] = await Promise.all([
      page.waitForEvent('filechooser'),
      page.locator(`[data-key=import-${slot}]`).click(),
    ]);
    if (hasTouch) await leave(page);
    await chooser.setFiles({ name: 'zifiri.json', mimeType: 'application/json', buffer: Buffer.from(buffer) });
  };
  /** The same game from a version that is far ahead. */
  const newer = (): string => {
    const file = JSON.parse(good) as { data: string };
    const bytes = fromText(file.data)!;
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length);
    view.setUint16(4, 999, true);
    view.setUint32(bytes.length - 4, crc32(bytes.subarray(0, -4)), true);
    return JSON.stringify({ ...file, data: toText(bytes) });
  };
  for (const [what, file, answer] of [
    ['nothing', '', 'damaged'],
    ['half of it', good.slice(0, good.length / 2), 'damaged'],
    ['a letter missing', good.replace(/("data": ".{500})./, '$1'), 'damaged'],
    ['a picture', readFileSync('public/favicon.png'), 'damaged'],
    ['another file of that kind', '{"game":"other","data":"AAAA"}', 'damaged'],
    ['a game from the future', newer(), 'newer'],
    ['the file itself', good, 'ok'],
  ] as const) {
    await load(1, file);
    await expect(note, what).toHaveText(tr[`ui.slots.file.${answer}`]);
    const held = await page.evaluate(async () => (await window.zifiri!.saves.list()).map(s => s?.seed ?? null));
    expect(held, what).toEqual([77, answer === 'ok' ? 77 : null, null]);
  }
  await page.locator('[data-key=go-1]').click();
  await page.waitForFunction(() => Boolean(window.zifiri?.sim));
  expect(await look(page)).toMatchObject({ seed: 77, day: 1 });
});
