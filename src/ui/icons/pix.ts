import type { Color } from '../../data/palette.ts';

/** One letter per palette colour; a dot is empty. All icons are typed with these. */
// prettier-ignore
const LEGEND: Record<string, Color> = {
  '#': 'ink', 0: 'coal', 1: 'soot', 2: 'iron', 3: 'steel', 4: 'ash', 5: 'bone', 6: 'snow',
  c: 'cream', s: 'sand', p: 'peach', C: 'coral', r: 'rose', m: 'mint', y: 'sky',
  B: 'brick', b: 'brick2', T: 'tile', t: 'tile2', L: 'slate',
  o: 'oak', w: 'wood', u: 'bark', U: 'umber',
  f: 'pine1', g: 'pine2', G: 'pine3', l: 'leaf', i: 'lime', v: 'olive', V: 'moss', e: 'teal', n: 'bin',
  S: 'signblue', N: 'signgreen', R: 'red', Y: 'blue', M: 'mustard',
  d: 'glassd', D: 'glass', W: 'water', X: 'skin1', x: 'skin2', z: 'zskin', Z: 'zdark',
  a: 'blood', A: 'gore', O: 'orange', j: 'jean', J: 'navy', P: 'plum', h: 'hair2',
  F: 'felt', E: 'feltd', q: 'gold', Q: 'lamp', H: 'ember', K: 'acid', I: 'violet', $: 'led',
};

/** Steam, sparks and glow: drawn without a dark border around them. */
const SOFT: Record<string, Color> = { "'": 'bone', ',': 'ash', '*': 'gold', '+': 'ember', '~': 'glass' };

export const ICON = 16;

export interface IconArt {
  /** 16 x 16 colour names, null where empty. */
  colors: (Color | null)[];
  /** 1 where a pixel is soft and gets no border. */
  soft: Uint8Array;
}

/** Reads typed art, centred when it is smaller than 16 x 16. An unknown letter is a mistake. */
export function parseIcon(art: string): IconArt {
  const rows = art.split('\n').map(r => r.trimEnd());
  while (rows.length > 0 && rows[0].trim() === '') rows.shift();
  while (rows.length > 0 && rows.at(-1)!.trim() === '') rows.pop();
  const w = Math.max(...rows.map(r => r.length));
  if (w > ICON || rows.length > ICON) throw new Error(`Icon is ${w} x ${rows.length}, at most 16 x 16 fit`);
  const left = Math.floor((ICON - w) / 2);
  const top = Math.floor((ICON - rows.length) / 2);
  const colors: (Color | null)[] = new Array(ICON * ICON).fill(null);
  const soft = new Uint8Array(ICON * ICON);
  rows.forEach((row, y) => {
    [...row].forEach((ch, x) => {
      if (ch === '.' || ch === ' ') return;
      const c = LEGEND[ch] ?? SOFT[ch];
      if (!c) throw new Error(`Unknown letter ${ch} in an icon`);
      const at = (y + top) * ICON + x + left;
      colors[at] = c;
      if (SOFT[ch]) soft[at] = 1;
    });
  });
  return { colors, soft };
}
