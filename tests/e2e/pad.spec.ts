import { expect, test, type Page } from '@playwright/test';
import { t } from '../../src/i18n/index.ts';
import { watch, type Watch } from './play.ts';

declare global {
  interface Window {
    /** Presses a button of the pad for a moment. */
    push(button: number): void;
  }
}

const DOWN = 13;
let w: Watch;

/** A pad that is plugged in from the start. No engine lets a test bring one. */
function plugIn(): void {
  const held = new Set<number>();
  const buttons = Array.from({ length: 17 }, (_, i) => ({
    get pressed() {
      return held.has(i);
    },
    touched: false,
    get value() {
      return held.has(i) ? 1 : 0;
    },
  }));
  const pad = {
    id: 'Pad',
    index: 0,
    connected: true,
    mapping: 'standard',
    timestamp: 0,
    axes: [0, 0, 0, 0],
    buttons,
  };
  Object.defineProperty(navigator, 'getGamepads', { value: () => [pad] });
  window.push = button => {
    held.add(button);
    setTimeout(() => held.delete(button), 150);
  };
}

test.beforeEach(async ({ page, baseURL }) => {
  w = watch(page, baseURL!);
  await page.addInitScript(plugIn);
});
test.afterEach(() => {
  expect(w.errors, 'errors in the console').toEqual([]);
});

test('a pad alone wakes the sound', async ({ page }) => {
  await page.goto('./?debug=1');
  await page.waitForFunction(() => window.zifiri?.ui.current === 'menu');
  const card = (): Promise<string | undefined> => page.evaluate(() => window.zifiri!.sound['ctx']?.state);
  expect(await card(), 'nothing before the first press').toBeUndefined();
  await page.evaluate(b => window.push(b), DOWN);
  await expect.poll(card).toBeDefined();
});

/** Asks the page something without touching it: everything else a test does counts as a touch. */
async function peek(page: Page, question: string): Promise<unknown> {
  const cdp = await page.context().newCDPSession(page);
  const { result } = await cdp.send('Runtime.evaluate', { expression: question, returnByValue: true });
  await cdp.detach();
  return result.value;
}

test('a line says what is missing while the browser holds the sound back', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'needs the inside of one engine, once is enough');
  const line = (): Promise<unknown> => peek(page, `document.querySelector('.wake').textContent`);
  await page.goto('./?debug=1');
  await expect.poll(() => peek(page, 'window.zifiri?.ui.current')).toBe('menu');
  await peek(page, `push(${DOWN})`);
  await expect.poll(line).toBe(t('boot.sound'));
  await page.keyboard.press('c');
  await expect.poll(line).toBe('');
  await expect.poll(() => peek(page, 'window.zifiri.sound.locked')).toBe(false);
});
