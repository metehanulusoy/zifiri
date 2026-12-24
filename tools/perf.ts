/**
 * Measures the finished game in a real browser: three hundred zombies, three projectors, a rainy night.
 *   node tools/perf.ts [chromium|webkit] [1280x720] [zombies] [touch]
 * Builds into a folder of its own and prints milliseconds per picture and per step of the rules: median and
 * the slowest twentieth. The brief asks for a median below 8 for the picture.
 */
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium, webkit } from '@playwright/test';
import { build, preview } from 'vite';

const [, , engine = 'chromium', size = '1280x720', many = '300', touch = ''] = process.argv;
const [width, height] = size.split('x').map(Number);
const outDir = join(tmpdir(), `zifiri-perf-${process.pid}`);
await build({ logLevel: 'error', build: { outDir, emptyOutDir: true } });
const server = await preview({
  logLevel: 'error',
  build: { outDir },
  preview: { port: 5194, strictPort: false },
});
const browser = await (engine === 'webkit' ? webkit : chromium).launch();
const phone = touch === 'touch';
const context = await browser.newContext({
  viewport: { width, height },
  hasTouch: phone,
  isMobile: phone,
  deviceScaleFactor: phone ? 3 : 1,
  serviceWorkers: 'block',
  // The page forbids code made from text, and that is how the measuring gets in.
  bypassCSP: true,
});
const page = await context.newPage();
page.on('pageerror', e => console.log(`error: ${e.message}`));
await page.goto(`${server.resolvedUrls?.local[0]}?seed=1234&day=7&hour=21&debug=1`);
await page.waitForFunction('window.zifiri?.sim && window.zifiri.stats.frames > 60', null, { timeout: 30_000 });
const result = await page.evaluate(`(async () => {
  const game = window.zifiri;
  game.settings.quality = 'high';
  game.send({ type: 'debug', what: 'crowd', n: ${Number(many)} });
  const { zombies: z, structures } = game.sim.s;
  const wait = ms => new Promise(r => setTimeout(r, ms));
  await wait(1500);
  const pictures = [];
  const screen = game.screen;
  const draw = screen.draw.bind(screen);
  screen.draw = (...a) => {
    const from = performance.now();
    draw(...a);
    pictures.push(performance.now() - from);
  };
  const from = performance.now();
  const start = game.stats.frames;
  await wait(8000);
  const fps = ((game.stats.frames - start) / (performance.now() - from)) * 1000;
  const at = (list, share) => [...list].sort((a, b) => a - b)[Math.floor(list.length * share)];
  let alive = 0;
  let shown = 0;
  for (let i = 0; i < z.n; i++) {
    if (!z.alive[i]) continue;
    alive++;
    if (screen.stage.cam.sees(z.x[i], z.y[i])) shown++;
  }
  return {
    alive, shown,
    lamps: structures.filter(q => q && q.kind === 'projector' && q.on && q.powered).length,
    fps: Math.round(fps),
    median: +at(pictures, 0.5).toFixed(2),
    slow: +at(pictures, 0.95).toFixed(2),
    step: +game.stats.step.toFixed(2),
  };
})()`);
console.log(engine, size, phone ? 'touch' : 'mouse', JSON.stringify(result));
await page.screenshot({ path: join(outDir, 'crowd.png') });
console.log(join(outDir, 'crowd.png'));
await browser.close();
await server.close();
process.exit(0);
