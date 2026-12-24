import { cloud, ink, tones, type Paint } from './paint.ts';
import type { Painter } from './panel.ts';

const BAND = 13;

/** The peddler's cloth, spread out on the ground: linen with a woven band at both ends and a fringe. */
export const spread: Painter = (p, w, h) => {
  // Text stands on it, so the folds stay faint.
  p.tone(4, 0, w - 8, h, tones('bone', 0.88, 1.03), (x, y) => {
    const thread = ((x >> 1) + (y >> 1)) & 1 ? 0.06 : -0.04;
    return 0.4 + cloud(x / 26, y / 32, 151) * 0.5 + thread;
  });
  for (const x of [4, w - 4 - BAND]) band(p, x, h);
  // Fringe: every thread hangs a little differently.
  for (let y = 0; y < h; y++) {
    if (y % 3 === 2) continue;
    const n = 2 + ((y * 7) % 3);
    p.rect(4 - n, y, n, 1, ink(y % 3 === 0 ? 'bone' : 'sand'));
    p.rect(w - 4, y, n, 1, ink(y % 3 === 0 ? 'bone' : 'sand', 0.9));
  }
  p.rect(4, 0, w - 8, 1, ink('ink'));
  p.rect(4, h - 1, w - 8, 1, ink('ink'));
};

/** Woven stripe with a row of diamonds, the pattern every house here had on the floor. */
function band(p: Paint, x: number, h: number): void {
  p.rect(x, 0, BAND, h, ink('brick2'));
  for (const k of [0, BAND - 1]) p.rect(x + k, 0, 1, h, ink('ink'));
  for (const k of [1, BAND - 2])
    for (let y = 0; y < h; y++) p.dot(x + k, y, ink((y >> 1) & 1 ? 'mustard' : 'brick'));
  const mid = x + (BAND - 1) / 2;
  const step = 12;
  const off = Math.floor(((h % step) + step) / 2);
  for (let y = -step; y < h + step; y += step)
    for (let j = -4; j <= 4; j++) {
      const half = 4 - Math.abs(j);
      const yy = y + off + j;
      p.rect(mid - half, yy, half * 2 + 1, 1, ink('mustard'));
      if (half > 1) p.rect(mid - half + 2, yy, half * 2 - 3, 1, ink('navy'));
      if (half > 3) p.dot(mid, yy, ink('bone'));
    }
}

export const SCALES_W = 98;
export const SCALES_H = 62;

/**
 * Brass scales. `tilt` runs from -1, the left pan on the ground, to 1, the right one. The weights show
 * roughly how much lies in each pan.
 */
export function scales(p: Paint, tilt: number, left: number, right: number): void {
  const cx = Math.floor(SCALES_W / 2);
  const top = 10;
  p.rect(cx - 13, SCALES_H - 5, 27, 5, ink('ink'));
  p.rect(cx - 12, SCALES_H - 4, 25, 3, ink('wood'));
  p.rect(cx - 12, SCALES_H - 4, 25, 1, ink('oak'));
  p.rect(cx - 2, top - 4, 5, SCALES_H - top - 1, ink('ink'));
  p.rect(cx - 1, top - 3, 3, SCALES_H - top - 2, ink('mustard'));
  p.rect(cx - 1, top - 3, 1, SCALES_H - top - 2, ink('gold'));
  const a = tilt * 0.3;
  const arm = 34;
  const [dx, dy] = [Math.cos(a) * arm, Math.sin(a) * arm];
  for (const k of [-1, 0, 1, 2])
    p.line(
      cx - dx,
      top - dy + k,
      cx + dx,
      top + dy + k,
      ink(k === -1 || k === 2 ? 'ink' : k === 0 ? 'gold' : 'mustard'),
    );
  p.disc(cx, top, 3, ink('ink'));
  p.disc(cx, top, 2, ink('gold'));
  pan(p, Math.round(cx - dx), Math.round(top - dy), left);
  pan(p, Math.round(cx + dx), Math.round(top + dy), right);
}

function pan(p: Paint, x: number, y: number, load: number): void {
  const drop = 27;
  for (const s of [-1, 1]) p.line(x, y + 2, x + s * 12, y + drop, ink('steel'));
  // A heap of little weights, three rows at most.
  const n = load <= 0 ? 0 : Math.min(6, 1 + Math.floor(Math.sqrt(load) / 1.6));
  const place = [
    [-3, 0],
    [3, 0],
    [-8, 0],
    [8, 0],
    [0, 5],
    [-5, 5],
  ];
  for (let k = 0; k < n; k++) {
    const [ox, oy] = place[k];
    const bx = x + ox;
    const by = y + drop - oy;
    p.rect(bx - 3, by - 5, 6, 5, ink('ink'));
    p.rect(bx - 2, by - 4, 4, 4, ink('iron'));
    p.rect(bx - 2, by - 4, 1, 4, ink('ash'));
  }
  p.rect(x - 14, y + drop, 29, 2, ink('ink'));
  p.rect(x - 13, y + drop, 27, 1, ink('gold'));
  p.rect(x - 11, y + drop + 1, 23, 2, ink('ink'));
  p.rect(x - 11, y + drop + 1, 23, 1, ink('mustard'));
  p.rect(x - 7, y + drop + 2, 15, 2, ink('ink'));
  p.rect(x - 7, y + drop + 2, 15, 1, ink('mustard', 0.8));
}
