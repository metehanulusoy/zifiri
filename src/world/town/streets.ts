import { Ground, MAP } from '../grid.ts';
import { dist } from '../../core/dmath.ts';
import { noiseAt } from './noise.ts';
import { claim, Use, type Site } from './site.ts';

export interface Street {
  x: number;
  y: number;
  len: number;
  dir: 'x' | 'y';
  width: number;
  /** road: asphalt with pavements; lane: narrow asphalt; cobble: stone paving without a kerb. */
  kind: 'road' | 'lane' | 'cobble';
  /** Lamps stand here. */
  lamps?: boolean;
}

/** The road network. Places are fixed; what stands along them changes with the seed. */
// prettier-ignore
export const STREETS: readonly Street[] = [
  // Main road from the tunnel in the north down to the landslide in the south.
  { x: 138, y:  13, len:  73, dir: 'y', width: 4, kind: 'road' },
  { x: 138, y:  82, len:  12, dir: 'x', width: 4, kind: 'road' },
  { x: 146, y:  82, len: 100, dir: 'y', width: 4, kind: 'road', lamps: true },
  { x: 146, y: 178, len:  12, dir: 'x', width: 4, kind: 'road' },
  { x: 154, y: 178, len:  72, dir: 'y', width: 4, kind: 'road' },
  // West street, past the station towards the hill.
  { x: 100, y: 142, len:  50, dir: 'x', width: 4, kind: 'road', lamps: true },
  { x: 100, y: 142, len:  10, dir: 'y', width: 4, kind: 'road' },
  { x:  36, y: 148, len:  68, dir: 'x', width: 4, kind: 'road', lamps: true },
  // Market street and the works in the east.
  { x: 146, y: 142, len:  56, dir: 'x', width: 4, kind: 'road', lamps: true },
  { x: 198, y: 112, len:  34, dir: 'y', width: 4, kind: 'road' },
  { x: 198, y: 132, len:  42, dir: 'x', width: 4, kind: 'road' },
  { x: 146, y: 112, len:  56, dir: 'x', width: 4, kind: 'road', lamps: true },
  // School street.
  { x:  56, y: 100, len:  94, dir: 'x', width: 3, kind: 'lane', lamps: true },
  // Hospital road and its loop down to the works.
  { x: 138, y:  64, len:  80, dir: 'x', width: 4, kind: 'road', lamps: true },
  { x: 214, y:  64, len:  72, dir: 'y', width: 4, kind: 'road' },
  // Tea factory drive.
  { x: 120, y: 214, len:  38, dir: 'x', width: 4, kind: 'road' },
  // Lanes of the two quarters.
  { x:  84, y: 100, len:  50, dir: 'y', width: 3, kind: 'cobble' },
  { x:  56, y: 100, len:  50, dir: 'y', width: 3, kind: 'cobble' },
  { x:  56, y: 124, len:  30, dir: 'x', width: 3, kind: 'cobble' },
  { x: 122, y: 145, len:  28, dir: 'y', width: 3, kind: 'cobble' },
  { x:  96, y: 151, len:  48, dir: 'y', width: 3, kind: 'cobble' },
  { x:  64, y: 151, len:  48, dir: 'y', width: 3, kind: 'cobble' },
  { x:  44, y: 172, len: 103, dir: 'x', width: 3, kind: 'cobble' },
  { x:  64, y: 196, len:  35, dir: 'x', width: 3, kind: 'cobble' },
];

export function streetRect(t: Street): { x: number; y: number; w: number; l: number } {
  return t.dir === 'x' ? { x: t.x, y: t.y, w: t.len, l: t.width } : { x: t.x, y: t.y, w: t.width, l: t.len };
}

export function layStreets(s: Site): void {
  const { w, use } = s;
  const paved = new Uint8Array(MAP * MAP);
  for (const t of STREETS) {
    const r = streetRect(t);
    for (let y = r.y; y < r.y + r.l; y++)
      for (let x = r.x; x < r.x + r.w; x++) {
        const i = y * MAP + x;
        const crossing = use[i] === Use.Road;
        if (t.kind === 'cobble') {
          if (crossing) continue;
          w.ground[i] = Ground.Sidewalk;
          use[i] = Use.Road;
          continue;
        }
        w.ground[i] = Ground.Asphalt;
        use[i] = Use.Road;
        if (t.kind === 'road') paved[i] = 1;
        // A dashed line only on wide roads and never through a junction.
        const middle = t.width >= 4 && (t.dir === 'x' ? y - t.y : x - t.x) === t.width >> 1;
        w.mark[i] = crossing || !middle ? 0 : t.dir === 'x' ? 1 : 2;
      }
  }
  kerbs(s, paved);
  for (const [x, y, dir] of CROSSINGS) stripes(s, x, y, dir);
}

