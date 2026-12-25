import { BASE } from '../data/palette.ts';
import { MAP, TILE, type Building, type World } from '../world/grid.ts';
import { TILT } from './bake.ts';
import { FLAG, hex, shade } from './color.ts';
import { ROUGH, SOFT, WHITE } from './noise.ts';
import type { Plot } from './raster.ts';
import { flat, gableAt, ROOF_SLOPE } from './walls.ts';

const EAVE = 4;
/** Height of a row of roof tiles, measured down the slope. */
const TILE_ROW = 3.45;

/** Four tones of a roof colour under a given brightness, marked as out of reach for ground lights. */
function roofTones(b: Building, k: number): Uint32Array {
  return new Uint32Array(
    [0.62, 0.92, 1, 1.07].map(f => (hex(shade(BASE[b.roofColor], f * k)) | (FLAG.HIGH << 24)) >>> 0),
  );
}

export function drawRoof(w: World, b: Building, upper: Plot): void {
  if (b.roof === 'none') return;
  if (b.roof === 'flat') flatRoof(w, b, upper);
  else gableRoof(b, upper);
}

function flatRoof(w: World, b: Building, p: Plot): void {
  const t = roofTones(b, 1);
  const x0 = b.x * TILE - 3;
  const y0 = b.y * TILE - 3;
  const x1 = (b.x + b.w) * TILE + 3;
  const y1 = (b.y + b.l) * TILE + 3;
  const owner = b.id * 4 + 1;
  const mask = w.building;
  const own = (x: number, y: number): boolean => {
    const tx = Math.floor(x / TILE);
    const ty = Math.floor(y / TILE);
    return tx >= 0 && ty >= 0 && tx < MAP && ty < MAP && mask[ty * MAP + tx] === b.id;
  };
  const inside = (x: number, y: number, m: number): boolean =>
    own(x - m, y - m) && own(x + m, y - m) && own(x - m, y + m) && own(x + m, y + m);
  const covered = (x: number, y: number): boolean =>
    own(x - 3, y - 3) || own(x + 3, y - 3) || own(x - 3, y + 3) || own(x + 3, y + 3);
  // Rim, three pixels wide and four high, then the sunken roof surface.
  const rim = flat(b.trim, 1.02, FLAG.HIGH);
  const rimEdge = flat(b.trim, 0.9, FLAG.HIGH);
  p.top(x0, y0, x1, y1, b.height + 3, owner, (x, y) =>
    covered(x, y) && !inside(x, y, 1.5) ? (((x + y) | 0) % 9 === 0 ? rimEdge : rim) : 0,
  );
  const rimSide = (_s: number, z: number, f: number): number =>
    flat(b.trim, z === b.height ? 0.62 : 0.78, f | FLAG.HIGH);
  innerRim(w, b, p, owner, rimSide);
  p.top(x0, y0, x1, y1, b.height - 1, owner, (x, y) => {
    if (!inside(x, y, 1.5)) return 0;
    const ix = x | 0;
    const iy = y | 0;
    const n = ((iy & 255) << 8) | (ix & 255);
    if (!inside(x, y, 5) && WHITE[n] > 90) return t[1];
    if (SOFT[n] > 176 && ROUGH[n] > 120) return t[1];
    return WHITE[n] > 247 ? t[1] : t[2];
  });
}

