/**
 * Plays the finished game from the menu to the second morning with one device only.
 *   node tools/play.ts [keys|pad|touch|all] [--speed 3] [--seed 1234] [--address https://…] [--engine webkit] [--out folder]
 * It looks into the game to decide what to do, but it acts through real events of the keyboard, the mouse, the pad
 * or the fingers. Prints what happened and leaves pictures of the evening and the morning.
 */
import { mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { chromium, devices, webkit, type BrowserContextOptions, type Page } from '@playwright/test';
import { pack, serve } from './lib/page.ts';
import type { Pilot } from './play/pilot.ts';
import type { Device } from './play/hands.ts';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    speed: { type: 'string', default: '3' },
    seed: { type: 'string', default: '1234' },
    address: { type: 'string', default: '' },
    engine: { type: 'string', default: 'chromium' },
    out: { type: 'string', default: join(tmpdir(), 'zifiri-play') },
    minutes: { type: 'string', default: '12' },
  },
});
const wanted = (positionals[0] ?? 'all') as Device | 'all';
const list: Device[] = wanted === 'all' ? ['keys', 'pad', 'touch'] : [wanted];
mkdirSync(values.out, { recursive: true });

const LOOKS: Record<Device, BrowserContextOptions> = {
  keys: { viewport: { width: 1280, height: 720 } },
  pad: { viewport: { width: 1280, height: 720 } },
  touch: { ...devices['Pixel 7 landscape'] },
};

const fakePad = (): void => {
  const button = (): { pressed: boolean; touched: boolean; value: number } => ({
    pressed: false,
    touched: false,
    value: 0,
  });
  const pad = {
    index: 0,
    id: 'Xbox Wireless Controller (STANDARD GAMEPAD)',
    connected: true,
    mapping: 'standard',
    timestamp: 0,
    axes: [0, 0, 0, 0],
    buttons: Array.from({ length: 17 }, button),
  };
  Object.assign(window, { pad });
  Object.defineProperty(navigator, 'getGamepads', { value: () => [pad] });
};

type Said = { notes: string[]; done: string; at: string; screen: string | null; device: string };
const ask = (page: Page): Promise<Said> =>
  page.evaluate(() => {
    const { pilot, zifiri } = window as unknown as {
      pilot: Pilot;
      zifiri: { ui: { current: string }; input: { device: string } };
    };
    return {
      notes: pilot.notes,
      done: pilot.done,
      at: pilot.place,
      screen: zifiri.ui.current,
      device: zifiri.input.device,
    };
  });

async function play(url: string, code: string, device: Device): Promise<boolean> {
  const browser = await (values.engine === 'webkit' ? webkit : chromium).launch();
  const context = await browser.newContext({
    ...LOOKS[device],
    locale: 'tr-TR',
    bypassCSP: true,
    serviceWorkers: 'block',
  });
  const page = await context.newPage();
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => m.type() === 'error' && errors.push(m.text()));
  await page.exposeFunction('realTap', (x: number, y: number) =>
    device === 'touch' ? page.touchscreen.tap(x, y) : page.mouse.click(x, y),
  );
  if (device === 'pad') await page.addInitScript(fakePad);
  await page.goto(`${url}?seed=${values.seed}&debug=1`);
  await page.addStyleTag({ content: '#debug { display: none !important }' });
  await page.waitForFunction('window.zifiri && window.zifiri.ui.current === "menu"');
  await page.addScriptTag({ content: code });
  await page.evaluate(`window.pilot = zifiriPilot.start('${device}', ${Number(values.speed)}), 0`);
  const from = Date.now();
  let seen = 0;
  let night = false;
  for (;;) {
    await page.waitForTimeout(500);
    const now = await ask(page);
    for (; seen < now.notes.length; seen++) {
      console.log(`${device}: ${now.notes[seen]}`);
      if (night || !now.notes[seen].includes('gece için')) continue;
      night = true;
      await page.screenshot({ path: join(values.out, `${device}-night.png`) });
    }
    const late = Date.now() - from > Number(values.minutes) * 60_000;
    if (!now.done && !late) continue;
    await page.screenshot({ path: join(values.out, `${device}-end.png`) });
    const well = now.done === 'day' && errors.length === 0;
    console.log(
      `${device}: ${well ? 'TAMAM' : 'OLMADI'} (${now.done || 'süre doldu'}), sayfa ${now.screen ?? 'yok'}, yer ${now.at}, ` +
        `oyunun gördüğü cihaz: ${now.device}, ${Math.round((Date.now() - from) / 1000)} saniye`,
    );
    for (const e of errors.slice(0, 5)) console.log(`${device}: hata: ${e}`);
    await browser.close();
    return well;
  }
}

const code = await pack('tools/play/page.ts', 'zifiriPilot', values.out);
const { url, stop } = values.address
  ? { url: values.address, stop: () => Promise.resolve() }
  : await serve(values.out, 5195);
const results = await Promise.all(list.map(d => play(url, code, d)));
await stop();
process.exit(results.every(Boolean) ? 0 : 1);
