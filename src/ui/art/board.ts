import { hash2f } from '../../core/rng.ts';
import type { AchievementId } from '../../data/achievements.ts';
import { ACH_ICONS } from '../../data/ach-icons.ts';
import { BASE, type Color } from '../../data/palette.ts';
import { ICON, parseIcon } from '../icons/pix.ts';
import { boards, cork, paper, pin, plain, tape } from './materials.ts';
import { ink, type Paint } from './paint.ts';
import type { Painter } from './panel.ts';

/** Frame of planed wood, mitred in the corners, with a lit inner edge. */
function frame(p: Paint, w: number, h: number, c: Color, t: number, seed: number): void {
  boards(p, 0, 0, w, t, c, t, true, seed);
  boards(p, 0, h - t, w, t, c, t, true, seed + 1);
  boards(p, 0, 0, t, h, c, t, false, seed + 2);
  boards(p, w - t, 0, t, h, c, t, false, seed + 3);
  for (let i = 0; i < t; i++) {
    p.dot(i, i, ink(c, 0.5));
    p.dot(w - 1 - i, i, ink(c, 0.5));
    p.dot(i, h - 1 - i, ink(c, 0.5));
    p.dot(w - 1 - i, h - 1 - i, ink(c, 0.5));
  }
  p.frame(0, 0, w, h, ink('ink'));
  p.frame(t - 1, t - 1, w - t * 2 + 2, h - t * 2 + 2, ink('ink'));
  p.rect(t, t, w - t * 2, 2, ink('bark', 0.7));
  p.rect(t, t, 2, h - t * 2, ink('bark', 0.8));
}

/** The board in front of the town hall, with the holes of all the notices that hung here before. */
export const noticeBoard: Painter = (p, w, h) => {
  cork(p, 0, 0, w, h, 181);
  for (let k = 0; k < (w * h) / 900; k++) {
    const x = 12 + Math.floor(hash2f(k, 1, 182) * (w - 24));
    const y = 12 + Math.floor(hash2f(k, 2, 182) * (h - 24));
    p.dot(x, y, ink('umber'));
    p.dot(x + 1, y + 1, ink('sand'));
  }
  frame(p, w, h, 'bark', 8, 183);
};

/** A sheet on the board: its shadow, a slightly uneven lower edge, and what holds it. */
export function notice(c: Color, seed: number, held: 'pin' | 'pins' | 'tape', squared = false): Painter {
  return (p, w, h) => {
    const [sw, sh] = [w - 2, h - 5];
    paper(p, 0, 3, sw, sh, c, seed);
    if (squared) {
      const line = ink(c, 0.9);
      for (let y = 3 + 8; y < sh; y += 8) p.rect(1, y, sw - 2, 1, line);
      for (let x = 8; x < sw - 1; x += 8) p.rect(x, 4, 1, sh - 2, line);
    }
    p.tear('bottom', 0, sw, h - 2, 2, seed);
    p.cast(2, 2, ink('ink'));
    const mid = Math.floor(sw / 2);
    if (held === 'tape') tape(p, mid - 14, 0, 28, 8, 'sand', seed);
    else if (held === 'pins') {
      pin(p, 9, 6, 'red');
      pin(p, sw - 10, 6, 'signblue');
    } else pin(p, mid, 5, seed % 2 ? 'red' : 'signgreen');
  };
}

/** Key cabinet of the station: a shallow wooden case lined with green felt. */
export const cabinet: Painter = (p, w, h) => {
  plain(p, 0, 0, w, h, 'pine1', 191, 0.14);
  p.speck(0, 0, w, h, ink('pine2', 0.9), 0.05, 192);
  frame(p, w, h, 'wood', 9, 193);
  // Lock plate and hinges, so that it reads as a case with a door.
  for (const y of [Math.round(h * 0.2), Math.round(h * 0.8)]) {
    p.rect(1, y - 6, 5, 12, ink('ink'));
    p.rect(2, y - 5, 3, 10, ink('mustard'));
    p.rect(2, y - 5, 1, 10, ink('gold'));
  }
  const c = Math.round(h / 2);
  p.rect(w - 7, c - 7, 6, 14, ink('ink'));
  p.rect(w - 6, c - 6, 4, 12, ink('mustard'));
  p.rect(w - 5, c - 2, 2, 5, ink('ink'));
};

export const TAG_W = 22;
export const TAG_H = 32;

/** One hook of the cabinet: with its tag when it was earned, bare otherwise. */
export function hook(id: AchievementId, earned: boolean): Painter {
  return p => {
    const c = Math.floor(TAG_W / 2);
    if (earned) {
      p.line(c, 3, c - 4, 10, ink('sand'));
      p.line(c, 3, c + 4, 10, ink('sand'));
      paper(p, 1, 9, TAG_W - 2, TAG_H - 10, 'bone', 7);
      p.rect(1, 9, 3, 1, 0);
      p.rect(1, 9, 1, 3, 0);
      p.rect(TAG_W - 4, 9, 3, 1, 0);
      p.rect(TAG_W - 2, 9, 1, 3, 0);
      p.rect(1, TAG_H - 2, TAG_W - 2, 1, ink('sand'));
      drawArt(p, ACH_ICONS[id], c - ICON / 2, 13);
    } else {
      // The outline of the tag that is missing, worn into the felt.
      for (let y = 9; y < TAG_H - 1; y++)
        for (let x = 1; x < TAG_W - 1; x++) {
          const edge = x === 1 || y === 9 || x === TAG_W - 2 || y === TAG_H - 2;
          if (edge && (x + y) % 3 !== 0) p.dot(x, y, ink('pine3', 0.9));
        }
    }
    p.rect(c - 1, 0, 3, 4, ink('ink'));
    p.rect(c - 1, 0, 2, 2, ink('gold'));
    p.dot(c - 1, 3, ink('mustard'));
    p.dot(c, 3, ink('mustard'));
    if (earned) p.outline(ink('ink'));
  };
}

/** A snapshot of the dog, as large as the passport photographs of everybody else. */
export const dogPhoto: Painter = (p, w, h) => {
  p.rect(0, 0, w, h, ink('snow'));
  plain(p, 2, 2, w - 4, h - 8, 'mint', 195, 0.1);
  drawArt(p, ACH_ICONS.dog, Math.floor((w - ICON) / 2), Math.floor((h - 6 - ICON) / 2) + 1);
  p.frame(0, 0, w, h, ink('ink'));
};

/** Puts typed art on a picture without the dark border, for things that are printed. */
function drawArt(p: Paint, art: string, x: number, y: number): void {
  const { colors } = parseIcon(art);
  colors.forEach((c, i) => {
    if (c && c in BASE) p.dot(x + (i % ICON), y + Math.floor(i / ICON), ink(c));
  });
}
