import type { Color } from '../../data/palette.ts';
import { boards, cloth, leather, paper, rivet, screw } from './materials.ts';
import { ink, type Paint } from './paint.ts';
import type { Painter } from './panel.ts';

/** Heights of the leather flap and the belt with the six loops; bag.css keeps the same room free. */
export const FLAP = 25;
export const BELT = 31;

const LOOKS: Record<'plain' | 'bag28' | 'bag36', { cloth: Color; skin: Color; thread: Color }> = {
  plain: { cloth: 'feltd', skin: 'bark', thread: 'sand' },
  bag28: { cloth: 'umber', skin: 'wood', thread: 'peach' },
  bag36: { cloth: 'pine3', skin: 'bark', thread: 'mustard' },
};

/** The bag itself: sailcloth, a leather flap with two buckles above and a belt below. */
export function satchel(kind: keyof typeof LOOKS): Painter {
  const look = LOOKS[kind];
  return (p, w, h) => {
    const top = 5;
    cloth(p, 2, top, w - 4, h - top, look.cloth, 3);
    p.rect(2, top, 2, h - top, ink(look.cloth, 0.62));
    p.rect(w - 4, top, 2, h - top, ink(look.cloth, 0.56));
    // Strap that goes over the shoulder.
    for (const x of [Math.round(w * 0.2) - 6, Math.round(w * 0.8) - 6]) {
      leather(p, x, 0, 12, top + 4, look.skin, 8);
      p.rect(x, 0, 1, top + 4, ink('ink'));
      p.rect(x + 11, 0, 1, top + 4, ink('ink'));
    }
    leather(p, 0, top, w, FLAP - top, look.skin, 5);
    p.rect(0, FLAP, w, 1, ink('ink'));
    p.veil(2, FLAP + 1, w - 4, 2, ink('ink'), 0.5);
    p.seam(3, top + 3, w - 6, FLAP - top - 6, ink(look.thread), ink(look.skin, 0.6));
    p.seam(6, FLAP + 4, w - 12, h - FLAP - BELT - 8, ink(look.thread, 0.8), ink(look.cloth, 0.6));
    leather(p, 0, h - BELT, w, BELT - 2, look.skin, 6);
    p.rect(0, h - BELT - 1, w, 1, ink('ink'));
    p.seam(3, h - BELT + 2, w - 6, BELT - 7, ink(look.thread), ink(look.skin, 0.6));
    p.rect(0, h - 2, w, 2, ink(look.skin, 0.55));
    p.steps(0, h - 6, w, 6, 3);
    border(p);
    for (const x of [5, w - 6]) {
      rivet(p, x, top + 4);
      rivet(p, x, FLAP - 5);
    }
  };
}

/** Ink around everything that is drawn, one pixel inside the canvas where it touches the rim. */
export function border(p: Paint): void {
  const { w, h } = p;
  const line = ink('ink');
  const src = p.px.slice();
  const at = (x: number, y: number): number => (x < 0 || y < 0 || x >= w || y >= h ? 0 : src[y * w + x]);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (at(x, y) !== 0 && (!at(x - 1, y) || !at(x + 1, y) || !at(x, y - 1) || !at(x, y + 1))) p.dot(x, y, line);
}

/** Pegboard above, the edge of the work bench below, tools hanging in the corner. */
export const workbench: Painter = (p, w, h) => {
  boards(p, 0, 0, w, h, 'oak', 32, false, 11);
  for (let y = 9; y < h - 16; y += 8)
    for (let x = 8; x < w - 4; x += 8) {
      p.dot(x, y, ink('bark', 0.7));
      p.dot(x, y + 1, ink('sand'));
    }
  boards(p, 0, h - 13, w, 13, 'wood', 13, true, 12);
  p.rect(0, h - 14, w, 1, ink('ink'));
  p.rect(0, h - 13, w, 1, ink('peach', 0.9));
  for (let x = 6; x < w - 8; x += 9) p.rect(x, h - 6, 1, 1 + (x % 3), ink('bark', 0.8));
  hammer(p, w - 62, 5);
  // On a narrow bench the word on the board needs the place of the saw.
  if (w > 170) saw(p, w - 100, 7);
  p.steps(0, 0, w, h, 2);
  border(p);
  screw(p, 6, 6, 1);
  screw(p, 6, h - 20, 0);
};

