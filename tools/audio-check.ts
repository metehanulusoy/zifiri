/**
 * Plays the whole sound engine into files in a real browser and measures it, because nobody can listen to
 * every change:
 *   node tools/audio-check.ts [folder for the pictures] [only this part: sounds, music, scenes, live]
 * Prints a table, draws spectrograms and ends with 1 when a limit is broken. Uses port 5192.
 */
import { mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium, type Page } from '@playwright/test';
import { createServer } from 'vite';
import type { Report } from '../lab/audio-render.ts';
import { savePng } from './lib/png.ts';

const PORT = 5192;
const [, , folder = 'test-results/audio', only = ''] = process.argv;
mkdirSync(folder, { recursive: true });

/** What must hold. Loudness is measured over the whole scene, in LUFS. */
const PEAK = -1;
const DIRECT = 1e-3;
const NODES = 420;
const RANGE: Record<string, readonly [number, number]> = {
  day: [-34, -21],
  night: [-30, -18],
  battle: [-16, -10],
  dawn: [-24, -16],
  game: [-24, -11],
};

let broken = 0;
function check(ok: boolean, text: string): void {
  if (ok) return;
  broken++;
  console.log(`  BROKEN: ${text}`);
}

// ---- Pictures ----------------------------------------------------------------------------------------

const SIZE = 1024;
const HALF = SIZE / 2;

function fft(re: Float32Array, im: Float32Array): void {
  for (let i = 1, j = 0; i < SIZE; i++) {
    let bit = SIZE >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }
  for (let len = 2; len <= SIZE; len <<= 1) {
    const step = (-2 * Math.PI) / len;
    for (let i = 0; i < SIZE; i += len)
      for (let k = 0; k < len / 2; k++) {
        const [c, s] = [Math.cos(step * k), Math.sin(step * k)];
        const [a, b] = [i + k, i + k + len / 2];
        const [x, y] = [re[b] * c - im[b] * s, re[b] * s + im[b] * c];
        re[b] = re[a] - x;
        im[b] = im[a] - y;
        re[a] += x;
        im[a] += y;
      }
  }
}

/** Dark blue over red to yellow, like glowing iron. */
function heat(v: number): number {
  const k = Math.min(1, Math.max(0, v));
  const r = Math.min(255, 510 * k);
  const g = Math.max(0, 440 * k - 185);
  const b = k < 0.35 ? 340 * k : Math.max(0, 180 * (1 - k) - 20);
  return ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0;
}

/** Time to the right, pitch upwards from 40 Hz to 12 kHz in octaves, 80 dB from black to yellow. */
function picture(file: string, reports: readonly Report[], width = 1400, height = 190): void {
  const total = reports.length * (height + 6);
  const px = new Uint32Array(width * total).fill(0xff000000);
  const re = new Float32Array(SIZE);
  const im = new Float32Array(SIZE);
  reports.forEach((r, n) => {
    const x = new Int16Array(new Uint8Array(Buffer.from(r.pcm, 'base64')).buffer);
    const top = n * (height + 6);
    for (let c = 0; c < width; c++) {
      const at = Math.floor((c / width) * (x.length - SIZE));
      for (let i = 0; i < SIZE; i++) {
        re[i] = ((x[at + i] ?? 0) / 32768) * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / SIZE));
        im[i] = 0;
      }
      fft(re, im);
      for (let y = 0; y < height; y++) {
        const hz = 40 * (12000 / 40) ** ((height - 1 - y) / height);
        const bin = Math.min(HALF - 1, Math.max(1, Math.round((hz * SIZE) / 24000)));
        const level = 20 * Math.log10(Math.hypot(re[bin], im[bin]) / HALF + 1e-6);
        px[(top + y) * width + c] = heat((level + 90) / 80);
      }
    }
  });
  savePng(file, px, width, total);
}

// ---- Tables ------------------------------------------------------------------------------------------

const n = (v: number, digits = 1, width = 7): string => v.toFixed(digits).padStart(width);

function line(r: Report): void {
  console.log(
    `${r.name.padEnd(14)}${n(r.seconds, 0, 4)} s${n(r.loud)}${n(r.most)}${n(r.peak)}${n(r.pressed)}${n(r.limited)}` +
      `${n(r.cost, 3)}${n(r.worst, 2)}${n(r.made, 0)}${n(r.alive, 0)}${n(r.started, 0)}${n(r.voices, 0)}${n(r.took / 1000)}`,
  );
  check(r.bad === 0, `${r.bad} values that are no numbers`);
  check(r.peak < PEAK, `peak ${r.peak.toFixed(2)} dBFS`);
  check(Math.abs(r.dc) < DIRECT, `direct current ${r.dc.toFixed(5)}`);
  check(r.alive < NODES, `${r.alive} nodes still alive`);
  const range = RANGE[r.name];
  if (range) check(r.loud > range[0] && r.loud < range[1], `loudness should lie in ${range.join(' to ')}`);
}

