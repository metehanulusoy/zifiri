import { Vox } from '../vox.ts';

/**
 * The Shepherd: twice a man's height, under a stiff felt cloak without arms, hood up, two red eyes.
 * A wooden crook in one hand, a lantern in the other, a small bell at the neck.
 */
export function shepherd(stride: number, raised: boolean, lit = true): Vox {
  const v = new Vox(50, 46, 52);
  const [cx, cy] = [24, 23];
  const felt = v.color('felt');
  const dark = v.color('feltd');
  const boot = v.color('umber');
  for (const s of [-1, 1]) {
    const x = cx - 2 + Math.round(stride * s * 3);
    v.pill(x, cy + (s < 0 ? -6 : 2), 0, 6, 5, 5, boot);
  }
  // The cloak: wide at the hem, square at the shoulders, open in front.
  for (let z = 3; z < 33; z++) {
    const t = (z - 3) / 30;
    const half = Math.round(11 - t * 1.5 + (z > 28 ? 1 : 0));
    const deep = Math.round(6.5 - t * 1.5);
    const sway = z < 12 ? Math.round(stride * (1 - z / 12)) : 0;
    v.pill(cx - deep - sway, cy - half, z, deep * 2 + 1, half * 2 + 1, 1, felt);
    v.box(cx + deep - 1 - sway, cy - 1, z, 2, 3, 1, dark);
  }
  v.speckle(felt, dark, 0.1, 5);
  // Woven stripes along the hem and over the shoulders.
  const red = v.color('brick2');
  v.paint((c, _x, y, z) => ((c === felt || c === dark) && (z === 6 || z === 8) && ((y >> 1) & 1) === 0 ? red : c));
  v.paint((c, _x, y, z) => (c === felt && z === 30 && Math.abs(y - cy) > 6 ? red : c));
  // Hood with nothing in it but the eyes.
  v.pill(cx - 6, cy - 6, 32, 12, 13, 11, felt);
  v.pill(cx - 6, cy - 4, 43, 10, 9, 2, felt);
  v.box(cx + 3, cy - 4, 33, 3, 9, 8, v.color('ink'));
  const eye = v.color('ember', true, 'eye');
  v.box(cx + 4, cy - 3, 36, 2, 2, 2, eye).box(cx + 4, cy + 2, 36, 2, 2, 2, eye);
  v.pill(cx + 6, cy - 1, 29, 2, 3, 3, v.color('mustard'));
  // Crook, planted or lifted for the roar.
  const wood = v.color('bark');
  const up = raised ? 9 : 0;
  const ry = cy + 14;
  v.box(cx + 5, ry - 3, 20 + up, 3, 4, 3, v.color('zdark'));
  v.line(cx + 6, ry, up, cx + 6, ry, 38 + up, wood).line(cx + 7, ry, up, cx + 7, ry, 38 + up, wood);
  v.box(cx + 7, ry, 38 + up, 4, 1, 2, wood).box(cx + 10, ry, 34 + up, 2, 1, 4, wood);
  // Lantern on the other side.
  const ly = cy - 15;
  const lz = raised ? 26 : 13;
  v.box(cx + 4, ly + 1, lz + 8, 3, 4, 3, v.color('zdark'));
  v.box(cx + 4, ly, lz + 6, 3, 3, 2, v.color('iron'));
  v.box(cx + 3, ly - 1, lz, 5, 5, 1, v.color('iron'));
  v.box(cx + 3, ly - 1, lz + 1, 5, 5, 5, lit ? v.color('orange', true) : v.color('soot'));
  if (lit) v.box(cx + 4, ly, lz + 2, 3, 3, 4, v.color('gold', true));
  return v;
}
