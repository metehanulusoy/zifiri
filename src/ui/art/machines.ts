import type { Color } from '../../data/palette.ts';
import { boards, cloth, enamel, paper, plain, rivet, screw } from './materials.ts';
import { ink, type Paint } from './paint.ts';
import type { Painter } from './panel.ts';
import { border } from './satchel.ts';

/** Blueprint: a fine grid, a double frame and folds that have gone pale. */
export const blueprint: Painter = (p, w, h) => {
  plain(p, 0, 0, w, h, 'signblue', 101, 0.07);
  const fine = ink('signblue', 1.16);
  const bold = ink('signblue', 1.32);
  for (let x = 7; x < w; x += 8) p.rect(x, 0, 1, h, (x - 7) % 40 === 0 ? bold : fine);
  for (let y = 7; y < h; y += 8) p.rect(0, y, w, 1, (y - 7) % 40 === 0 ? bold : fine);
  const line = ink('sky', 1.12);
  p.frame(4, 4, w - 8, h - 8, line);
  p.frame(6, 6, w - 12, h - 12, ink('signblue', 1.5));
  for (const x of [Math.round(w / 3), Math.round((w * 2) / 3)])
    for (let y = 0; y < h; y++) if ((y * 7) % 11 < 6) p.dot(x, y, ink('sky', 0.86));
  p.steps(0, 0, w, h, 1);
  border(p);
};

/** Dimension lines around the wheel: two circles, a gap with ticks between the groups. */
export function wheelLines(groups: readonly number[], total: number, r: number): Painter {
  return (p, w, h) => {
    const cx = (w - 1) / 2;
    const cy = (h - 1) / 2;
    const step = (Math.PI * 2) / total;
    const edge: number[] = [];
    let n = 0;
    for (const g of groups) {
      edge.push(n * step - step / 2);
      n += g;
    }
    const near = (a: number): boolean =>
      edge.some(e => Math.abs(((a - e + Math.PI * 3) % (Math.PI * 2)) - Math.PI) < 0.035);
    for (let k = 0; k < 1400; k++) {
      const a = (k / 1400) * Math.PI * 2;
      if (near(a)) continue;
      const [s, c] = [Math.sin(a), -Math.cos(a)];
      const inner = r - 14;
      p.dot(Math.round(cx + s * inner), Math.round(cy + c * inner), ink('sky', 1.1));
      if (k % 14 < 8) p.dot(Math.round(cx + s * (r + 13)), Math.round(cy + c * (r + 13)), ink('sky', 0.86));
    }
    for (const e of edge)
      for (let d = r - 16; d <= r + 14; d++)
        if (d % 5 !== 0)
          p.dot(Math.round(cx + Math.sin(e) * d), Math.round(cy - Math.cos(e) * d), ink('sky', 1.12));
  };
}

/** Grey-green enamel box with a rubber seal, the door open. */
export const fuseBox: Painter = (p, w, h) => {
  enamel(p, 0, 0, w, h, 'bin', 111);
  p.frame(5, 5, w - 10, h - 10, ink('bin', 0.62));
  p.frame(6, 6, w - 12, h - 12, ink('bin', 1.16));
  // Hinges on the left, a lock on the right.
  for (const y of [18, h - 34]) {
    p.rect(0, y, 4, 16, ink('ink'));
    p.rect(0, y + 1, 3, 14, ink('steel'));
    p.rect(0, y + 5, 3, 1, ink('soot'));
    p.rect(0, y + 10, 3, 1, ink('soot'));
  }
  p.rect(w - 4, Math.round(h / 2) - 7, 4, 14, ink('ink'));
  p.rect(w - 3, Math.round(h / 2) - 6, 3, 12, ink('steel'));
  p.dot(w - 2, Math.round(h / 2), ink('ink'));
  p.steps(0, 0, w, h, 2);
  border(p);
  for (const [x, y] of [
    [9, 9],
    [w - 10, 9],
    [9, h - 10],
    [w - 10, h - 10],
  ])
    screw(p, x, y, x + y);
};

/** Porcelain rotary switch, 22 x 22: the wing points up when it is on. */
export function porcelain(on: boolean, dead = false): Painter {
  return p => {
    const c = 11;
    p.disc(c, c, 10, ink('ink'));
    p.disc(c, c, 9, ink('ash'));
    p.disc(c, c - 0.5, 8.4, ink('bone'));
    p.ring(c, c, 6, ink('ash', 1.1));
    p.dot(c - 5, c - 5, ink('snow'));
    p.dot(c - 4, c - 6, ink('snow'));
    const wing = dead ? 'steel' : on ? 'brick' : 'soot';
    if (on) {
      p.rect(c - 2, c - 8, 5, 15, ink('ink'));
      p.rect(c - 1, c - 7, 3, 13, ink(wing));
      p.rect(c - 1, c - 7, 1, 13, ink(wing, 1.3));
    } else {
      p.rect(c - 8, c - 2, 15, 5, ink('ink'));
      p.rect(c - 7, c - 1, 13, 3, ink(wing));
      p.rect(c - 7, c - 1, 13, 1, ink(wing, 1.4));
    }
  };
}

