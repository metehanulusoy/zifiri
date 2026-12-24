import { hash2f } from '../../core/rng.ts';
import type { Color } from '../../data/palette.ts';
import { cloud, ink, tones, type Paint } from './paint.ts';

/** Sailcloth: threads over and under, a little faded in the middle of the folds. */
export function cloth(p: Paint, x: number, y: number, w: number, h: number, c: Color, seed = 1): void {
  p.tone(x, y, w, h, tones(c, 0.7, 1.06), (i, j) => {
    const thread = ((i >> 1) + (j >> 1)) & 1 ? 0.12 : -0.04;
    return 0.25 + cloud(i / 21, j / 27, seed) * 0.6 + thread;
  });
}

/** Leather with a lit upper edge and a dark lower one. */
export function leather(p: Paint, x: number, y: number, w: number, h: number, c: Color = 'bark', seed = 2): void {
  p.tone(x, y, w, h, tones(c, 0.78, 1.12), (i, j) => 0.2 + cloud(i / 7, j / 7, seed) * 0.7);
  p.rect(x, y, w, 1, ink(c, 1.3));
  p.rect(x, y + h - 1, w, 1, ink(c, 0.6));
}

/** Boards with grain, laid along x or y. */
export function boards(
  p: Paint,
  x: number,
  y: number,
  w: number,
  h: number,
  c: Color,
  size: number,
  alongX = true,
  seed = 3,
): void {
  const list = tones(c, 0.72, 1.04);
  p.tone(x, y, w, h, list, (i, j) => {
    const a = alongX ? i - x : j - y;
    const b = alongX ? j - y : i - x;
    const board = Math.floor(b / size);
    const shift = hash2f(board, 1, seed);
    const grain = cloud(a / 26 + shift * 40, (b % size) / 1.7 + board * 9, seed);
    return 0.12 + shift * 0.3 + grain * 0.55;
  });
  const gap = ink(c, 0.52);
  const lit = ink(c, 1.16);
  for (let b = 0; b < (alongX ? h : w); b += size) {
    if (alongX) {
      p.rect(x, y + b, w, 1, gap);
      if (b + 1 < h) p.rect(x, y + b + 1, w, 1, lit);
    } else {
      p.rect(x + b, y, 1, h, gap);
      if (b + 1 < w) p.rect(x + b + 1, y, 1, h, lit);
    }
  }
}

/** Paper that has been in a pocket: slightly uneven, darker towards the edges. */
export function paper(p: Paint, x: number, y: number, w: number, h: number, c: Color = 'bone', seed = 4): void {
  p.tone(x, y, w, h, tones(c, 0.9, 1.02), (i, j) => {
    const edge = Math.min(i - x, j - y, x + w - 1 - i, y + h - 1 - j);
    return 0.55 + cloud(i / 30, j / 24, seed) * 0.55 - (edge < 5 ? (5 - edge) * 0.13 : 0);
  });
  p.speck(x, y, w, h, ink(c, 0.86), 0.006, seed);
}

/** Painted sheet metal: enamel with a rolled rim, chipped where it was knocked. */
export function enamel(p: Paint, x: number, y: number, w: number, h: number, c: Color, seed = 5): void {
  p.tone(x, y, w, h, tones(c, 0.9, 1.03), (i, j) => 0.45 + cloud(i / 34, j / 30, seed) * 0.6);
  p.rect(x, y, w, 2, ink(c, 1.1));
  p.rect(x, y, 2, h, ink(c, 1.06));
  p.rect(x, y + h - 2, w, 2, ink(c, 0.7));
  p.rect(x + w - 2, y, 2, h, ink(c, 0.76));
  const chips = Math.round((w + h) / 46);
  for (let k = 0; k < chips; k++) {
    const side = Math.floor(hash2f(k, 1, seed) * 4);
    const t = hash2f(k, 2, seed);
    const cx = side === 0 ? x + 2 : side === 1 ? x + w - 3 : Math.round(x + 6 + t * (w - 12));
    const cy = side === 2 ? y + 2 : side === 3 ? y + h - 3 : Math.round(y + 6 + t * (h - 12));
    chip(p, cx, cy, 2 + hash2f(k, 3, seed) * 3.2, c, seed + k);
  }
}

function chip(p: Paint, cx: number, cy: number, r: number, c: Color, seed: number): void {
  const n = Math.ceil(r) + 1;
  for (let j = -n; j <= n; j++)
    for (let i = -n; i <= n; i++) {
      if (p.at(cx + i, cy + j) === 0) continue;
      const d = Math.sqrt(i * i + j * j) + (hash2f(i + 40, j + 40, seed) - 0.5) * 1.6;
      if (d <= r * 0.55) p.dot(cx + i, cy + j, ink('iron', 0.8 + hash2f(i, j, seed) * 0.3));
      else if (d <= r) p.dot(cx + i, cy + j, d > r - 0.8 ? ink(c, 0.72) : ink('tile2', 1.05));
    }
}

