import type { Color } from '../../data/palette.ts';
import { boards, enamel, screw } from './materials.ts';
import { ink, type Paint } from './paint.ts';
import type { Painter } from './panel.ts';

/** Direction sign: enamel with a white line inside and a point on one end, screwed to its post. */
export function signPlate(c: Color, seed: number, left = false): Painter {
  return (p, w, h) => {
    const mid = Math.floor(h / 2);
    enamel(p, 0, 0, w, h, c, seed);
    const line = ink('snow', 0.94);
    p.rect(3, 3, w - 3 - mid, 1, line);
    p.rect(3, h - 4, w - 3 - mid, 1, line);
    p.rect(3, 3, 1, h - 6, line);
    for (let j = 0; j < h; j++) {
      const d = Math.abs(j - (h - 1) / 2);
      const cut = Math.floor(d);
      p.rect(w - cut, j, cut, 1, 0);
      if (j >= 3 && j <= h - 4) p.rect(w - cut - 5, j, 2, 1, line);
    }
    p.outline(ink('ink'));
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (edge(p, i, j, w, h)) p.dot(i, j, ink('ink'));
    screw(p, 7, 7, seed);
    screw(p, 7, h - 8, seed + 1);
    if (left) mirror(p);
  };
}

function edge(p: Paint, i: number, j: number, w: number, h: number): boolean {
  if (p.at(i, j) === 0) return false;
  return i === 0 || j === 0 || i === w - 1 || j === h - 1 || p.at(i + 1, j) === 0;
}

function mirror(p: Paint): void {
  for (let j = 0; j < p.h; j++) p.px.subarray(j * p.w, (j + 1) * p.w).reverse();
}

/** The post the signs are screwed to, seen beside and between them. Two columns of signs need two. */
export const signPost =
  (columns: () => number): Painter =>
  (p, w, h) => {
    const n = columns();
    for (let i = 0; i < n; i++) {
      const x = 4 + Math.round((i * w) / n);
      boards(p, x + 1, 0, 11, h, 'bark', 11, false, 31 + i);
      p.rect(x, 0, 1, h, ink('ink'));
      p.rect(x + 12, 0, 1, h, ink('ink'));
      p.rect(x + 1, 0, 11, 1, ink('ink'));
      p.rect(x + 1, 1, 11, 1, ink('wood'));
    }
  };

/** Rectangular enamel plate with a rolled rim, for the one big button. */
export function bigPlate(c: Color, seed: number): Painter {
  return (p, w, h) => {
    enamel(p, 0, 0, w, h, c, seed);
    const line = ink('cream', 0.96);
    p.frame(4, 4, w - 8, h - 8, line);
    p.dot(4, 4, ink(c));
    p.dot(w - 5, 4, ink(c));
    p.dot(4, h - 5, ink(c));
    p.dot(w - 5, h - 5, ink(c));
    p.frame(0, 0, w, h, ink('ink'));
    p.steps(0, 0, w, h, 2);
    for (const [x, y] of [
      [1, 1],
      [w - 2, 1],
      [1, h - 2],
      [w - 2, h - 2],
    ])
      p.dot(x, y, ink('ink'));
  };
}

/**
 * The knife switch beside the big button: two copper jaws on a porcelain foot and a blade with a wooden
 * handle, open or closed.
 */
export function knifeSwitch(on: boolean): Painter {
  return p => {
    const c = Math.floor(p.w / 2);
    p.rect(3, 2, p.w - 6, p.h - 4, ink('bone'));
    p.rect(3, 2, p.w - 6, 1, ink('snow'));
    p.rect(3, p.h - 4, p.w - 6, 2, ink('ash'));
    p.rect(p.w - 4, 3, 1, p.h - 6, ink('ash'));
    p.steps(3, 2, p.w - 6, p.h - 4, 2);
    // Jaw above, hinge below.
    for (const y of [6, p.h - 12]) {
      p.rect(c - 5, y, 11, 6, ink('ink'));
      p.rect(c - 4, y + 1, 9, 4, ink('mustard'));
      p.rect(c - 4, y + 1, 9, 1, ink('gold'));
    }
    const hinge = p.h - 9;
    if (on) {
      p.rect(c - 2, 5, 5, hinge - 3, ink('ink'));
      p.rect(c - 1, 5, 3, hinge - 4, ink('tile'));
      p.rect(c - 1, 5, 1, hinge - 4, ink('coral'));
      p.rect(c - 4, 0, 9, 8, ink('ink'));
      p.rect(c - 3, 1, 7, 6, ink('brick'));
      p.rect(c - 3, 1, 7, 1, ink('rose'));
      p.dot(c - 8, 7, ink('lamp'));
      p.dot(c + 8, 5, ink('lamp'));
      p.dot(c - 7, 4, ink('gold'));
      p.dot(c + 7, 9, ink('gold'));
    } else {
      for (let i = 0; i <= hinge - 5; i++) {
        const x = c + Math.round(i * 0.62);
        p.rect(x - 2, hinge - i, 5, 1, ink('ink'));
        p.rect(x - 1, hinge - i, 3, 1, ink(i % 2 ? 'tile' : 'tile'));
        p.dot(x - 1, hinge - i, ink('coral'));
      }
      const ex = c + Math.round((hinge - 6) * 0.62);
      p.rect(ex - 4, 1, 9, 8, ink('ink'));
      p.rect(ex - 3, 2, 7, 6, ink('brick'));
      p.rect(ex - 3, 2, 7, 1, ink('rose'));
    }
    p.outline(ink('ink'));
  };
}