/** Glass eye of a control lamp, 12 x 12. */
export function eye(c: Color, on: boolean): Painter {
  return p => {
    p.disc(5, 5, 5, ink('ink'));
    p.disc(5, 5, 4, ink('steel'));
    p.disc(5, 5, 3, ink(on ? c : 'soot'));
    if (on) p.rect(4, 3, 2, 2, ink('snow'));
    else p.dot(4, 4, ink('iron'));
  };
}

/** Wooden radio: loudspeaker cloth on the left, a lit dial above, feet below. */
export const radioSet: Painter = (p, w, h) => {
  const foot = 5;
  boards(p, 0, 0, w, h - foot, 'tile2', h, true, 121);
  p.rect(0, 0, w, 2, ink('tile', 1.1));
  p.rect(0, 2, w, 1, ink('tile2', 0.7));
  p.frame(4, 5, w - 8, h - foot - 9, ink('ink'));
  p.frame(5, 6, w - 10, h - foot - 11, ink('mustard', 0.9));
  p.steps(0, 0, w, h - foot, 4);
  for (const x of [12, w - 24]) {
    p.rect(x, h - foot, 12, foot, ink('ink'));
    p.rect(x + 1, h - foot, 10, foot - 1, ink('soot'));
  }
  border(p);
};

/** The cloth in front of the loudspeaker, with thin wooden bars. */
export const speaker: Painter = (p, w, h) => {
  cloth(p, 0, 0, w, h, 'umber', 122);
  p.speck(0, 0, w, h, ink('mustard', 0.7), 0.05, 123);
  p.frame(0, 0, w, h, ink('ink'));
  p.steps(0, 0, w, h, 2);
};

/** Scale of the dial: warm glass with marks and town numbers; the needle is a separate element. */
export const dial: Painter = (p, w, h) => {
  p.rect(0, 0, w, h, ink('ink'));
  p.tone(1, 1, w - 2, h - 2, [ink('sand'), ink('peach'), ink('cream'), ink('lamp')], (x, y) => {
    const dx = Math.abs(x / w - 0.5) * 2;
    return 1 - dx * 0.75 - (y / h) * 0.12;
  });
  for (let x = 6; x < w - 5; x += 4) {
    const big = (x - 6) % 20 === 0;
    p.rect(x, h - (big ? 9 : 6), 1, big ? 7 : 4, ink('umber'));
  }
  p.rect(4, h - 3, w - 8, 1, ink('umber'));
  p.steps(0, 0, w, h, 1);
};

/** Card from the catalogue of the town library, with a hole for the rod. */
export function indexCard(c: Color, seed: number): Painter {
  return (p, w, h) => {
    paper(p, 0, 6, w, h - 6, 'cream', seed);
    // Tab with the colour of the subject.
    p.rect(8, 0, 40, 7, ink('ink'));
    p.rect(9, 1, 38, 6, ink(c));
    p.rect(9, 1, 38, 1, ink(c, 1.25));
    p.rect(6, 22, w - 12, 1, ink('rose'));
    // On a low card the words need the foot of it, so the rod hole and its lines stay away.
    if (h > w) {
      for (const y of [h - 24, h - 22]) p.rect(6, y, w - 12, 1, ink('sky', 1.2));
      const cx = Math.round(w / 2);
      p.disc(cx, h - 11, 4, ink('sand', 0.9));
      p.disc(cx, h - 11, 3, 0);
    }
    p.steps(0, 6, w, h - 6, 1);
    border(p);
  };
}

/** Clipboard: a brown board, a sheet on it, a steel clip on top. */
export const clipboard: Painter = (p, w, h) => {
  boards(p, 0, 6, w, h - 6, 'bark', w, false, 131);
  p.steps(0, 6, w, h - 6, 2);
  paper(p, 7, 14, w - 14, h - 21, 'bone', 132);
  p.rect(8, h - 7, w - 14, 1, ink('ink'));
  p.rect(w - 7, 15, 1, h - 21, ink('ink'));
  border(p);
  const c = Math.round(w / 2);
  p.rect(c - 26, 5, 52, 13, ink('ink'));
  p.rect(c - 25, 6, 50, 11, ink('steel'));
  p.rect(c - 25, 6, 50, 1, ink('bone'));
  p.rect(c - 25, 15, 50, 2, ink('iron'));
  p.rect(c - 10, 0, 20, 7, ink('ink'));
  p.rect(c - 9, 1, 18, 6, ink('ash'));
  p.rect(c - 5, 2, 10, 3, ink('ink'));
  rivet(p, c - 20, 11, 'ash');
  rivet(p, c + 20, 11, 'ash');
};

export function rail(p: Paint, y: number): void {
  p.rect(0, y, p.w, 3, ink('ink'));
  p.rect(0, y + 1, p.w, 1, ink('steel'));
}