/** Cork with darker and lighter crumbs. */
export function cork(p: Paint, x: number, y: number, w: number, h: number, seed = 6): void {
  p.tone(x, y, w, h, tones('oak', 0.72, 0.96), (i, j) => cloud(i / 3.2, j / 3.2, seed));
  p.speck(x, y, w, h, ink('bark', 0.9), 0.045, seed + 1);
  p.speck(x, y, w, h, ink('sand', 1), 0.05, seed + 2);
}

/** Felt or rubbed blackboard: one dull tone with a breath of another. */
export function plain(p: Paint, x: number, y: number, w: number, h: number, c: Color, seed = 7, span = 0.12): void {
  p.tone(x, y, w, h, tones(c, 1 - span, 1 + span), (i, j) => cloud(i / 18, j / 14, seed));
}

/** A crease through folded paper: light on one side, dark on the other, worn open here and there. */
export function crease(p: Paint, x: number, y: number, len: number, down: boolean, c: Color, seed = 8): void {
  for (let i = 0; i < len; i++) {
    const n = cloud(i / 9, 1, seed);
    const [a, b] = down ? [x, y + i] : [x + i, y];
    if (p.at(a, b) === 0) continue;
    if (n > 0.18) p.dot(a, b, ink(c, n > 0.82 ? 0.72 : 0.84));
    if (n > 0.3) p.dot(down ? a + 1 : a, down ? b : b + 1, ink(c, 1.06));
    if (n > 0.55) p.dot(down ? a - 1 : a, down ? b : b - 1, ink(c, 0.93));
  }
}

export function screw(p: Paint, cx: number, cy: number, turn = 0): void {
  p.disc(cx, cy, 2.3, ink('ink'));
  p.disc(cx, cy, 1.5, ink('ash'));
  p.dot(cx - 1, cy - 1, ink('bone'));
  if (turn % 2 === 0) p.line(cx - 1, cy + 1, cx + 1, cy - 1, ink('soot'));
  else p.line(cx - 1, cy, cx + 1, cy, ink('soot'));
}

export function rivet(p: Paint, cx: number, cy: number, c: Color = 'mustard'): void {
  p.disc(cx, cy, 2.2, ink('ink'));
  p.disc(cx, cy, 1.4, ink(c));
  p.dot(cx - 1, cy - 1, ink(c, 1.4));
  p.dot(cx + 1, cy + 1, ink(c, 0.6));
}

/** Round-headed pin with its hard little shadow. */
export function pin(p: Paint, cx: number, cy: number, c: Color): void {
  p.line(cx + 1, cy + 2, cx + 3, cy + 4, ink('ink'));
  p.disc(cx, cy, 2.6, ink('ink'));
  p.disc(cx, cy, 1.7, ink(c));
  p.dot(cx - 1, cy - 1, ink(c, 1.5));
}

/** Strip of brown paper tape, a little see-through at the ends. */
export function tape(p: Paint, x: number, y: number, w: number, h: number, c: Color = 'sand', seed = 9): void {
  p.tone(x, y, w, h, tones(c, 0.86, 1.02), (i, j) => cloud(i / 6, j / 3, seed));
  for (let j = 0; j < h; j++) {
    if (hash2f(0, j, seed) > 0.5) p.dot(x, y + j, 0);
    if (hash2f(1, j, seed) > 0.5) p.dot(x + w - 1, y + j, 0);
  }
}

/** The ring a tea glass leaves, broken and uneven. */
export function teaRing(p: Paint, cx: number, cy: number, r: number, seed = 10): void {
  const n = Math.ceil(r) + 2;
  for (let j = -n; j <= n; j++)
    for (let i = -n; i <= n; i++) {
      if (p.at(cx + i, cy + j) === 0) continue;
      const d = Math.sqrt(i * i + j * j);
      const wob = cloud((i + n) / 6, (j + n) / 6, seed);
      const band = Math.abs(d - r);
      if (band < 0.7 + wob * 1.4 && hash2f(i + 60, j + 60, seed) < 0.55 + wob * 0.5)
        p.dot(cx + i, cy + j, ink('sand', band < 0.8 ? 0.82 : 0.95));
      else if (d < r - 1 && hash2f(i + 9, j + 31, seed) < (wob - 0.3) * 0.5)
        p.dot(cx + i, cy + j, ink('sand', 1.04));
    }
  // One drop beside it.
  p.disc(cx + Math.round(r) + 5, cy + Math.round(r * 0.6), 1.4, ink('sand', 0.86));
}