function head(title: string): void {
  console.log(
    `\n${title.padEnd(14)}   len   LUFS   most   peak  press  limit  ms/fr  worst   made  alive starts voices  took`,
  );
}

async function scenes(page: Page): Promise<void> {
  head('scenes');
  const all: Report[] = [];
  for (const [name, seconds, size] of [
    ['day', 60, 'large'],
    ['night', 60, 'large'],
    ['battle', 60, 'large'],
    ['battle', 60, 'small'],
    ['dawn', 45, 'large'],
    ['game', 90, 'large'],
  ] as const) {
    const r = await page.evaluate<Report>(`audioLab.renderScene('${name}', ${seconds}, '${size}')`);
    line(r);
    all.push(r);
  }
  picture(join(folder, 'scenes.png'), all);
}

async function music(page: Page): Promise<void> {
  head('music');
  const layers: Report[] = [];
  for (const name of ['menu', 'calm', 'tense', 'peak', 'dawn']) {
    const r = await page.evaluate<Report>(`audioLab.renderLayer('${name}', 60)`);
    line({ ...r, name: `m:${name}` });
    layers.push(r);
  }
  picture(join(folder, 'music.png'), layers);
  const stings: Report[] = [];
  for (const name of ["'wave'", "'red'", "'won'", "'death'", "'level'", "'quest'", "'award'", '0', '1', '2', '3']) {
    const r = await page.evaluate<Report>(`audioLab.renderSting(${name})`);
    line({ ...r, name: `s:${r.name}` });
    stings.push(r);
  }
  picture(join(folder, 'stings.png'), stings, 1400, 120);
}

async function sounds(page: Page): Promise<void> {
  const ids = await page.evaluate<string[]>('audioLab.SOUND_IDS');
  const rows = await page.evaluate<{ id: string; loud: number; peak: number; bad: number }[]>(
    '(async () => { const out = []; for (const id of audioLab.SOUND_IDS) out.push(await audioLab.renderSound(id)); return out; })()',
  );
  console.log(`\n${ids.length} sounds through the desk, loudest first (LUFS of the loudest 400 ms, peak dBFS)`);
  rows.sort((a, b) => b.loud - a.loud);
  for (let i = 0; i < rows.length; i += 5)
    console.log(
      rows
        .slice(i, i + 5)
        .map(r => `${r.id.padEnd(15)}${n(r.loud, 1, 6)}${n(r.peak, 1, 6)}`)
        .join('  '),
    );
  for (const r of rows) {
    check(r.bad === 0, `${r.id} has ${r.bad} values that are no numbers`);
    check(r.peak < PEAK, `${r.id} peaks at ${r.peak.toFixed(2)} dBFS`);
  }
}

async function live(page: Page): Promise<void> {
  const r = await page.evaluate<Record<string, number | string>>(`audioLab.live('battle', 12)`);
  console.log('\nbattle in real time', JSON.stringify(r));
  check(Number(r.started) > 100, 'nearly nothing was played');
  check(r.menu === 'menu' && r.after === 'menu', 'the menu did not come back');
}

// ---- Run ---------------------------------------------------------------------------------------------

const server = await createServer({
  // Others may edit files while this runs; a page that reloads itself cannot be measured.
  server: { port: PORT, strictPort: true, hmr: false, watch: null },
  cacheDir: join(tmpdir(), 'zifiri-audio-check'),
  logLevel: 'error',
});
await server.listen();
const browser = await chromium.launch({
  args: ['--autoplay-policy=no-user-gesture-required', '--js-flags=--expose-gc'],
});
try {
  const page = await browser.newPage();
  page.on('pageerror', e => check(false, `page error: ${e.message}`));
  page.on('console', m => {
    if (m.type() === 'error' || m.type() === 'warning') check(false, `console: ${m.text()}`);
  });
  await page.goto(`http://localhost:${PORT}/lab/audio.html`);
  await page.waitForFunction('window.audioLab !== undefined');
  for (const [name, part] of Object.entries({ sounds, music, scenes, live }))
    if (only === '' || only === name) await part(page);
} finally {
  await browser.close();
  await server.close();
}
console.log(broken === 0 ? '\nEverything holds.' : `\n${broken} limits broken.`);
process.exit(broken === 0 ? 0 : 1);
