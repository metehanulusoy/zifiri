/**
 * Drives the truck through the whole valley at full speed and times every picture on the way.
 *   node tools/drive.ts [chromium|webkit] [phone]
 * `phone` is a small upright screen of three dots per pixel and, in Chromium, a processor four times slower.
 */
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium, webkit } from '@playwright/test';
import { pack, serve } from './lib/page.ts';
import type { Trip } from './play/driver.ts';

const engine = process.argv.includes('webkit') ? 'webkit' : 'chromium';
const phone = process.argv.includes('phone');
/** Milliseconds one picture may take in the median, from the table of the brief. */
const BUDGET = phone ? 25 : 8;
const folder = join(tmpdir(), `zifiri-drive-${process.pid}`);

const code = await pack('tools/play/driver.ts', 'zifiriDriver', folder);
const { url, stop } = await serve(folder, 5196);
const browser = await (engine === 'webkit' ? webkit : chromium).launch();
const context = await browser.newContext({
  viewport: phone ? { width: 390, height: 844 } : { width: 1280, height: 720 },
  hasTouch: phone,
  isMobile: phone,
  deviceScaleFactor: phone ? 3 : 1,
  serviceWorkers: 'block',
  bypassCSP: true,
});
const page = await context.newPage();
page.on('pageerror', e => console.log(`error: ${e.message}`));
await page.goto(`${url}?seed=1234&day=5&hour=11&debug=1`);
await page.waitForFunction('window.zifiri?.sim && window.zifiri.stats.frames > 60', null, { timeout: 30_000 });
if (phone && engine === 'chromium') {
  const cdp = await context.newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
}
await page.addScriptTag({ content: code });
await page.evaluate('window.trip = zifiriDriver.drive(), 0');
await page.waitForFunction('window.trip.done', null, { timeout: 240_000, polling: 500 });
const trip = await page.evaluate<Trip>('window.trip');
await browser.close();
await stop();

// The first picture shows a place nobody has walked to: everything in it is drawn at once.
const pictures = trip.pictures.slice(1);
const sorted = [...pictures].sort((a, b) => a - b);
const at = (share: number): number => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * share))];
const median = at(0.5);
console.log(
  `${engine}${phone ? ', phone' : ''}: ${Math.round(trip.driven)} px driven, ${Math.round(trip.straight)} px as the crow flies, ` +
    `${pictures.length} pictures, median ${median.toFixed(1)} ms (budget ${BUDGET}), ` +
    `95 of 100 below ${at(0.95).toFixed(1)}, 99 below ${at(0.99).toFixed(1)}, slowest ${at(1).toFixed(1)}, helped ${trip.helped} times`,
);
const hitches = pictures.map((ms, i) => ({ ms, i })).filter(q => q.ms > 16);
if (hitches.length > 0)
  console.log(
    `${hitches.length} pictures took longer than 16 ms: ${hitches
      .slice(0, 30)
      .map(q => `${Math.round(q.ms)} (picture ${q.i})`)
      .join(', ')}`,
  );
process.exit(median < BUDGET ? 0 : 1);
