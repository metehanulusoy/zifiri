/**
 * The game's icon, drawn on a grid of 32: a mountain street in the dark, one window still lit, and somebody who
 * has seen it. Writes every size into public/, the picture that link previews show and the name for the boot screen.
 *   node tools/icons.ts
 */
import { writeFileSync } from 'node:fs';
import { GAME } from '../src/data/game.ts';
import { logo, logoLayout } from '../src/ui/art/logo.ts';
import { ink, Paint } from '../src/ui/art/paint.ts';
import { encodePng } from './lib/png.ts';
import { SOCIAL, socialPicture } from './lib/social.ts';

type Line = readonly (readonly [number, number])[];

/** Reaches past the 32 columns, because some icons show more of the scene around it. */
const RIDGE: Line = [
  [-8, 14],
  [-3, 11],
  [5, 3],
  [8, 6],
  [10, 5],
  [17, 12],
  [23, 9],
  [28, 4],
  [34, 9],
  [40, 7],
];

/** First and last column of the figure, row by row from 14 down. The last row goes on to the lower edge. */
// prettier-ignore
const FIGURE: Line = [
  [4, 8], [3, 9], [2, 10], [2, 10], [2, 10], [2, 10], [2, 10], [2, 10], [3, 10], [3, 9], [2, 10], [-9, 11], [-9, 12], [-9, 13],
];

function ridge(x: number): number {
  for (let i = 1; i < RIDGE.length; i++) {
    const [x0, y0] = RIDGE[i - 1];
    const [x1, y1] = RIDGE[i];
    if (x <= x1) return Math.round(y0 + ((y1 - y0) * (x - x0)) / (x1 - x0));
  }
  return RIDGE[RIDGE.length - 1][1];
}

/** The scene on n x n dots, with the grid of 32 in the middle. */
function scene(n: number): Paint {
  const p = new Paint(n, n);
  const o = Math.floor((n - 32) / 2);
  const end = n - o;
  const box = (x: number, y: number, w: number, h: number, c: number): void => p.rect(x + o, y + o, w, h, c);
  const dot = (x: number, y: number, c: number): void => p.dot(x + o, y + o, c);

  p.rect(0, 0, n, n, ink('navy', 0.62));
  box(-o, 3, n, n, ink('navy', 0.8));
  box(-o, 7, n, n, ink('navy', 1.05));
  for (let x = -o; x < end; x++) {
    const top = ridge(x);
    box(x, top, 1, n, ink('navy', 0.46));
    // The side that turns away from the west keeps a little of the sky.
    if (ridge(x + 1) > top || ridge(x + 2) > top + 1) box(x, top, 1, 3 + (x & 1), ink('navy', 0.6));
  }
  box(-o, 26, n, n, ink('coal', 1.05));
  box(-o, 26, n, 1, ink('soot'));

  // The house: chimney, roof, wall, window.
  box(25, 5, 3, 7, ink('brick2', 0.6));
  box(25, 5, 3, 1, ink('tile', 0.8));
  for (let y = 0; y < 8; y++) {
    box(19 - y, 7 + y, y * 2 + 3, 1, ink('brick2', y & 1 ? 0.78 : 0.95));
    dot(19 - y, 7 + y, ink('tile', 1.1));
  }
  box(13, 15, 15, 11, ink('tile2', 0.75));
  box(13, 15, 15, 1, ink('ink', 0.7));
  for (let y = 16; y < 26; y++)
    for (let x = 13; x < 28; x++) {
      const d = Math.max(Math.abs(x - 20), Math.abs(y - 20)) - 4;
      if (d <= 1 || (d === 2 && y & 1)) dot(x, y, ink('tile'));
    }
  box(16, 16, 9, 9, ink('umber', 0.8));
  box(17, 17, 7, 7, ink('gold'));
  box(18, 18, 5, 5, ink('lamp'));
  box(20, 17, 1, 7, ink('umber', 0.8));
  box(17, 20, 7, 1, ink('umber', 0.8));

  // Its light on the street, weaker with every step.
  for (let y = 27; y < end; y++) {
    const k = y - 27;
    const from = Math.round(16 - k);
    const to = Math.round(24 + k * 0.4);
    for (let x = from; x <= to; x++) {
      const rim = Math.min(x - from, to - x) < 1 + (k >> 1);
      dot(x, y, rim ? ink('tile2', 0.95) : k < 2 ? ink('oak', 0.95) : ink('tile', 0.95));
    }
  }

  // Somebody, with the light along one side.
  for (let y = 14; y < end; y++) {
    const [from, to] = FIGURE[Math.min(y - 14, FIGURE.length - 1)];
    box(from, y, to - from + 1, 1, ink('ink', 0.5));
    dot(to, y, ink('tile', 0.95));
  }
  box(4, 18, 2, 2, ink('acid'));
  box(8, 18, 2, 2, ink('acid'));
  return p;
}

interface Icon {
  file: string;
  /** Dots of the scene, and pixels per dot. */
  dots: number;
  scale: number;
  /** Steps cut out of the corners. Icons that a phone cuts into its own shape stay square. */
  round: number;
}

const ICONS: readonly Icon[] = [
  { file: 'favicon.png', dots: 32, scale: 1, round: 2 },
  { file: 'icon-192.png', dots: 32, scale: 6, round: 3 },
  { file: 'icon-512.png', dots: 32, scale: 16, round: 3 },
  { file: 'icon-maskable-192.png', dots: 32, scale: 6, round: 0 },
  { file: 'icon-maskable-512.png', dots: 32, scale: 16, round: 0 },
  { file: 'apple-touch-icon.png', dots: 36, scale: 5, round: 0 },
];

/** The name four times, one more bulb burning in each. The boot screen moves them past as it gets on. */
function bootNames(): Paint {
  const cable = 14;
  const { w, h } = logoLayout(GAME.title, 2, cable);
  const p = new Paint(w, h * 4);
  for (let n = 0; n < 4; n++) p.stamp(logo(GAME.title, 2, cable, [n > 0, n > 1, n > 2]), 0, n * h);
  return p;
}

function write(file: string, width: number, png: Buffer): void {
  writeFileSync(new URL(`../public/${file}`, import.meta.url), png);
  console.log(`${file.padEnd(24)} ${width} px, ${png.length} bytes`);
}

for (const { file, dots, scale, round } of ICONS) {
  const p = scene(dots);
  p.steps(0, 0, dots, dots, round);
  write(file, dots * scale, encodePng(p.px, dots, dots, scale, round > 0));
}
const names = bootNames();
write('boot.png', names.w, encodePng(names.px, names.w, names.h, 1, true));
write('social.png', SOCIAL.w * SOCIAL.scale, encodePng(socialPicture(), SOCIAL.w, SOCIAL.h, SOCIAL.scale));
