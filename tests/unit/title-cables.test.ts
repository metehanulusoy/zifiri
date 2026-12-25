import { afterEach, expect, it, vi } from 'vitest';
import { Booth, settle } from './page-kit.ts';

afterEach(() => vi.unstubAllGlobals());

/** By how many pixels the lamps hang higher when the page is that much higher than the window. */
async function pulled(missing: number): Promise<number> {
  const b = new Booth();
  b.ui.open('menu');
  Object.assign(b.page.html.querySelector('.menu')!, { scrollHeight: 720 + missing, clientHeight: 720 });
  await settle();
  return Math.abs(parseFloat(String(b.page.html.querySelector('.logo')!.style.marginTop || 0)));
}

it('shortens the cables of the title when its signs would hang below the window', async () => {
  expect(await pulled(0)).toBe(0);
  expect(await pulled(11)).toBe(12);
  const most = await pulled(500);
  expect(most).toBeGreaterThan(12);
  expect(await pulled(900)).toBe(most);
});
