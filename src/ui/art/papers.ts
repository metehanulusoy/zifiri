import { hash2f } from '../../core/rng.ts';
import type { Color } from '../../data/palette.ts';
import { boards, enamel, leather, paper, plain, rivet, screw, teaRing } from './materials.ts';
import { ink, type Paint } from './paint.ts';
import type { Painter } from './panel.ts';
import { border } from './satchel.ts';

/** Family album: cloth cover, black card pages and the two rings that hold them. */
export const album: Painter = (p, w, h) => {
  leather(p, 0, 0, w, h, 'brick2', 41);
  p.seam(2, 2, w - 4, h - 4, ink('mustard', 0.9), ink('brick2', 0.6));
  plain(p, 6, 6, w - 12, h - 12, 'coal', 42, 0.14);
  p.frame(6, 6, w - 12, h - 12, ink('ink'));
  p.rect(7, 7, w - 14, 1, ink('soot'));
  // The edges of the pages below.
  for (const k of [1, 3]) p.rect(8, h - 7 - k, w - 16, 1, ink(k === 1 ? 'iron' : 'soot'));
  p.steps(0, 0, w, h, 3);
  border(p);
};

/** White rim of a photograph and the paper corners it is held by. */
export const mount: Painter = (p, w, h) => {
  p.rect(0, 0, w, h, ink('ink'));
  p.rect(1, 1, w - 2, h - 2, ink('bone'));
  p.rect(1, 1, w - 2, 1, ink('snow'));
  p.rect(1, h - 2, w - 2, 1, ink('ash'));
  corners(p, w, h);
};

/** Only the corners: a photograph was meant to go here. */
export const emptyMount: Painter = (p, w, h) => {
  p.dash(3, 2, w - 4, 2, ink('iron'), 2, 3);
  p.dash(3, h - 3, w - 4, h - 3, ink('iron'), 2, 3);
  p.dash(2, 3, 2, h - 4, ink('iron'), 2, 3);
  p.dash(w - 3, 3, w - 3, h - 4, ink('iron'), 2, 3);
  corners(p, w, h);
};

function corners(p: Paint, w: number, h: number): void {
  const n = 10;
  for (let i = 0; i < n; i++) {
    const c = ink('oak', i === n - 1 ? 0.6 : 0.86 + (i % 2) * 0.05);
    for (let j = 0; j < n - i; j++) {
      p.dot(j, i, c);
      p.dot(w - 1 - j, i, c);
      p.dot(j, h - 1 - i, c);
      p.dot(w - 1 - j, h - 1 - i, c);
    }
  }
}

/** Form paper with a double frame and the round stamp of the watch. */
export const formPaper: Painter = (p, w, h) => {
  paper(p, 0, 3, w, h - 3, 'bone', 51);
  p.frame(6, 9, w - 12, h - 15, ink('jean', 0.95));
  p.frame(8, 11, w - 16, h - 19, ink('ash', 1.02));
  if (w > 240 && h > 240) bulbStamp(p, Math.round(w * 0.56), h - 31, 'brick');
  p.steps(0, 3, w, h - 3, 1);
  border(p);
  // Bulldog clip.
  const c = Math.round(w / 2);
  p.rect(c - 17, 0, 34, 9, ink('ink'));
  p.rect(c - 16, 1, 32, 7, ink('steel'));
  p.rect(c - 16, 1, 32, 1, ink('ash'));
  p.rect(c - 16, 7, 32, 1, ink('soot'));
  p.disc(c, 4, 2, ink('ink'));
};

/** Rubber stamp with a light bulb: patchy ink, a bit crooked, only decoration. */
export function bulbStamp(p: Paint, cx: number, cy: number, c: Color): void {
  const s = ink(c, 1.1);
  const dot = (x: number, y: number): void => {
    if (p.at(cx + x, cy + y) !== 0 && hash2f(x + 50, y + 50, 77) > 0.3) p.dot(cx + x, cy + y, s);
  };
  for (let j = -22; j <= 22; j++)
    for (let i = -22; i <= 22; i++) {
      const d = Math.sqrt(i * i + j * j);
      if (Math.abs(d - 20) < 0.9 || Math.abs(d - 16) < 0.5) dot(i, j);
      const y = j + 3;
      const b = Math.sqrt(i * i + y * y);
      if (Math.abs(b - 6.4) < 0.8 && y < 5) dot(i, j);
      if (j >= 4 && j <= 9 && Math.abs(i) <= 3 && (j % 2 === 0 || Math.abs(i) === 3)) dot(i, j);
      if (d > 9 && d < 14 && (i === 0 || j === 0 || Math.abs(i) === Math.abs(j)) && j < 6) dot(i, j);
    }
}

/** Sign that hangs on a shop door by a chain. */
export const doorSign: Painter = (p, w, h) => {
  const c = Math.round(w / 2);
  const top = 22;
  for (const side of [-1, 1]) {
    for (let i = 0; i < 40; i++) {
      const x = c + side * i;
      const y = 3 + Math.round((i * (top - 1)) / 40);
      if (i % 4 < 3) {
        p.dot(x, y, ink('ash'));
        p.dot(x, y + 1, ink('iron'));
      } else p.dot(x, y + 1, ink('ink'));
    }
  }
  p.disc(c, 3, 3, ink('ink'));
  p.disc(c, 3, 2, ink('mustard'));
  p.dot(c - 1, 2, ink('gold'));
  enamel(p, 0, top, w, h - top, 'signblue', 61);
  p.frame(4, top + 4, w - 8, h - top - 8, ink('snow', 0.94));
  p.frame(6, top + 6, w - 12, h - top - 12, ink('signblue', 0.7));
  p.steps(0, top, w, h - top, 2);
  for (let y = top; y < h; y++)
    for (const x of [0, 1, w - 2, w - 1]) if (p.at(x, y) !== 0 && (x === 0 || x === w - 1)) p.dot(x, y, ink('ink'));
  p.rect(2, top, w - 4, 1, ink('ink'));
  p.rect(2, h - 1, w - 4, 1, ink('ink'));
  for (const x of [c - 40, c + 40]) rivet(p, x, top + 3, 'ash');
};

