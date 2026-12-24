import { hash2f } from '../../core/rng.ts';
import { bayer, cloud, ink, Paint } from './paint.ts';

/** Letters as a sign painter would cut them, 14 rows of blocks. The dots of the İ hang as bulbs above. */
const CUT: Record<string, string[]> = {
  Z: [
    '############',
    '############',
    '############',
    '........####',
    '.......####.',
    '......####..',
    '.....####...',
    '....####....',
    '...####.....',
    '..####......',
    '.####.......',
    '############',
    '############',
    '############',
  ],
  İ: new Array<string>(14).fill('####'),
  F: [
    '###########',
    '###########',
    '###########',
    '####.......',
    '####.......',
    '#########..',
    '#########..',
    '#########..',
    '####.......',
    '####.......',
    '####.......',
    '####.......',
    '####.......',
    '####.......',
  ],
  R: [
    '##########..',
    '###########.',
    '############',
    '####....####',
    '####....####',
    '####....####',
    '###########.',
    '##########..',
    '#########...',
    '####.####...',
    '####..####..',
    '####...####.',
    '####....####',
    '####....####',
  ],
};
const GAP = 2;
const ROWS = 14;

export interface LogoLayout {
  w: number;
  h: number;
  /** Middle of each bulb. */
  bulbs: { x: number; y: number; r: number }[];
  /** Top of the letters. */
  top: number;
}

export function logoLayout(word: string, k: number, cable: number): LogoLayout {
  const r = Math.round(k * 1.9);
  const top = cable + r * 2 + k * 3;
  let x = r + 2;
  const bulbs: LogoLayout['bulbs'] = [];
  for (const ch of word) {
    const w = (CUT[ch]?.[0].length ?? 4) * k;
    if (ch === 'İ') bulbs.push({ x: x + Math.floor(w / 2), y: cable + r + k, r });
    x += w + GAP * k;
  }
  return { w: x - GAP * k + r + 4, h: top + ROWS * k + k + 4, bulbs, top };
}

/**
 * The name of the game as weathered sheet-metal letters. `lit` tells which bulbs burn; letters close to
 * a burning bulb are bright, the others sink into the night.
 */
export function logo(word: string, k: number, cable: number, lit: readonly boolean[]): Paint {
  const lay = logoLayout(word, k, cable);
  const p = new Paint(lay.w, lay.h);
  const deep = Math.max(2, k);
  const face = new Paint(lay.w, lay.h);
  let x = lay.bulbs[0] ? lay.bulbs[0].r + 2 : 2;
  for (const ch of word) {
    const rows = CUT[ch] ?? CUT['İ'];
    rows.forEach((row, j) => {
      [...row].forEach((c, i) => {
        if (c === '#') face.rect(x + i * k, lay.top + j * k, k, k, 1);
      });
    });
    x += rows[0].length * k + GAP * k;
  }
  // Depth first: the letters are boxes standing on the wall.
  const side = ink('brick2', 0.8);
  const under = ink('brick2', 0.62);
  for (let d = deep; d > 0; d--)
    for (let j = 0; j < p.h; j++)
      for (let i = 0; i < p.w; i++) if (face.at(i - d, j - d) !== 0) p.dot(i, j, d > deep / 2 ? under : side);
  const ramp = [
    ink('slate', 0.95),
    ink('ash', 0.72),
    ink('ash', 0.92),
    ink('sand', 0.98),
    ink('cream', 0.9),
    ink('cream', 0.97),
    ink('cream', 1.05),
  ];
  for (let j = 0; j < p.h; j++)
    for (let i = 0; i < p.w; i++) {
      if (face.at(i, j) === 0) continue;
      let glow = 0;
      lay.bulbs.forEach((b, n) => {
        if (!lit[n]) return;
        const dx = i - b.x;
        const dy = j - b.y;
        glow = Math.max(glow, 1 - Math.sqrt(dx * dx + dy * dy) / (k * 21));
      });
      const grain = cloud(i / (k * 2.2), j / (k * 1.7), 5) - 0.5;
      const v = 0.9 + glow * 7 + grain * 1.5;
      const s = Math.max(0, Math.min(6, Math.floor(v + bayer(i, j) - 0.5)));
      p.dot(i, j, ramp[s]);
      if (face.at(i, j - 1) === 0) p.dot(i, j, s > 3 ? ink('snow') : ink('bone', 0.6 + s * 0.09));
      else if (face.at(i, j + 1) === 0) p.dot(i, j, ink('sand', 0.55 + s * 0.06));
      // Paint has come off along the lower edges.
      else if (cloud(i / k, j / k, 77) > 0.8 && hash2f(i, j, 3) > 0.25 && j > lay.top + ROWS * k * 0.45)
        p.dot(i, j, ink('tile2', 0.68 + s * 0.06));
    }
  p.outline(ink('ink'));
  lay.bulbs.forEach((b, n) => bulb(p, b.x, b.y, b.r, k, lit[n]));
  return p;
}

function bulb(p: Paint, cx: number, cy: number, r: number, k: number, on: boolean): void {
  const cap = Math.max(3, Math.round(k * 1.1));
  if (on) {
    // Light as a dither that thins out in three steps, no blur.
    for (const [reach, share] of [
      [r * 2.9, 0.07],
      [r * 2.3, 0.2],
      [r * 1.7, 0.45],
    ] as const) {
      const n = Math.ceil(reach);
      for (let j = -n; j <= n; j++)
        for (let i = -n; i <= n; i++) {
          if (i * i + j * j > reach * reach) continue;
          if (bayer(cx + i, cy + j) < share) p.dot(cx + i, cy + j, ink('lamp'));
        }
    }
  }
  p.rect(cx, 0, 1, cy - r - cap + 1, ink('ink'));
  p.rect(cx + 1, 0, 1, cy - r - cap + 1, ink('iron'));
  p.rect(cx - Math.floor(cap / 2) - 1, cy - r - cap, cap + 2, cap + 1, ink('ink'));
  p.rect(cx - Math.floor(cap / 2), cy - r - cap + 1, cap, cap, ink('umber'));
  p.rect(cx - Math.floor(cap / 2), cy - r - cap + 1, 1, cap, ink('bark'));
  p.disc(cx, cy, r + 0.9, ink('ink'));
  if (on) {
    p.disc(cx, cy, r, ink('gold'));
    p.disc(cx, cy, r * 0.74, ink('lamp'));
    p.disc(cx, cy, r * 0.4, ink('snow'));
  } else {
    p.disc(cx, cy, r, ink('iron', 0.9));
    p.disc(cx - 1, cy - 1, r * 0.7, ink('steel', 0.86));
    p.dot(cx - Math.round(r * 0.5), cy - Math.round(r * 0.5), ink('bone'));
    p.line(cx - 1, cy + 1, cx + 1, cy - 1, ink('coal'));
  }
}
