import { Vox } from '../vox.ts';
import { BACK } from './furniture-kit.ts';

/** Turnout coats, helmets and boots of the crew. One hook is empty: somebody went out and did not come back. */
export function gearRack(variant: number): Vox {
  const v = new Vox(8, 32, 27);
  const board = v.color('brick2');
  v.box(BACK, 0, 1, 1, 32, 24, board)
    .box(BACK, 0, 1, 1, 1, 24, v.color('gore'))
    .box(BACK, 31, 1, 1, 1, 24, v.color('gore'));
  v.box(BACK, 0, 20, 5, 32, 1, v.color('ash')).box(BACK, 0, 1, 5, 32, 1, v.color('iron'));
  const gone = variant % 4;
  for (let i = 0; i < 4; i++) {
    const y = i * 8 + 1;
    v.box(4, y + 2, 18, 2, 2, 1, v.color('steel'));
    if (i === gone) {
      v.box(4, y + 1, 2, 3, 2, 4, v.color('coal'));
      continue;
    }
    // Coat with two reflecting bands, the collar turned up.
    v.box(4, y, 7, 3, 6, 11, v.color('umber')).box(4, y + 1, 18, 3, 4, 1, v.color('coal'));
    v.box(6, y, 9, 1, 6, 1, v.color('gold'))
      .box(6, y, 14, 1, 6, 1, v.color('gold'))
      .box(6, y + 3, 7, 1, 1, 11, v.color('coal'));
    // Helmet on the shelf above, the chief's is white.
    const c = v.color(i === (gone + 2) % 4 ? 'snow' : 'red');
    v.pill(4, y, 21, 4, 6, 2, c)
      .box(4, y + 1, 23, 3, 4, 2, c)
      .box(7, y + 2, 22, 1, 2, 2, v.color('gold'));
    v.box(4, y, 2, 3, 2, 5, v.color('soot')).box(4, y + 3, 2, 3, 2, 5, v.color('soot'));
    v.box(4, y, 6, 3, 2, 1, v.color('mustard')).box(4, y + 3, 6, 3, 2, 1, v.color('mustard'));
  }
  return v;
}

/** Rolled hoses, piled up the way they are counted. */
export function hoses(variant: number): Vox {
  const v = new Vox(16, 16, 15);
  const a = v.color(variant % 2 ? 'sand' : 'brick');
  const b = v.color(variant % 2 ? 'oak' : 'brick2');
  const n = 3 - ((variant >> 1) % 2);
  for (let k = 0; k < n; k++) {
    const o = (k * 5) % 3;
    const z = k * 4;
    for (let i = 0; i < 4; i++) v.disc(7 + o * 0.5, 7.5, z + i, i === 3 ? 6 : 6.5, i === 1 ? b : a);
    if (k < n - 1) continue;
    for (const [r, c] of [
      [5, b],
      [4.2, a],
      [3.2, b],
      [2.2, v.color('coal')],
    ] as const)
      v.disc(7 + o * 0.5, 7.5, z + 3, r, c);
    v.box(11, 11, z + 3, 3, 2, 2, v.color('gold')).box(13, 11, z + 2, 1, 2, 2, v.color('mustard'));
  }
  return v;
}

/** A hose that was rolled out and left lying, nozzle first. */
export function hoseLine(variant: number): Vox {
  const v = new Vox(60, 34, 3);
  const a = v.color(variant % 2 ? 'sand' : 'brick');
  const b = v.color(variant % 2 ? 'oak' : 'red');
  for (let i = 0; i < 260; i++) {
    const t = i / 259;
    const x = 2 + t * 48;
    const y = 16 + Math.sin(t * 9.4 + variant) * (5 + t * 7);
    v.box(x, y, 0, 3, 3, 1, a).box(x + 1, y + 1, 1, 1, 1, 1, i % 26 < 5 ? v.color('snow') : b);
  }
  const y = 16 + Math.sin(9.4 + variant) * 12;
  v.box(51, y, 0, 5, 3, 2, v.color('gold')).box(56, y + 1, 0, 2, 1, 2, v.color('mustard'));
  return v;
}