/** The leaf of a wall calendar, torn off below, still hanging from its red block. */
export const calendarLeaf: Painter = (p, w, h) => {
  const head = 30;
  paper(p, 3, 8, w - 6, h - 8, 'bone', 71);
  p.tear('bottom', 3, w - 6, h, 9, 72);
  p.rect(3, 8, w - 6, head, ink('brick'));
  p.veil(3, 8, w - 6, 4, ink('brick2'), 0.5);
  p.rect(3, 8 + head, w - 6, 1, ink('brick2'));
  border(p);
  // Tin strip with two eyelets, and the nail.
  p.rect(0, 2, w, 9, ink('ink'));
  p.rect(1, 3, w - 2, 7, ink('steel'));
  p.rect(1, 3, w - 2, 1, ink('bone'));
  p.rect(1, 9, w - 2, 1, ink('soot'));
  for (let x = 6; x < w - 6; x += 12) p.rect(x, 5, 6, 3, ink('steel', 0.86));
  const c = Math.round(w / 2);
  p.disc(c, 3, 2.6, ink('ink'));
  p.disc(c, 2, 1.7, ink('ash'));
  p.dot(c - 1, 1, ink('snow'));
};

/** Felt board of a tea house with grooves for white letters, in a wooden frame. */
export const priceBoard: Painter = (p, w, h) => {
  boards(p, 0, 0, w, h, 'wood', 7, true, 81);
  p.rect(0, 0, w, 1, ink('peach'));
  const f = 7;
  plain(p, f, f, w - f * 2, h - f * 2, 'coal', 82, 0.1);
  for (let y = f + 3; y < h - f; y += 4) p.rect(f, y, w - f * 2, 1, ink('ink', 1.05));
  p.frame(f - 1, f - 1, w - f * 2 + 2, h - f * 2 + 2, ink('ink'));
  p.rect(f, h - f, w - f * 2, 1, ink('oak'));
  p.steps(0, 0, w, h, 2);
  border(p);
  for (const [x, y] of [
    [3, 3],
    [w - 4, 3],
    [3, h - 4],
    [w - 4, h - 4],
  ])
    screw(p, x, y, x);
};

/** Lined school paper with a red margin and the ring of a tea glass, `ring` pixels from the left. */
const schoolPaper = (p: Paint, w: number, h: number, ring: number): void => {
  paper(p, 0, 0, w, h, 'cream', 91);
  for (let y = 14; y < h - 6; y += 22) {
    p.disc(6, y, 2.4, ink('soot', 0.9));
    p.dot(5, y - 1, ink('ink'));
  }
  p.rect(16, 0, 1, h, ink('rose', 0.95));
  p.rect(18, 0, 1, h, ink('rose', 1.08));
  if (w > 150) teaRing(p, ring, 4, 17, 92);
  // One corner folded over.
  for (let i = 0; i < 13; i++) {
    p.rect(w - 13 + i, i, 13 - i, 1, 0);
    p.rect(w - 13, i, i, 1, ink('sand', 0.94));
    p.dot(w - 13 + i, i, ink('oak'));
  }
  border(p);
};

/**
 * The ring lies between title and button, where nothing is ever written; half of it was on the table. For the left
 * hand the button stands on the other side.
 */
export const pageRight: Painter = (p, w, h) => schoolPaper(p, w, h, w - 56);
export const pageLeft: Painter = (p, w, h) => schoolPaper(p, w, h, 70);

/** The town plan itself, unfolded: a sheet with the marks of three folds across and two down. */
export const townSheet: Painter = (p, w, h) => {
  paper(p, 0, 0, w, h, 'bone', 141);
  const across = [1, 2, 3].map(k => Math.round((w * k) / 4));
  const down = [1, 2].map(k => Math.round((h * k) / 3));
  // Every second panel lies a little away from the light.
  for (let j = 0; j < 3; j++)
    for (let i = 0; i < 4; i++) {
      if ((i + j) % 2 === 0) continue;
      const x = i === 0 ? 0 : across[i - 1];
      const y = j === 0 ? 0 : down[j - 1];
      p.veil(x, y, (across[i] ?? w) - x, (down[j] ?? h) - y, ink('bone', 0.93), 0.4);
    }
  for (const x of across) {
    p.rect(x, 0, 1, h, ink('bone', 0.86));
    p.rect(x + 1, 0, 1, h, ink('bone', 1.045));
  }
  for (const y of down) {
    p.rect(0, y, w, 1, ink('bone', 0.86));
    p.rect(0, y + 1, w, 1, ink('bone', 1.045));
  }
  // Worn through where two folds cross.
  for (const x of across)
    for (const y of down) {
      p.disc(x, y, 1.6, ink('sand'));
      p.dot(x, y, ink('umber'));
    }
  p.steps(0, 0, w, h, 1);
  border(p);
};
