import type { Color } from '../../data/palette.ts';
import { Vox } from '../vox.ts';
import { BACK, heap, pick, stock } from './furniture-kit.ts';

/** White cross on green: the first-aid mark of the whole game. */
function mark(v: Vox, x: number, y: number, z: number): void {
  v.box(x, y, z, 1, 11, 11, v.color('signgreen'));
  v.box(x, y + 4, z + 1, 1, 3, 9, v.color('snow')).box(x, y + 1, z + 4, 1, 9, 3, v.color('snow'));
}

/** Steel hospital bed: 0 made, 1 thrown open, 2 only the mattress, 3 raised back with a chart. */
export function wardBed(variant: number): Vox {
  const v = new Vox(32, 16, 19);
  const s = v.color('ash');
  const k = variant & 3;
  for (const [x, y] of [
    [4, 1],
    [4, 14],
    [29, 1],
    [29, 14],
  ])
    v.box(x, y, 1, 1, 1, 6, s).put(x, y, 0, v.color('coal'));
  v.box(4, 1, 6, 26, 14, 1, v.color('steel')).box(4, 1, 7, 26, 14, 2, v.color(k === 2 ? 'sky' : 'bone'));
  for (const [x, h] of [
    [3, 8],
    [30, 5],
  ]) {
    v.box(x, 1, 7, 1, 1, h, s)
      .box(x, 14, 7, 1, 1, h, s)
      .box(x, 1, 6 + h, 1, 14, 1, s);
    for (let y = 4; y < 13; y += 3) v.box(x, y, 7, 1, 1, h, s);
  }
  const cover = pick<Color>(['mint', 'sky'], variant >> 2);
  if (k !== 2) v.pill(5, 3, 9, 6, 10, 2, v.color('snow'));
  if (k === 0)
    v.box(13, 0, 6, 16, 16, 4, v.color(cover))
      .box(13, 1, 6, 16, 14, 3, 0)
      .box(4, 1, 7, 26, 14, 2, v.color('bone'))
      .box(12, 0, 8, 2, 16, 2, v.color('snow'));
  if (k === 1) heap(v, 15, 4, 9, 14, 12, 4, cover, variant + 1);
  if (k === 3) {
    for (let i = 0; i < 9; i++) v.box(4 + i, 1, 9, 1, 14, Math.max(1, 7 - i), v.color('bone'));
    v.pill(4, 3, 14, 5, 10, 2, v.color('snow')).box(14, 1, 9, 15, 14, 1, v.color(cover));
    v.box(31, 5, 7, 1, 5, 6, v.color('oak')).box(31, 6, 8, 1, 3, 4, v.color('snow'));
  }
  return v;
}

export function examBed(variant: number): Vox {
  const v = new Vox(32, 16, 16);
  const c = v.color(variant % 2 ? 'signgreen' : 'jean');
  const s = v.color('steel');
  for (const x of [6, 27]) for (const y of [2, 13]) v.box(x, y, 0, 1, 1, 8, s);
  v.box(4, 1, 8, 27, 14, 3, c).box(12, 1, 11, 19, 14, 1, v.color('snow'));
  for (let i = 0; i < 6; i++) v.box(4 + i, 1, 11, 1, 14, 5 - i > 0 ? 5 - i : 1, c);
  v.box(10, 1, 11, 2, 14, 1, v.color('snow')).box(6, 4, 1, 14, 8, 1, s).pill(8, 5, 2, 6, 6, 4, v.color('ash'));
  return v;
}

/** Folding screen; odd ones have a cloth pushed aside. */
export function screen(variant: number): Vox {
  const v = new Vox(9, 24, 21);
  const s = v.color('ash');
  const a = v.color(variant % 4 < 2 ? 'mint' : 'sky');
  for (let i = 0; i < 3; i++) {
    const y = i * 8;
    const x = i === 1 ? 5 : 3;
    v.box(x, y, 0, 1, 1, 20, s)
      .box(x, y + 7, 0, 1, 1, 20, s)
      .box(x, y, 19, 1, 8, 1, s)
      .box(x, y, 3, 1, 8, 1, s);
    const l = i === 2 && variant % 2 ? 3 : 6;
    v.box(x, y + 1, 4, 1, l, 15, a);
    for (let k = 1; k < l; k += 2) v.box(x, y + 1 + k, 4, 1, 1, 15, v.color('snow'));
  }
  return v;
}

/** Drip stand with a bag that ran dry. */
export function drip(variant: number): Vox {
  const v = new Vox(11, 11, 27);
  const s = v.color('ash');
  v.box(2, 5, 0, 7, 1, 1, s).box(5, 2, 0, 1, 7, 1, s).box(5, 5, 1, 1, 1, 24, s).box(5, 3, 24, 1, 5, 1, s);
  v.box(4, 2, 17, 2, 3, 6, v.color('snow')).box(4, 2, 17, 2, 3, variant % 2 ? 3 : 1, v.color('sky'));
  v.line(5, 3, 16, 8, 3, 8, v.color('bone')).line(8, 3, 8, 7, 4, 3, v.color('bone'));
  if (variant % 2) v.box(4, 6, 18, 2, 3, 5, v.color('mustard'));
  return v;
}