/** Pavement on every free tile that touches a wide road, corners included. */
function kerbs(s: Site, paved: Uint8Array): void {
  const { w, use } = s;
  for (let y = 1; y < MAP - 1; y++)
    for (let x = 1; x < MAP - 1; x++) {
      const i = y * MAP + x;
      if (use[i] === Use.Road) continue;
      const near =
        paved[i - 1] |
        paved[i + 1] |
        paved[i - MAP] |
        paved[i + MAP] |
        paved[i - MAP - 1] |
        paved[i - MAP + 1] |
        paved[i + MAP - 1] |
        paved[i + MAP + 1];
      if (near === 0) continue;
      w.ground[i] = Ground.Sidewalk;
      use[i] = Use.Pave;
    }
}

/** Zebra crossings: corner tile and the direction people walk. */
const CROSSINGS: readonly (readonly [number, number, 'x' | 'y'])[] = [
  [146, 138, 'x'],
  [146, 118, 'x'],
  [142, 142, 'y'],
  [152, 142, 'y'],
  [174, 142, 'y'],
  [172, 112, 'y'],
  [190, 64, 'y'],
  [146, 172, 'x'],
  [70, 148, 'y'],
];

function stripes(s: Site, x0: number, y0: number, dir: 'x' | 'y'): void {
  const { w, use } = s;
  const [wide, long] = dir === 'x' ? [4, 2] : [2, 4];
  for (let y = y0; y < y0 + long; y++)
    for (let x = x0; x < x0 + wide; x++) {
      const i = y * MAP + x;
      if (use[i] === Use.Road && w.ground[i] === Ground.Asphalt) w.mark[i] = dir === 'x' ? 4 : 8;
    }
}

export interface Track {
  points: readonly (readonly [number, number])[];
  /** Half width in tiles. */
  half: number;
  ground: number;
  use: number;
  /** How far the line may wander from the straight one, in tiles. */
  sway: number;
}

/**
 * Forest road or footpath along a polyline, bent by noise so that it never looks drawn with a ruler.
 * Water and built ground are left alone.
 */
export function layTrack(s: Site, t: Track, seed: number): void {
  const { w, use } = s;
  let total = 0;
  for (let k = 0; k + 1 < t.points.length; k++) {
    const [ax, ay] = t.points[k];
    const [bx, by] = t.points[k + 1];
    const len = dist(bx - ax, by - ay);
    const n = Math.ceil(len * 2);
    for (let q = 0; q <= n; q++) {
      const f = q / n;
      // The ends stay put, so that tracks meet the roads they belong to.
      const ends = Math.min(
        1,
        Math.min(k === 0 ? f * len : 99, k + 2 === t.points.length ? (1 - f) * len : 99) / 6,
      );
      const sway = (noiseAt(total + f * len, k * 0.01, 9, seed) - 0.5) * 2 * t.sway * ends;
      const cx = ax + (bx - ax) * f - ((by - ay) / len) * sway;
      const cy = ay + (by - ay) * f + ((bx - ax) / len) * sway;
      brush(cx, cy);
    }
    total += len;
  }

  function brush(cx: number, cy: number): void {
    const h = t.half;
    for (let y = Math.floor(cy - h); y <= Math.floor(cy + h); y++)
      for (let x = Math.floor(cx - h); x <= Math.floor(cx + h); x++) {
        if (x < 1 || y < 1 || x >= MAP - 1 || y >= MAP - 1) continue;
        if (dist(x + 0.5 - cx, y + 0.5 - cy) > h + 0.35) continue;
        const i = y * MAP + x;
        if (use[i] === Use.Road || use[i] === Use.Water || w.building[i] !== 0) continue;
        if (use[i] === Use.Pave) {
          // The kerb is lowered where a track leaves the road.
          use[i] = Use.Way;
          continue;
        }
        w.ground[i] = t.ground;
        use[i] = t.use;
      }
  }
}

/**
 * Straight path from a point outwards until it meets a street, a pavement or another path.
 * Returns the length, or -1 when something stands in the way within `max` tiles.
 */
export function layPath(s: Site, x: number, y: number, side: number, ground: number, wide = 1, max = 24): number {
  const { use, w } = s;
  const alongX = side === 1 || side === 3;
  const dx = side === 1 ? 1 : side === 3 ? -1 : 0;
  const dy = side === 2 ? 1 : side === 0 ? -1 : 0;
  let n = 0;
  for (; n < max; n++) {
    const u = use[(y + dy * n) * MAP + x + dx * n];
    if (u === Use.Road || u === Use.Pave) break;
    if (u === Use.Water || u === Use.Wall || w.building[(y + dy * n) * MAP + x + dx * n] !== 0) return -1;
  }
  if (n === max) return -1;
  for (let k = 0; k < n; k++)
    for (let b = 0; b < wide; b++)
      claim(s, { x: x + dx * k + (alongX ? 0 : b), y: y + dy * k + (alongX ? b : 0), w: 1, l: 1 }, Use.Way, ground);
  return n;
}
