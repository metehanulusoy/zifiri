import { BASE } from '../../data/palette.ts';
import { iconBox, iconPixels, ICON_SIZE, type IconId } from '../../ui/icons/index.ts';
import { fill, type Surface } from '../font.ts';
import { paint, stick } from './ink.ts';

/** Small pictures that only the display needs, typed as text. A dot is empty. */
const INKS: Record<string, number> = {
  '#': 0x0c0b14,
  w: 0xf4ead0,
  g: BASE.gold,
  G: BASE.mustard,
  o: BASE.orange,
  b: BASE.wood,
  s: BASE.steel,
  a: BASE.ash,
  r: BASE.red,
  R: 0xf0776a,
  l: 0xc9c3ea,
  y: 0xffc24a,
  c: 0x7fc4e8,
  v: 0x8dbb66,
  k: 0x181622,
};

export interface Art {
  w: number;
  h: number;
  px: Uint32Array;
}

function art(text: string): Art {
  const rows = text.trim().split('\n');
  const w = Math.max(...rows.map(r => r.length));
  const px = new Uint32Array(w * rows.length);
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const c = row[x];
      if (c !== '.') px[y * w + x] = paint(INKS[c]);
    }
  });
  return { w, h: rows.length, px };
}

export const ART = {
  heart: art(`
.##.##.
#RR#rr#
#Rrrrr#
#rrrrr#
.#rrr#.
..#r#..
...#...`),
  bolt: art(`
..####.
.#ggg#.
#ggg##.
#ggggg#
.##gg#.
.#gg#..
.###...`),
  /** An ear: how much noise the neighbourhood remembers. */
  ear: art(`
..####..
.#wwww#.
#ww##ww#
#w#w.#w#
#w#ww#w#
.##.w#w#
..#ww##.
..#w#...
...#....`),
  eye: art(`
..#####..
.#yyyyy#.
#yy###yy#
#yy#w#yy#
#yy###yy#
.#yyyyy#.
..#####..`),
  eyeOpen: art(`
..#####..
.#lllll#.
#ll...ll#
#l..l..l#
#ll...ll#
.#lllll#.
..#####..`),
  round: art(`
.##.
#gg#
#gg#
#oo#
#oo#
#oo#
####`),
  shell: art(`
####
#GG#
#rr#
#Rr#
#Rr#
#rr#
####`),
  rifle: art(`
.##.
#oo#
#gg#
#gg#
#gG#
#gG#
#gG#
####`),
  nail: art(`
####
#aa#
.ss#
.sa#
.sa#
.sa#
.##.`),
  arrow: art(`
..##.
.#aa#
.#as#
.#b#.
.#b#.
#wbw#
#w#w#`),
  drop: art(`
...#...
..#c#..
.#ccc#.
#cwccc#
#ccccc#
.#ccc#.
..###..`),
  /** Something is growing in the wound. */
  germ: art(`
.#..#..#.
#v##v##v#
.#vvvvv#.
.#vkvkv#.
#vvvvvvv#
.#vkvvv#.
.#vvvkv#.
#v##v##v#
.#..#..#.`),
  blood: art(`
...#...
..#r#..
.#rrr#.
#rRrrr#
#rrrrr#
.#rrr#.
..###..`),
  next: art(`
##...##...
#w#..#w#..
#ww#.#ww#.
#www##www#
#ww#.#ww#.
#w#..#w#..
##...##...`),
} as const;
export type ArtId = keyof typeof ART;

/** Draws one of these pictures and returns its width. */
export function drawArt(s: Surface, id: ArtId, x: number, y: number): number {
  const a = ART[id];
  stick(s, a.px, a.w, a.h, x, y);
  return a.w;
}

/** Draws an icon of the bag without its empty rim and returns its width. */
export function drawIcon(s: Surface, id: IconId, x: number, y: number): number {
  const b = iconBox(id);
  const px = iconPixels(id);
  for (let j = 0; j < b.h; j++)
    for (let i = 0; i < b.w; i++) {
      const c = px[(b.y + j) * ICON_SIZE + b.x + i];
      if (c !== 0) fill(s, x + i, y + j, 1, 1, c);
    }
  return b.w;
}