/** The far side of the rim that is visible from above, along every outer edge that faces away. */
function innerRim(
  w: World,
  b: Building,
  p: Plot,
  owner: number,
  side: (s: number, z: number, f: number) => number,
): void {
  const at = (x: number, y: number): boolean =>
    x >= 0 && y >= 0 && x < MAP && y < MAP && w.building[y * MAP + x] === b.id;
  const lo = b.height - 1;
  const hi = b.height + 4;
  for (let y = b.y; y < b.y + b.l; y++)
    for (let x = b.x; x < b.x + b.w; x++) {
      if (!at(x, y)) continue;
      const gx = x * TILE;
      const gy = y * TILE;
      if (!at(x, y - 1)) p.face(gx, gy + 1.5, gx + TILE, gy + 1.5, lo, hi, owner, side);
      if (!at(x, y + 1)) p.face(gx + TILE, gy + TILE - 1.5, gx, gy + TILE - 1.5, lo, hi, owner, side);
      if (!at(x - 1, y)) p.face(gx + 1.5, gy + TILE, gx + 1.5, gy, lo, hi, owner, side);
      if (!at(x + 1, y)) p.face(gx + TILE - 1.5, gy, gx + TILE - 1.5, gy + TILE, lo, hi, owner, side);
      // Outer rim face continues the wall upwards.
      const out = (_s: number, _z: number, f: number): number =>
        flat(b.trim, [1, 0.96, 0.92, 0.84, 0.76, 0.72, 1, 1][f], f);
      if (!at(x, y + 1))
        p.face(
          gx - (at(x - 1, y) ? 0 : 3),
          gy + TILE + 3,
          gx + TILE + (at(x + 1, y) ? 0 : 3),
          gy + TILE + 3,
          b.height,
          hi,
          owner,
          out,
        );
      if (!at(x, y - 1))
        p.face(
          gx + TILE + (at(x + 1, y) ? 0 : 3),
          gy - 3,
          gx - (at(x - 1, y) ? 0 : 3),
          gy - 3,
          b.height,
          hi,
          owner,
          out,
        );
      if (!at(x + 1, y))
        p.face(
          gx + TILE + 3,
          gy + TILE + (at(x, y + 1) ? 0 : 3),
          gx + TILE + 3,
          gy - (at(x, y - 1) ? 0 : 3),
          b.height,
          hi,
          owner,
          out,
        );
      if (!at(x - 1, y))
        p.face(
          gx - 3,
          gy - (at(x, y - 1) ? 0 : 3),
          gx - 3,
          gy + TILE + (at(x, y + 1) ? 0 : 3),
          b.height,
          hi,
          owner,
          out,
        );
    }
}

/**
 * How a slope that falls towards (u, v) in the view shows its rows of tiles: pixels of the screen across the rows for one
 * pixel down the slope, and pixels from one row to the next. Rows that lie closer together than three pixels melt into a
 * comb, so a slope seen from the side shows only every second one, or every fourth.
 */
export function tileRows(u: number, v: number): [number, number] {
  // Down the slope the picture moves by (u, down), along the ridge by (v, -u * TILT).
  const down = v * TILT + ROOF_SLOPE;
  const across = Math.abs(u * u * TILT + v * down) / Math.max(Math.abs(v), Math.abs(u) * TILT);
  let row = TILE_ROW * across;
  while (row < 3.4) row *= 2;
  return [across, row];
}

/** Two tiled planes leaning against each other, with rows of tiles and a light ridge. */
function gableRoof(b: Building, p: Plot): void {
  const alongX = b.roof === 'gableX';
  const cx = (b.x + b.w / 2) * TILE;
  const cy = (b.y + b.l / 2) * TILE;
  const half = ((alongX ? b.l : b.w) * TILE) / 2 + 3 + EAVE;
  const len = ((alongX ? b.w : b.l) * TILE) / 2 + 3 + EAVE;
  const ridge = gableAt(b, 0);
  const owner = b.id * 4 + 2;
  const plane = (ax: number, ay: number, bx: number, by: number, nx: number, ny: number): void => {
    const u = nx * p.cos - ny * p.sin;
    const v = nx * p.sin + ny * p.cos;
    const t = roofTones(b, 0.94 - u * 0.12 - v * 0.1);
    const [across, row] = tileRows(u, v);
    const seams = across > 1;
    p.slope(ax, ay, bx, by, half, ridge, ROOF_SLOPE, owner, (s, d) => {
      const at = (half - d) * across;
      const course = Math.floor(at / row);
      const li = Math.floor(s) + (course & 1) * 4;
      if (half - d < 1.4 || s < 1.2 || s > len * 2 - 1.2 || d < 1.3) return t[d < 1.3 ? 3 : 1];
      if (at - course * row < 1) return t[0];
      if (seams && (li & 7) === 0) return t[1];
      return WHITE[((course & 255) << 8) | ((li >> 3) & 255)] > 190 ? t[3] : t[2];
    });
  };
  if (alongX) {
    plane(cx - len, cy, cx + len, cy, 0, 1);
    plane(cx + len, cy, cx - len, cy, 0, -1);
  } else {
    plane(cx, cy + len, cx, cy - len, 1, 0);
    plane(cx, cy - len, cx, cy + len, -1, 0);
  }
}
