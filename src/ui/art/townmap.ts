import { hash2f } from '../../core/rng.ts';
import type { Color } from '../../data/palette.ts';
import { Ground, MAP, type World } from '../../world/grid.ts';
import { bayer, cloud, ink, Paint } from './paint.ts';

/** Border with letters and numbers around the town, in interface pixels. */
export const MARGIN = 11;
/** Explored cells per side of the map; a cell is four tiles wide. */
export const CELLS = 64;

const PAPER = ink('snow');

/** Printed on the sheet for everybody, and what a pencil adds once somebody has been there. */
interface Look {
  print: Color | null;
  tint: Color;
  light: number;
}

const LOOKS: Partial<Record<number, Look>> = {
  [Ground.Grass]: { print: null, tint: 'mint', light: 1.2 },
  [Ground.Field]: { print: null, tint: 'olive', light: 1.4 },
  [Ground.Yard]: { print: null, tint: 'mint', light: 1.2 },
  [Ground.Forest]: { print: 'mint', tint: 'mint', light: 1 },
  [Ground.Tea]: { print: 'mint', tint: 'lime', light: 1.16 },
  [Ground.Water]: { print: 'sky', tint: 'sky', light: 1.08 },
  [Ground.Dirt]: { print: null, tint: 'sand', light: 1.12 },
  [Ground.Mud]: { print: null, tint: 'sand', light: 1.04 },
  [Ground.Gravel]: { print: null, tint: 'sand', light: 1.14 },
  [Ground.Sand]: { print: null, tint: 'sand', light: 1.16 },
  [Ground.Concrete]: { print: null, tint: 'ash', light: 1.22 },
  [Ground.Sidewalk]: { print: null, tint: 'sand', light: 1.2 },
  [Ground.Plank]: { print: null, tint: 'oak', light: 1.1 },
};

/** Houses in one colour, shops in another, everything people came to from far away in a third. */
const HOMES = new Set(['house', 'cabin', 'hotel']);
const YARDS = new Set(['shed', 'garage', 'depot', 'workshop', 'mill', 'barracks', 'guardhouse']);
const PUBLIC = new Set(['station', 'school', 'hospital', 'townhall', 'teaFactory', 'lab', 'towerHut']);

function houseColor(kind: string): Color {
  if (PUBLIC.has(kind)) return 'tile';
  if (HOMES.has(kind)) return 'rose';
  return YARDS.has(kind) ? 'roof' : 'coral';
}

/** Steps to the nearest tile that is not rock, so that the slopes can carry contour lines. */
function heights(w: World): Float32Array {
  const n = MAP;
  const d = new Float32Array(n * n);
  for (let i = 0; i < d.length; i++) d[i] = w.ground[i] === Ground.Rock ? 1e3 : 0;
  const pull = (i: number, j: number, by: number): void => {
    if (d[j] + by < d[i]) d[i] = d[j] + by;
  };
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const i = y * n + x;
      if (x > 0) pull(i, i - 1, 1);
      if (y > 0) pull(i, i - n, 1);
      if (x > 0 && y > 0) pull(i, i - n - 1, 1.41);
      if (x < n - 1 && y > 0) pull(i, i - n + 1, 1.41);
    }
  for (let y = n - 1; y >= 0; y--)
    for (let x = n - 1; x >= 0; x--) {
      const i = y * n + x;
      if (x < n - 1) pull(i, i + 1, 1);
      if (y < n - 1) pull(i, i + n, 1);
      if (x < n - 1 && y < n - 1) pull(i, i + n + 1, 1.41);
      if (x > 0 && y < n - 1) pull(i, i + n - 1, 1.41);
    }
  return d;
}

function smooth(d: Float32Array, x: number, y: number): number {
  const x0 = Math.min(MAP - 2, Math.max(0, Math.floor(x)));
  const y0 = Math.min(MAP - 2, Math.max(0, Math.floor(y)));
  const fx = Math.min(1, Math.max(0, x - x0));
  const fy = Math.min(1, Math.max(0, y - y0));
  const i = y0 * MAP + x0;
  const a = d[i] + (d[i + 1] - d[i]) * fx;
  const b = d[i + MAP] + (d[i + MAP + 1] - d[i + MAP]) * fx;
  return a + (b - a) * fy;
}

/** Explored share around a tile, 0..1, soft enough for a pencil edge. */
function seenAt(seen: Uint8Array, tx: number, ty: number): number {
  const x = tx / 4 - 0.5;
  const y = ty / 4 - 0.5;
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const get = (i: number, j: number): number =>
    i < 0 || j < 0 || i >= CELLS || j >= CELLS ? 0 : seen[j * CELLS + i] ? 1 : 0;
  const a = get(x0, y0) + (get(x0 + 1, y0) - get(x0, y0)) * (x - x0);
  const b = get(x0, y0 + 1) + (get(x0 + 1, y0 + 1) - get(x0, y0 + 1)) * (x - x0);
  return a + (b - a) * (y - y0);
}

export const mapSize = (z: number): number => MAP * z + MARGIN * 2;

/**
 * The town as a plan, z interface pixels per tile. Everything is drawn on white, because the canvas is
 * multiplied with the paper below it: white is where the paper stays bare.
 */