/** First-aid cupboard on the wall at eye height. */
export function medCabinet(variant: number): Vox {
  const v = new Vox(8, 16, 27);
  v.box(BACK, 1, 12, 4, 14, 13, v.color('snow')).box(BACK, 1, 24, 4, 14, 1, v.color('ash'));
  v.box(BACK, 0, 0, 4, 16, 8, v.color('bone'))
    .box(BACK, 0, 8, 5, 16, 1, v.color('steel'))
    .box(6, 7, 1, 1, 1, 6, v.color('ash'))
    .box(7, 5, 4, 1, 1, 2, v.color('steel'))
    .box(7, 10, 4, 1, 1, 2, v.color('steel'));
  if (variant % 2) {
    v.box(4, 2, 13, 3, 12, 11, 0).box(4, 2, 18, 2, 12, 1, v.color('ash'));
    stock(v, 4, 2, 14, 13, 2, 4, ['orange', 'snow', 'signgreen', 'sky'], variant, 0.7);
    stock(v, 4, 2, 14, 19, 2, 4, ['snow', 'red', 'sky'], variant + 2, 0.5);
    v.box(7, 14, 12, 1, 2, 13, v.color('snow'));
  } else {
    mark(v, 7, 3, 13);
  }
  v.box(5, 2, 9, 2, 2, 2, v.color('orange')).box(5, 6, 9, 2, 4, 1, v.color('snow'));
  return v;
}

/** Glass-fronted pharmacy shelf, boxes in rows. */
export function medShelf(variant: number): Vox {
  const v = new Vox(8, 32, 29);
  const c = v.color('bone');
  v.box(BACK, 0, 0, 5, 32, 24, c).box(BACK, 0, 22, 5, 32, 3, v.color('signgreen'));
  const full = [0.95, 0.75, 0.55, 0.3][variant & 3];
  for (let i = 0; i < 4; i++) {
    const z = 1 + i * 5;
    v.box(4, 1, z, 4, 30, 4, 0).box(3, 1, z, 1, 30, 4, v.color('ash'));
    stock(v, 5, 1, 31, z, 3, 3, ['snow', 'sky', 'mint', 'orange', 'signblue', 'rose'], variant * 3 + i + 2, full);
  }
  mark(v, 7, 10, 18);
  return v;
}

/** Trolley with kidney dish, bandages and a drawer. */
export function hospitalCart(variant: number): Vox {
  const v = new Vox(16, 16, 17);
  const s = v.color('ash');
  for (const x of [3, 12]) for (const y of [1, 14]) v.box(x, y, 1, 1, 1, 12, s).put(x, y, 0, v.color('coal'));
  v.box(3, 1, 3, 10, 14, 1, v.color('steel'))
    .box(3, 1, 8, 10, 14, 1, v.color('steel'))
    .box(3, 1, 12, 10, 14, 1, v.color('snow'));
  v.box(2, 1, 13, 1, 14, 2, s);
  v.pill(5, 3, 13, 5, 4, 2, v.color('sky'))
    .box(6, 4, 14, 3, 2, 1, v.color('steel'))
    .box(5, 9, 13, 3, 3, 3, v.color('snow'))
    .box(9, 9, 13, 2, 2, 2, v.color('orange'))
    .box(9, 12, 13, 2, 2, 3, v.color('leaf'));
  v.box(4, 3, 4, 7, 5, 3, v.color('snow'))
    .box(5, 10, 4, 5, 4, 3, v.color(variant % 2 ? 'mint' : 'sky'))
    .box(4, 3, 9, 8, 10, 2, v.color('bone'))
    .box(12, 6, 10, 1, 4, 1, v.color('steel'));
  return v;
}

export function wheelchair(variant: number): Vox {
  const v = new Vox(18, 15, 19);
  const s = v.color('steel');
  const c = v.color(variant % 2 ? 'signblue' : 'soot');
  for (const y of [1, 13]) {
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      v.put(Math.round(6 + Math.cos(a) * 5), y, Math.round(5.5 + Math.sin(a) * 5.2), v.color('coal'));
    }
    v.line(6, y, 1, 6, y, 10, v.color('ash'))
      .line(1, y, 5, 11, y, 5, v.color('ash'))
      .box(14, y, 0, 2, 1, 2, v.color('coal'));
    v.box(3, y === 1 ? 2 : 12, 8, 1, 1, 10, s)
      .box(1, y === 1 ? 2 : 12, 17, 3, 1, 1, v.color('coal'))
      .box(4, y === 1 ? 2 : 12, 11, 9, 1, 1, s);
  }
  v.box(4, 3, 7, 10, 9, 1, c)
    .box(3, 3, 8, 1, 9, 9, c)
    .line(13, 4, 6, 16, 4, 1, s)
    .line(13, 10, 6, 16, 10, 1, s)
    .box(15, 3, 1, 3, 3, 1, s)
    .box(15, 9, 1, 3, 3, 1, s);
  if (variant % 3 === 1) v.box(4, 3, 8, 9, 9, 1, v.color('mustard')).box(13, 4, 4, 1, 7, 4, v.color('mustard'));
  return v;
}

/** Row of moulded seats for a waiting room. */
export function seats(variant: number): Vox {
  const v = new Vox(12, 32, 15);
  const c = v.color(pick<Color>(['orange', 'signblue', 'signgreen'], variant));
  const s = v.color('steel');
  v.box(4, 1, 3, 1, 30, 1, s);
  for (const y of [3, 28]) v.box(2, y, 0, 7, 1, 1, s).box(4, y, 1, 1, 1, 3, s);
  for (let i = 0; i < 4; i++) {
    const y = i * 8;
    v.pill(3, y, 4, 8, 7, 2, c)
      .box(2, y + 1, 6, 1, 5, 1, c)
      .pill(1, y, 7, 2, 7, 6, c);
  }
  if (variant % 2 === 0) v.box(5, 9, 6, 4, 4, 1, v.color('snow')).box(6, 10, 6, 1, 2, 1, v.color('iron'));
  return new Vox(16, 32, 15).stamp(v, 3, 0, 0);
}
