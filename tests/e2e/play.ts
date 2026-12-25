import { createServer, get } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { CDPSession, Page, TestInfo } from '@playwright/test';
import { expect } from '@playwright/test';
import type { Game } from '../../src/app/app.ts';

declare global {
  interface Window {
    /** Only with ?debug=1. */
    zifiri?: Game;
  }
}

export interface Watch {
  /** Where the game lives. Everything else is abroad. */
  home: string;
  errors: string[];
  abroad: string[];
  /** Safari reports the style that the tests put into the page for a screenshot; that one is not ours. */
  deaf: boolean;
}

/** Listens to everything that must not happen. */
export function watch(page: Page, home: string): Watch {
  const w: Watch = { home, errors: [], abroad: [], deaf: false };
  page.on('console', m => {
    if (m.type() === 'error' && !w.deaf) w.errors.push(m.text());
  });
  page.on('pageerror', e => w.errors.push(e.stack ?? e.message));
  page.on('request', r => {
    const url = r.url();
    if (!url.startsWith(w.home) && !/^(data|blob):/.test(url)) w.abroad.push(url);
  });
  return w;
}

/** What stands on a drawn background and has lost it, because something replaced all that it held. */
const bare = (page: Page): Promise<string[]> =>
  page.evaluate(() =>
    [...document.querySelectorAll('.has-art')]
      .filter(e => !e.querySelector(':scope > .art'))
      .map(e => e.textContent),
  );

/** Takes a picture. Whatever is on it has to stand on its background. */
export async function shoot(page: Page, info: TestInfo, w: Watch, name: string): Promise<void> {
  expect(await bare(page), `without a background: ${name}`).toEqual([]);
  w.deaf = true;
  const body = await page.screenshot({ path: info.outputPath(`${name}.png`) });
  await info.attach(name, { body, contentType: 'image/png' });
  // The message about it arrives a little later than the picture.
  await page.waitForTimeout(150);
  w.deaf = false;
}

export interface Door {
  url: string;
  /** From now on the page and its service worker carry another version, as after a release. */
  release(from: string, to: string): void;
  shut(): Promise<void>;
}

/**
 * The same game behind a door that can be shut. Without a server there is nothing to reach in any browser, while
 * the offline switch of the tests breaks page loads in Safari's engine.
 */
export async function openDoor(to: string): Promise<Door> {
  let swap: [string, string] | null = null;
  const server = createServer((ask, answer) => {
    const path = ask.url!.split('?')[0];
    // Always the whole text and uncompressed, so that the version can be found in it.
    const headers = { ...ask.headers, 'accept-encoding': 'identity' };
    delete headers['if-none-match'];
    delete headers['if-modified-since'];
    get(new URL(ask.url!, to), { headers }, r => {
      if (!swap || (path !== '/' && path !== '/sw.js')) {
        answer.writeHead(r.statusCode!, r.headers);
        r.pipe(answer);
        return;
      }
      const [old, fresh] = swap;
      r.setEncoding('utf8');
      let text = '';
      r.on('data', part => (text += part));
      r.on('end', () => {
        answer.writeHead(r.statusCode!, { 'content-type': r.headers['content-type']! });
        answer.end(text.replaceAll(old, fresh));
      });
    });
  });
  await new Promise<void>(done => server.listen(0, 'localhost', done));
  return {
    url: `http://localhost:${(server.address() as AddressInfo).port}/`,
    release: (from, fresh) => {
      swap = [from, fresh];
    },
    shut: () =>
      new Promise<void>(done => {
        server.close(() => done());
        server.closeAllConnections();
      }),
  };
}

/** The part of the running game that the tests compare. */
export function look(page: Page) {
  return page.evaluate(() => {
    const { sim, ui } = window.zifiri!;
    const { tick, day, player: p, seed } = sim!.s;
    return { tick, day, seed, x: Math.round(p.x), y: Math.round(p.y), mode: p.mode, screen: ui.current };
  });
}

