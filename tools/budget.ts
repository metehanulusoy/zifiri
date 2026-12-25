/**
 * Measures the table "Performans bütçesi" of SPEC.md row by row and prints it for docs/KABUL.md.
 *   node tools/budget.ts [desktop|phone]
 * The phone is Chromium with a processor four times slower, a line of 9 Mbit/s and a small upright screen.
 * Ends with an error when a row does not hold.
 */
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { chromium, type Browser, type Page } from '@playwright/test';
import { serve } from './lib/page.ts';

interface Limits {
  zombies: number;
  fps: number;
  frame: number;
  start: number;
  memory: number;
  scripts: number;
}
interface Device {
  title: string;
  width: number;
  height: number;
  dots: number;
  slower: number;
  limits: Limits;
}
const DEVICES: Record<string, Device> = {
  desktop: {
    title: 'Masaüstü',
    width: 1280,
    height: 720,
    dots: 1,
    slower: 1,
    limits: { zombies: 300, fps: 60, frame: 8, start: 3, memory: 400, scripts: 500 },
  },
  phone: {
    title: 'Telefon',
    width: 390,
    height: 844,
    dots: 3,
    slower: 4,
    limits: { zombies: 120, fps: 30, frame: 25, start: 6, memory: 250, scripts: 500 },
  },
};
/** A usual mobile line: bytes a second and milliseconds there and back. */
const LINE = { speed: 9_000_000 / 8, latency: 170 };
/** Seconds of play that are measured. */
const LONG = 10;
/** A night of rain with floodlights and a full house. */
const SCENE = 'seed=1234&day=7&hour=21&debug=1';

const chosen = process.argv.slice(2);
const names = chosen.length > 0 ? chosen : Object.keys(DEVICES);
if (names.some(n => !(n in DEVICES))) throw new Error('usage: node tools/budget.ts [desktop|phone]');

const folder = join(tmpdir(), `zifiri-budget-${process.pid}`);
const { url, stop } = await serve(folder, 5197);

async function open(browser: Browser, d: Device): Promise<Page> {
  const context = await browser.newContext({
    viewport: { width: d.width, height: d.height },
    hasTouch: d.dots > 1,
    isMobile: d.dots > 1,
    deviceScaleFactor: d.dots,
    serviceWorkers: 'block',
    // The page forbids code made from text, and that is how the measuring gets in.
    bypassCSP: true,
  });
  const page = await context.newPage();
  page.on('pageerror', e => console.log(`error: ${e.message}`));
  if (d.slower > 1) {
    const cdp = await context.newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: d.slower });
    await cdp.send('Network.enable');
    await cdp.send('Network.emulateNetworkConditions', {
      offline: false,
      latency: LINE.latency,
      downloadThroughput: LINE.speed,
      uploadThroughput: LINE.speed,
    });
  }
  return page;
}

/** Seconds from the address to the first picture of the game. The time a player looks at the menu does not count. */
async function start(browser: Browser, d: Device): Promise<number> {
  const page = await open(browser, d);
  const from = performance.now();
  await page.goto(`${url}?debug=1`);
  await page.locator('[data-key="go"]').click();
  await page.waitForFunction('window.zifiri?.sim && window.zifiri.stats.steps > 0', null, { polling: 'raf' });
  const seconds = (performance.now() - from) / 1000;
  await page.context().close();
  return seconds;
}

interface Played {
  zombies: number;
  fps: number;
  frame: number;
  picture: number;
  slow: number;
}