function hammer(p: Paint, x: number, y: number): void {
  p.rect(x + 3, y + 4, 3, 13, ink('bark'));
  p.rect(x + 3, y + 4, 1, 13, ink('wood'));
  p.rect(x, y, 9, 5, ink('iron'));
  p.rect(x, y, 9, 1, ink('ash'));
  p.dot(x + 9, y + 1, ink('iron'));
}

function saw(p: Paint, x: number, y: number): void {
  p.rect(x, y, 7, 8, ink('tile2'));
  p.rect(x + 2, y + 2, 3, 4, ink('oak', 0.8));
  for (let i = 0; i < 20; i++) {
    const t = 7 - Math.floor(i / 5);
    p.rect(x + 7 + i, y + 1, 1, t, ink('ash'));
    p.dot(x + 7 + i, y + 1, ink('bone'));
    if (i % 2 === 0) p.dot(x + 7 + i, y + 1 + t, ink('steel'));
  }
}

/** A chest, a trunk or a drawer: what stands open beside the bag. */
export function crate(kind: 'chest' | 'vehicle' | 'prop'): Painter {
  return (p, w, h) => {
    if (kind === 'vehicle') {
      for (let x = 0; x < w; x += 6) {
        p.rect(x, 0, 6, h, ink('iron', 0.96));
        p.rect(x, 0, 1, h, ink('steel'));
        p.rect(x + 4, 0, 2, h, ink('iron', 0.72));
      }
      p.rect(0, 0, w, 24, ink('brick'));
      p.rect(0, 0, w, 1, ink('rose'));
      p.rect(0, 23, w, 2, ink('brick2', 0.7));
      p.speck(0, 0, w, h, ink('tile2'), 0.004, 5);
    } else {
      boards(p, 0, 0, w, h, kind === 'chest' ? 'wood' : 'oak', 12, true, 21);
      const c: Color = kind === 'chest' ? 'iron' : 'bark';
      for (const x of [0, w - 5]) {
        p.rect(x, 0, 5, h, ink(c));
        p.rect(x, 0, 1, h, ink(c, 1.4));
      }
      p.rect(0, 0, w, 24, ink(c, 0.9));
      p.rect(0, 0, w, 1, ink(c, 1.5));
      p.rect(0, 23, w, 1, ink('ink'));
      if (kind === 'chest')
        for (let y = 6; y < h; y += 14) for (const x of [2, w - 3]) p.rect(x, y, 1, 2, ink('ash'));
    }
    p.steps(0, 0, w, h, 2);
    border(p);
    if (kind === 'vehicle') {
      screw(p, 6, 6, 0);
      screw(p, w - 7, 6, 1);
      screw(p, 6, h - 7, 1);
      screw(p, w - 7, h - 7, 0);
    }
  };
}

/** Cardboard label on a string, the way things are marked in a storeroom. */
export const tag: Painter = (p, w, h) => {
  const top = 9;
  paper(p, 0, top, w, h - top, 'sand', 14);
  for (let i = 0; i < 9; i++) {
    p.rect(0, top + i, 9 - i, 1, 0);
    p.rect(w - 9 + i, top + i, 9 - i, 1, 0);
  }
  border(p);
  const c = Math.floor(w / 2);
  p.disc(c, top + 7, 4, ink('brick'));
  p.disc(c, top + 7, 1.6, ink('ink'));
  for (let y = 0; y < top + 7; y++) {
    p.dot(c + (y % 4 < 2 ? 0 : 1), y, ink('bone'));
    p.dot(c + (y % 4 < 2 ? 1 : 2), y, ink('ink'));
  }
  p.dash(6, h - 5, w - 7, h - 5, ink('oak', 0.86), 2, 2);
};