export async function running(page: Page): Promise<void> {
  await page.waitForFunction(() => Boolean(window.zifiri?.sim) && window.zifiri!.ui.current === null);
}

/** Presses the first button with this text, with a finger where there are fingers. */
export async function press(page: Page, text: string, touch: boolean): Promise<void> {
  const button = page.getByRole('button', { name: text }).first();
  await (touch ? button.tap() : button.click());
}

/** Different colours in the picture of the world. A blank or broken one has only a few. */
export function colours(page: Page): Promise<number> {
  return page.evaluate(() => {
    const c = document.querySelector<HTMLCanvasElement>('canvas#game')!;
    const { data } = c.getContext('2d')!.getImageData(0, 0, c.width, c.height);
    return new Set(new Uint32Array(data.buffer)).size;
  });
}

/** Fingers on the glass. Playwright itself can only tap. */
class Thumbs {
  private readonly cdp: CDPSession;
  private readonly page: Page;

  constructor(page: Page, cdp: CDPSession) {
    this.page = page;
    this.cdp = cdp;
  }

  /** Both sticks at once: walk one way, aim the other. */
  async push(walk: number, aim: number, ms: number): Promise<void> {
    const { width: w, height: h } = this.page.viewportSize()!;
    const at = [
      { x: w * 0.24, y: h * 0.82, id: 1, angle: walk },
      { x: w * 0.76, y: h * 0.82, id: 2, angle: aim },
    ];
    const points = (far: number) =>
      at.map(p => ({ x: p.x + Math.cos(p.angle) * far, y: p.y + Math.sin(p.angle) * far, id: p.id }));
    await this.cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: points(0) });
    for (const far of [15, 30, 46])
      await this.cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: points(far) });
    await this.page.waitForTimeout(ms);
    await this.cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  }
}

const WAYS = ['w', 'd', 's', 'a'] as const;

/** One second with keyboard and mouse: a few steps, a look around, a blow, now and then something else. */
async function typed(page: Page, k: number): Promise<void> {
  const { width: w, height: h } = page.viewportSize()!;
  const [one, two] = [WAYS[k % 4], WAYS[(k + (k >> 2)) % 4]];
  await page.mouse.move(w / 2 + Math.cos(k) * w * 0.3, h / 2 + Math.sin(k) * h * 0.3, { steps: 4 });
  if (k % 3 === 0) await page.keyboard.down('Shift');
  await page.keyboard.down(one);
  await page.keyboard.down(two);
  await page.waitForTimeout(500);
  await page.mouse.down();
  await page.waitForTimeout(200);
  await page.mouse.up();
  await page.keyboard.up(one);
  await page.keyboard.up(two);
  await page.keyboard.up('Shift');
  if (k % 4 === 1) await page.keyboard.press('e');
  if (k % 5 === 2) await page.keyboard.press('f');
  if (k % 7 === 3) await page.keyboard.press('z');
  if (k % 9 === 4) await page.keyboard.press(' ');
}

/**
 * Plays for some seconds without any skill, and tells how far the player got from where he stood. He is kept alive:
 * this is about errors, not about winning.
 */
export async function play(page: Page, seconds: number, touch: boolean): Promise<number> {
  const start = await look(page);
  let far = 0;
  const thumbs = touch ? new Thumbs(page, await page.context().newCDPSession(page)) : null;
  const end = Date.now() + seconds * 1000;
  for (let k = 0; Date.now() < end; k++) {
    if (thumbs) await thumbs.push(k * 0.9, k * 1.7, 700);
    else await typed(page, k);
    await page.evaluate(() => Object.assign(window.zifiri!.sim!.s.player, { hp: 100, infection: 0 }));
    const { x, y, screen } = await look(page);
    far = Math.max(far, Math.hypot(x - start.x, y - start.y));
    // A note, a cupboard or a question may have opened.
    if (screen !== null) await page.keyboard.press('Escape');
  }
  await expect
    .poll(async () => {
      const { screen } = await look(page);
      if (screen !== null) await page.keyboard.press('Escape');
      return screen;
    })
    .toBeNull();
  return far;
}
