/**
 * Compares how fast the engines of Chrome and Safari draw the finished game: a rainy night full of the dead.
 *   node tools/perf.ts [chromium] [webkit] [desktop] [phone]
 * Without a choice it measures everything. Ends with an error when Safari needs more than twice as long as Chrome.
 * The last column measures a picture in pieces of a fixed work, as tests/e2e/speed.spec.ts does. The limits for
 * players belong to tools/budget.ts: no processor is slowed down here, because Safari's engine cannot do that.
 */
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium, webkit, type BrowserContextOptions } from '@playwright/test';
import { crowd, type Load } from './lib/crowd.ts';
import { serve } from './lib/page.ts';

const ENGINES = { chromium, webkit };
const SCREENS: Record<string, { look: BrowserContextOptions; zombies: number }> = {
  desktop: { look: { viewport: { width: 1280, height: 720 } }, zombies: 300 },
  phone: {
    look: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true },
    zombies: 120,
  },
};
/** Safari's engine may take this many times as long as Chrome's. */
const MOST = 2;
const SECONDS = 8;

const chosen = process.argv.slice(2);
const pick = <T extends object>(all: T): (keyof T & string)[] => {
  const names = Object.keys(all) as (keyof T & string)[];
  return chosen.some(c => c in all) ? names.filter(n => chosen.includes(n)) : names;
};
if (chosen.some(c => !(c in ENGINES) && !(c in SCREENS)))
  throw new Error('usage: node tools/perf.ts [chromium] [webkit] [desktop] [phone]');

const { url, stop } = await serve(join(tmpdir(), `zifiri-perf-${process.pid}`), 5194);
const ms = (n: number): string => `${n.toFixed(1)} ms`.padStart(9);
console.log('engine    screen   zombies (seen)   picture  19 of 20     step  a second  yards');
let failed = false;
for (const screen of pick(SCREENS)) {
  const { look, zombies } = SCREENS[screen];
  const found: Partial<Record<string, Load>> = {};
  for (const engine of pick(ENGINES)) {
    const browser = await ENGINES[engine].launch();
    const page = await (await browser.newContext({ ...look, serviceWorkers: 'block' })).newPage();
    page.on('pageerror', e => console.log(`error: ${e.message}`));
    const l = (found[engine] = await crowd(page, url, zombies, SECONDS));
    await browser.close();
    console.log(
      `${engine.padEnd(9)} ${screen.padEnd(8)} ${`${l.alive} (${l.shown})`.padStart(14)} ` +
        `${[l.picture, l.slow, l.step].map(ms).join(' ')} ${l.fps.toFixed(0).padStart(9)} ` +
        `${(l.picture / l.yard).toFixed(1).padStart(6)}`,
    );
  }
  if (!found.chromium || !found.webkit) continue;
  const times = found.webkit.picture / found.chromium.picture;
  failed ||= times > MOST;
  console.log(`webkit takes ${times.toFixed(2)} times as long on the ${screen}, ${MOST} is the limit`);
}
await stop();
process.exit(failed ? 1 : 0);
