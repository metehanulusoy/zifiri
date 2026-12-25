import { TILE, type Building, type Sign } from '../world/grid.ts';
import { FLAG } from './color.ts';
import { glyphOf } from './font.ts';
import type { Plot } from './raster.ts';
import { flat, sideLine, tones } from './walls.ts';

/** How far a board stands in front of the wall line, and how thick it is. */
const OUT = 5;
const THICK = 3;
/** Free pixels on both sides of the lettering together. */
const MARGIN = 4;
/** What is left of the length of a board on the steepest side from which it has to be readable. */
const STEEP = 0.573;

/** Glyph row for each pixel below the top of a sign: capitals are stretched from seven to ten rows. */
const LETTER_ROWS = [0, 1, 2, 3, 3, 4, 5, 5, 6, 7, 7, 8, 9, 10];

/** The same for large letters: every row twice, accents and tails once. */
const BIG_ROWS = [0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 10];

/**
 * One bit mask per column of a text. A column of the glyph is `cell` pixels wide, `bold` widens every stroke by so
 * many more, `gap` lies between two letters.
 */
export function columns(text: string, cell: number, bold: number, gap: number): number[] {
  const out: number[] = [];
  for (const ch of text) {
    const g = glyphOf(ch);
    for (let k = 0; k < gap && out.length > 0; k++) out.push(0);
    for (let c = 0; c < g.w * cell + bold; c++) {
      let bits = 0;
      for (let k = 0; k <= bold; k++) {
        const at = Math.floor((c - k) / cell);
        if (at < 0 || at >= g.w) continue;
        for (let r = 0; r < g.rows.length; r++) if ((g.rows[r] >> at) & 1) bits |= 1 << r;
      }
      out.push(bits);
    }
  }
  return out;
}

/** The boldest lettering that finds room in so many pixels of the screen, or null. */
export function lettering(text: string, room: number, tall: boolean): number[] | null {
  const kinds = [
    [2, 0, 2],
    [1, 1, 2],
    [1, 1, 1],
    [1, 0, 1],
  ];
  for (const [cell, bold, gap] of tall ? kinds : kinds.slice(1)) {
    const cols = columns(text, cell, bold, gap);
    if (cols.length <= room) return cols;
  }
  return null;
}

/** Start and length of a board along its wall: longer than its tiles where bold letters need it from the side. */
function span(sign: Sign, wall: number, bold: number): [number, number] {
  const len = Math.min(wall - 4, Math.max(sign.width * TILE, Math.ceil((bold + MARGIN) / STEEP)));
  const mid = (sign.from + sign.width / 2) * TILE;
  return [Math.max(2, Math.min(wall - 2 - len, Math.round(mid - len / 2))), len];
}

/** Sign boards with their lettering, standing on the edge of the roof. */
export function drawSigns(b: Building, upper: Plot): void {
  for (const sign of b.signs) {
    const [ax, ay, bx, by] = sideLine(b, sign.side, 0);
    const wall = Math.hypot(bx - ax, by - ay);
    const dx = (bx - ax) / wall;
    const dy = (by - ay) / wall;
    const bold = columns(sign.text, 1, 1, 1).length;
    const [from, len] = span(sign, wall, bold);
    const at = (s: number, out: number): [number, number] => [
      ax + dx * (from + s) - dy * out,
      ay + dy * (from + s) + dx * out,
    ];
    // Letters twice as large where the board is long enough for them.
    const tall = bold * 2 <= sign.width * TILE - 6;
    const rows = tall ? BIG_ROWS : LETTER_ROWS;
    // The eaves of a gable roof reach out further than the board and would hide its lower edge.
    const z0 = b.height - (b.roof === 'flat' ? 5 : 2);
    const z1 = z0 + rows.length + 2;
    const owner = b.id * 4 + 3;
    const glow = sign.lit ? FLAG.GLOW : 0;
    // The columns of the letters lie on columns of the screen: seen from the side a board has narrower letters, but
    // none that miss a stroke.
    const scale = dx * upper.cos - dy * upper.sin;
    const cols = lettering(sign.text, Math.floor(len * scale) - MARGIN, tall);
    const text = cols ?? columns(sign.text, 1, 0, 1);
    const k = cols ? scale : 1;
    const lead = Math.floor((len * k - text.length) / 2);
    upper.face(...at(0, OUT), ...at(len, OUT), z0, z1, owner, (s, z, f) => {
      const x = Math.floor(s * k) - lead;
      const row = rows[z1 - 2 - z] ?? -1;
      if (row >= 0 && (text[x] >> row) & 1) return flat(sign.ink, sign.lit ? 1 : 0.96, f | glow);
      const t = tones(sign.back, f);
      return z === z0 || z === z1 - 1 ? t[0] : t[2];
    });
    // Its back: boards nailed to three posts.
    upper.face(...at(len, OUT - THICK), ...at(0, OUT - THICK), z0, z1, owner, (s, z, f) => {
      const t = tones('wood', f);
      const post = Math.abs(((s + len / 6) % (len / 3)) - len / 6) < 1.5;
      return z === z1 - 1 || post ? t[2] : (z1 - z) % 4 === 0 ? t[0] : t[1];
    });
    for (const [p, q] of [
      [at(0, OUT - THICK), at(0, OUT)],
      [at(len, OUT), at(len, OUT - THICK)],
    ])
      upper.face(...p, ...q, z0, z1, owner, (_s, _z, f) => tones(sign.back, f)[0]);
    const [cx, cy] = at(0, OUT - THICK);
    const [ex, ey] = at(len, OUT);
    upper.top(Math.min(cx, ex), Math.min(cy, ey), Math.max(cx, ex), Math.max(cy, ey), z1 - 1, owner, () =>
      flat(sign.back, 0.8, 0),
    );
  }
}