/** Plays a crowded night and times everything the game does for one picture: its steps and the drawing. */
async function crowd(page: Page, d: Device): Promise<Played> {
  await page.goto(`${url}?${SCENE}`);
  await page.waitForFunction('window.zifiri?.sim && window.zifiri.stats.frames > 60', null, { timeout: 60_000 });
  return page.evaluate<Played>(`(async () => {
    const game = window.zifiri;
    game.send({ type: 'debug', what: 'crowd', n: ${d.limits.zombies} });
    const wait = ms => new Promise(r => setTimeout(r, ms));
    await wait(4000);
    const frames = [], pictures = [];
    const watch = (owner, name, list) => {
      const real = owner[name].bind(owner);
      owner[name] = (...a) => {
        const from = performance.now();
        real(...a);
        list.push(performance.now() - from);
      };
    };
    watch(game.loop, 'advance', frames);
    watch(game.screen, 'draw', pictures);
    const from = performance.now();
    await wait(${LONG * 1000});
    const seconds = (performance.now() - from) / 1000;
    const at = (list, share) => [...list].sort((a, b) => a - b)[Math.floor(list.length * share)];
    const { alive, n } = game.sim.s.zombies;
    return {
      zombies: alive.slice(0, n).reduce((sum, a) => sum + a, 0),
      fps: frames.length / seconds,
      frame: at(frames, 0.5),
      picture: at(pictures, 0.5),
      slow: at(frames, 0.95),
    };
  })()`);
}

const run = (name: string, ...args: string[]): string =>
  execFileSync(name, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
const UNITS: Record<string, number> = { KB: 1 / 1024, MB: 1, GB: 1024 };

/**
 * Megabytes the system charges to one process: what the task manager of Chrome shows and what an iPhone counts. Only a
 * Mac tells it. Elsewhere this is the resident size, which also counts the code that all pages of the browser share.
 */
function charged(id: string): number {
  if (process.platform !== 'darwin') return Number(run('ps', '-o', 'rss=', '-p', id)) / 1024;
  const [, size, unit] = /Footprint: ([\d.]+) (KB|MB|GB)/.exec(run('footprint', '-p', id))!;
  return Number(size) * UNITS[unit];
}

/** Megabytes of the page, with everything the browser itself needs for it. */
async function memory(browser: Browser): Promise<number> {
  const cdp = await browser.newBrowserCDPSession();
  const { processInfo } = (await cdp.send('SystemInfo.getProcessInfo')) as {
    processInfo: { type: string; id: number }[];
  };
  return Math.max(...processInfo.filter(p => p.type === 'renderer').map(p => charged(String(p.id))));
}

function scripts(): number {
  const dir = join(folder, 'build');
  return readdirSync(dir, { recursive: true, encoding: 'utf8' })
    .filter(f => f.endsWith('.js'))
    .reduce((sum, f) => sum + gzipSync(readFileSync(join(dir, f)), { level: 9 }).length / 1024, 0);
}

const show = (n: number, digits = 0): string => n.toFixed(digits).replace('.', ',');
let missed = 0;
const verdict = (fine: boolean): string => {
  if (!fine) missed++;
  return fine ? 'tutuyor' : '**tutmuyor**';
};

for (const name of names) {
  const d = DEVICES[name];
  const { limits } = d;
  const browser = await chromium.launch();
  const seconds = await start(browser, d);
  const page = await open(browser, d);
  const played = await crowd(page, d);
  const size = await memory(browser);
  await browser.close();
  const kb = scripts();
  console.log(`\n| ${d.title} | Sınır | Ölçülen | |\n| --- | --- | --- | --- |`);
  const row = (what: string, limit: string, found: string, fine: boolean): void =>
    console.log(`| ${what} | ${limit} | ${found} | ${verdict(fine)} |`);
  row('Etkin zombi', `${limits.zombies}`, `${played.zombies}`, played.zombies >= limits.zombies);
  row('Kare hızı', `${limits.fps}`, show(played.fps), Math.round(played.fps) >= limits.fps);
  row(
    'Ortanca kare süresi',
    `${limits.frame} ms`,
    `${show(played.frame, 1)} ms (çizim ${show(played.picture, 1)}; yüzde 95’i ${show(played.slow, 1)} altında)`,
    played.frame < limits.frame,
  );
  row('Açılıştan oynamaya', `${limits.start} saniye`, `${show(seconds, 1)} saniye`, seconds < limits.start);
  row('Bellek', `${limits.memory} MB`, `${show(size)} MB`, size < limits.memory);
  row('JavaScript (gzip)', `${limits.scripts} KB`, `${show(kb)} KB`, kb < limits.scripts);
}
await stop();
process.exit(missed > 0 ? 1 : 0);