export function drawTown(w: World, seen: Uint8Array, z: number): Paint {
  const size = MAP * z;
  const p = new Paint(size + MARGIN * 2, size + MARGIN * 2);
  p.rect(0, 0, p.w, p.h, PAPER);
  const high = heights(w);
  const tile = (x: number, y: number): number =>
    Math.min(MAP - 1, Math.max(0, y)) * MAP + Math.min(MAP - 1, Math.max(0, x));
  const isRoad = (i: number): boolean => w.ground[i] === Ground.Asphalt;
  const known = new Uint8Array(size * size);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const tx = Math.floor(x / z);
      const ty = Math.floor(y / z);
      const i = ty * MAP + tx;
      const k = seenAt(seen, x / z, y / z) > 0.42 + bayer(x, y) * 0.3 ? 1 : 0;
      known[y * size + x] = k;
      const c = pixel(w, i, tx, ty, x, y, z, k === 1, high);
      if (c !== 0) p.dot(x + MARGIN, y + MARGIN, c);
      // Edges: kerbs and walls lie on the last pixel before the next kind of ground.
      const right = tile(Math.floor((x + 1) / z), ty);
      const below = tile(tx, Math.floor((y + 1) / z));
      if (isRoad(i) !== isRoad(right) || isRoad(i) !== isRoad(below)) {
        if (w.building[i] === 0) p.dot(x + MARGIN, y + MARGIN, k ? ink('bark') : ink('ash', 1.1));
      }
      if (k && (w.building[i] !== w.building[right] || w.building[i] !== w.building[below]))
        p.dot(x + MARGIN, y + MARGIN, ink('umber'));
    }
  trees(p, w, known, size, z);
  frame(p, size);
  return p;
}

function pixel(
  w: World,
  i: number,
  tx: number,
  ty: number,
  x: number,
  y: number,
  z: number,
  known: boolean,
  high: Float32Array,
): number {
  const b = w.building[i];
  if (b !== 0 && known) {
    const def = w.buildings[b - 1];
    // Light falls from the upper left here too: the far sides of a block are hatched.
    const deep = def && (tx - def.x > def.w - 3 || ty - def.y > def.l - 3);
    return ink(houseColor(def?.kind ?? ''), deep ? 0.86 : 1);
  }
  if (b !== 0) return 0;
  const g = w.ground[i];
  if (g === Ground.Asphalt) return known ? ink('cream', 1) : 0;
  if (g === Ground.Rock) {
    const e = (px: number, py: number): number =>
      Math.floor((smooth(high, px / z, py / z) + cloud(px / z / 9, py / z / 9, 5) * 5) / 6);
    const here = e(x, y);
    const line = here !== e(x + 1, y) || here !== e(x, y + 1);
    if (line) return here % 4 === 1 ? ink('oak', 1.02) : ink('sand', 1.08);
    return bayer(x, y) < 0.3 ? ink('sand', 1.2) : 0;
  }
  const look = LOOKS[g];
  if (!look) return 0;
  if (g === Ground.Water) {
    const wave = (y + (Math.floor(x / 6) % 2) * 3) % 6 === 0 && x % 6 < 4;
    if (wave) return ink('signblue', known ? 1.2 : 1.7);
  }
  if (g === Ground.Tea && known && y % 3 === 0 && (x + y) % 5 < 4) return ink('leaf', 1.1);
  if (known) return ink(look.tint, look.light);
  return look.print && bayer(x, y) < 0.5 ? ink(look.print, 1.24) : 0;
}

/** Little trees where there is forest: dots on the printed sheet, drawn ones where somebody has been. */
function trees(p: Paint, w: World, known: Uint8Array, size: number, z: number): void {
  const step = 7;
  for (let gy = 0; gy < size / step; gy++)
    for (let gx = 0; gx < size / step; gx++) {
      const x = gx * step + Math.floor(hash2f(gx, gy, 7) * step);
      const y = gy * step + Math.floor(hash2f(gx, gy, 8) * step);
      if (x < 2 || y < 3 || x >= size - 2 || y >= size - 2) continue;
      if (w.ground[Math.floor(y / z) * MAP + Math.floor(x / z)] !== Ground.Forest) continue;
      const [ox, oy] = [x + MARGIN, y + MARGIN];
      if (known[y * size + x]) {
        p.dot(ox, oy - 2, ink('pine2'));
        p.rect(ox - 1, oy - 1, 3, 2, ink('pine2'));
        p.dot(ox - 1, oy - 1, ink('pine3'));
        p.dot(ox, oy + 1, ink('bark'));
      } else p.rect(ox, oy, 1, 2, ink('mint', 0.86));
    }
}

/** Double line with letters across and numbers down, the way town plans do it. */
function frame(p: Paint, size: number): void {
  const m = MARGIN;
  p.frame(m - 1, m - 1, size + 2, size + 2, ink('umber'));
  p.frame(0, 0, p.w, p.h, ink('umber'));
  const n = 8;
  for (let i = 0; i < n; i++) {
    const at = m + (size * i) / n;
    const mid = Math.round(at + size / n / 2);
    if (i > 0) {
      for (const y of [1, p.h - m + 1]) p.rect(Math.round(at), y, 1, m - 2, ink('umber'));
      for (const x of [1, p.w - m + 1]) p.rect(x, Math.round(at), m - 2, 1, ink('umber'));
    }
    const letter = String.fromCharCode(65 + i);
    const digit = String(i + 1);
    for (const y of [2, p.h - m + 2]) p.write(letter, mid - 2, y, ink('bark'));
    for (const x of [3, p.w - m + 3]) p.write(digit, x, mid - 4, ink('bark'));
  }
}
