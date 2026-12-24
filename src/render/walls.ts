import { BASE, type Color } from '../data/palette.ts';
import { Edge, EDGE_IS_WALL, MAP, TILE, WALL_H, type Building, type SideId, type World } from '../world/grid.ts';
import type { Chalk } from './chalk.ts';
import { FACE_LIGHT, FLAG, hex, shade } from './color.ts';
import { glyphOf } from './font.ts';
import { ROUGH, WHITE } from './noise.ts';
import type { Plot } from './raster.ts';

const HALF = 3;
/** Near walls are cut to this height while somebody is inside. */
export const STUB = 8;
export const PARTITION_H = 12;
/** Rise of gable roofs per pixel. */
export const ROOF_SLOPE = 0.6;

type Shader = (s: number, z: number, face: number) => number;

const cache = new Map<string, Uint32Array>();

/** Four tones of a colour for one wall direction: joint, dark, plain, light. */
function tones(color: Color, face: number, flags = 0): Uint32Array {
  const key = `${color}|${face}|${flags}`;
  let t = cache.get(key);
  if (!t) {
    const k = FACE_LIGHT[face];
    const f = ((flags | face) << 24) >>> 0;
    t = new Uint32Array([0.68, 0.9, 1, 1.09].map(l => (hex(shade(BASE[color], k * l)) | f) >>> 0));
    cache.set(key, t);
  }
  return t;
}

export function flat(color: Color, k: number, flags: number): number {
  return (hex(shade(BASE[color], k)) | (flags << 24)) >>> 0;
}

function pattern(b: Building, s: number, z: number, t: Uint32Array): number {
  const si = Math.floor(s) + 4096;
  const w = WHITE[(((z * 7) & 255) << 8) | (si & 255)];
  switch (b.pattern) {
    case 'brick': {
      const row = z >> 2;
      const x = si + (row & 1) * 4;
      if ((z & 3) === 0) return t[1];
      if ((x & 7) === 0) return t[1];
      return WHITE[((row & 255) << 8) | ((x >> 3) & 255)] > 196 ? t[3] : t[2];
    }
    case 'plank':
      return z % 5 === 0 ? t[0] : w > 236 ? t[1] : t[2];
    case 'panel':
      return si % 6 === 0 ? t[1] : si % 6 === 1 ? t[3] : t[2];
    case 'stone': {
      const row = Math.floor(z / 5);
      const x = si + (row & 1) * 5 + (WHITE[row * 31] & 3);
      if (z % 5 === 0 || x % 9 === 0) return t[0];
      return WHITE[((row & 255) << 8) | (Math.floor(x / 9) & 255)] > 128 ? t[3] : t[1];
    }
    case 'tiles':
      return z % 6 === 0 || si % 6 === 0 ? t[1] : t[3];
    case 'concrete':
      return si % 32 === 0 || z === 15 ? t[1] : ROUGH[(((z * 3) & 255) << 8) | (si & 255)] > 168 ? t[1] : t[2];
    default:
      return w > 246 ? t[1] : ROUGH[(((z * 2) & 255) << 8) | (si & 255)] > 186 ? t[3] : t[2];
  }
}

const GOODS: Color[] = ['leaf', 'red', 'mustard', 'bone', 'orange', 'signgreen'];

/** What fills one tile of wall: solid, or an opening with a window, door or shutter in it. */
function opening(
  kind: number,
  b: Building,
  s: number,
  z: number,
  face: number,
  lit: boolean,
  prev: boolean,
  next: boolean,
): number {
  const x = Math.floor(s);
  switch (kind) {
    case Edge.Window:
    case Edge.WindowBroken:
    case Edge.Boarded:
    case Edge.Bars: {
      if (x < 3 || x > 12 || z < 10 || z > 22) return -1;
      const fr = tones(b.frame, face);
      if (x === 3 || x === 12 || z === 10 || z === 22) return fr[2];
      if (kind === Edge.Boarded) {
        const plank = tones('wood', face);
        if ((z + (x >> 2)) % 5 < 3) return plank[1 + ((x + z) & 1)];
        return flat('ink', 1, face);
      }
      if (kind === Edge.WindowBroken) {
        if ((x === 4 && z < 14) || (x === 11 && z > 18) || (z === 11 && x < 7) || (x === 5 && z === 13))
          return flat('glass', 0.9, face);
        return flat('ink', 1.1, face);
      }
      if (x === 7 || x === 8 || z === 16) return fr[1];
      if (kind === Edge.Bars && x % 2 === 0) return tones('steel', face)[2];
      if (lit) return flat(z > 16 ? 'cream' : 'gold', 1, FLAG.GLOW | face);
      return (x + z) % 9 < 2 ? flat('glass', 0.8, face) : flat('glassd', 1, face);
    }
    case Edge.Door:
    case Edge.DoorLocked:
    case Edge.DoorOpen:
    case Edge.DoorBroken: {
      if (x < 2 || x > 13 || z > 22) return -1;
      const fr = tones(b.frame, face);
      if (x === 2 || x === 13 || z === 22) return fr[1];
      if (kind === Edge.DoorOpen || kind === Edge.DoorBroken) return 0;
      const d = tones(b.kind === 'house' ? 'bark' : 'umber', face);
      if (x === 11 && z === 10) return tones('mustard', face)[2];
      if ((x === 4 || x === 10) && z > 3 && z < 19 && z !== 11) return d[1];
      return z === 0 ? d[0] : d[2];
    }
    case Edge.Garage: {
      if ((x < 2 && !prev) || (x > 13 && !next) || z > 23)
        return x >= 0 && x < 16 && z < 26 ? tones(b.trim, face)[2] : -1;
      const g = tones('brick', face);
      // The bays behind the doors stay dark even when the house is lit.
      if (z >= 16 && z <= 19 && x % 5 > 0 && x % 5 < 4) return flat('glassd', z === 19 ? 1.5 : 1, face);
      return z % 4 === 0 ? g[0] : g[3];
    }
    case Edge.GarageOpen:
      if ((x < 2 && !prev) || (x > 13 && !next) || z > 23)
        return x >= 0 && x < 16 && z < 26 ? tones(b.trim, face)[2] : -1;
      return z > 20 ? tones('brick', face)[1 + (z & 1)] : 0;
    case Edge.Shop:
    case Edge.ShopBroken: {
      if (z < 4 || z > 20) return -1;
      const fr = tones(b.frame, face);
      if ((x < 1 && !prev) || (x > 14 && !next) || z === 4 || z === 20) return fr[0];
      if (x === 0) return fr[1];
      if (z < 11) {
        const n = WHITE[((Math.floor(s / 3) * 53 + b.id * 17) & 255) * 256 + (z >> 2) * 11];
        if (kind === Edge.Shop || n > 170)
          return flat(GOODS[n % GOODS.length], 0.86 * FACE_LIGHT[face] + 0.1, face);
      }
      if (kind === Edge.ShopBroken) return (x + z * 2) % 13 === 0 ? flat('glass', 1, face) : flat('ink', 1.1, face);
      if (lit) return flat('cream', 0.92, FLAG.GLOW | face);
      return (x + z) % 14 < 2 ? flat('glass', 0.8, face) : flat('glassd', 1, face);
    }
    default:
      return -1;
  }
}

/** Shader for one tile of wall seen from outside or from inside. */
export function wallShader(
  b: Building,
  kind: number,
  inside: boolean,
  along: number,
  prev: boolean,
  next: boolean,
  height: number,
  lit: boolean,
): Shader {
  const color = inside ? b.inner : b.wall;
  return (s, z, face) => {
    const o = opening(kind, b, s, z, face, lit, prev, next);
    if (o >= 0) return o;
    const t = tones(color, face);
    if (inside)
      return z < 3
        ? tones(b.frame, face)[1]
        : z === 3
          ? t[0]
          : WHITE[((z & 255) << 8) | ((s + along) & 255)] > 248
            ? t[1]
            : t[2];
    if (z < 4) return tones('feltd', face)[z === 3 ? 1 : 2];
    if (b.roof === 'flat' && z >= height - 3) return tones(b.trim, face)[2];
    if (b.roof !== 'flat' && z === height - 5) return tones(b.trim, face)[1];
    return pattern(b, along + s, z, t);
  };
}

/** Outer sides of a building as [ax, ay, bx, by] from left to right when seen from outside. */
export function sideLine(b: Building, side: SideId, out: number): [number, number, number, number] {
  const x0 = b.x * TILE - out;
  const y0 = b.y * TILE - out;
  const x1 = (b.x + b.w) * TILE + out;
  const y1 = (b.y + b.l) * TILE + out;
  if (side === 2) return [x0, y1, x1, y1];
  if (side === 0) return [x1, y0, x0, y0];
  if (side === 1) return [x1, y1, x1, y0];
  return [x0, y0, x0, y1];
}

/** Draws the wall on one tile edge. `upper` is the full outside view, `base` what stays when the roof lifts. */
export function drawEdge(
  w: World,
  base: Plot,
  upper: Plot,
  tx: number,
  ty: number,
  north: boolean,
  chalk: Chalk | null = null,
): void {
  const i = ty * MAP + tx;
  const list = north ? w.edgeN : w.edgeW;
  const kind = list[i];
  if (EDGE_IS_WALL[kind] === 0) return;
  const step = north ? 1 : MAP;
  const here = w.building[i];
  const there = north ? (ty > 0 ? w.building[i - MAP] : 0) : tx > 0 ? w.building[i - 1] : 0;
  const id = here || there;
  if (id === 0) return;
  const b = w.buildings[id - 1];
  const prev = (north ? tx > 0 : ty > 0) ? list[i - step] : 0;
  const next = (north ? tx < MAP - 1 : ty < MAP - 1) ? list[i + step] : 0;
  const e0 = EDGE_IS_WALL[prev] ? 0 : HALF;
  const e1 = EDGE_IS_WALL[next] ? 0 : HALF;
  const gx = tx * TILE;
  const gy = ty * TILE;
  const owner = id * 4 + 1;
  const same = (k: number): boolean => k === kind;

  // Left-to-right as seen from each side; the side with the larger coordinate runs forwards.
  const run = north ? gx : gy;
  const sides = [
    { inside: here !== 0, front: true, tile: here },
    { inside: there !== 0, front: false, tile: there },
  ];
  for (const side of sides) {
    const forward = north ? side.front : !side.front;
    const a = forward ? run - e0 : run + TILE + e1;
    const z = forward ? run + TILE + e1 : run - e0;
    const off = side.front ? HALF : -HALF;
    const p: [number, number, number, number] = north ? [a, gy + off, z, gy + off] : [gx + off, a, gx + off, z];
    const lead = forward ? e0 : e1;
    const along = forward ? run : -run - TILE;
    const partition = here !== 0 && there !== 0;
    const height = partition ? PARTITION_H : WALL_H;
    const sh = wallShader(
      b,
      kind,
      side.inside,
      along,
      same(forward ? prev : next),
      same(forward ? next : prev),
      b.height,
      b.lit && !side.inside,
    );
    const written = partition ? null : chalk?.on(north, i, side.inside);
    // Charcoal on a light wall, chalk on a dark one.
    const color = ((BASE[side.inside ? b.inner : b.wall] >> 8) & 255) > 110 ? 'ink' : 'bone';
    const shader: Shader = (s, h, f) => (written?.(s - lead, h) ? tones(color, f)[2] : sh(s - lead, h, f));
    if (partition) {
      base.face(...p, 0, height, owner, shader);
    } else if (side.inside) {
      base.face(...p, 0, height, owner, shader);
    } else {
      base.face(...p, 0, STUB, owner, shader);
      const slope = gableTop(b, north, forward, lead, run);
      upper.face(...p, 0, slope ? 200 : b.height, owner, shader, slope);
    }
  }
  // Cut surfaces and free ends.
  const x0 = north ? gx - e0 : gx - HALF;
  const x1 = north ? gx + TILE + e1 : gx + HALF;
  const y0 = north ? gy - HALF : gy - e0;
  const y1 = north ? gy + HALF : gy + TILE + e1;
  const partition = here !== 0 && there !== 0;
  const nearSide = north ? (here === 0 ? 1 : -1) * base.cos : (here === 0 ? 1 : -1) * base.sin;
  const h = partition ? PARTITION_H : nearSide > 0 ? STUB : WALL_H;
  const open = kind === Edge.DoorOpen || kind === Edge.DoorBroken || kind === Edge.GarageOpen;
  const capTone = flat(partition ? 'ash' : 'slate', partition ? 0.95 : 0.7, 0);
  if (open) {
    const m = north ? [x0, y0, gx + 2, y1, gx + 14, y0, x1, y1] : [x0, y0, x1, gy + 2, x0, gy + 14, x1, y1];
    base.top(m[0], m[1], m[2], m[3], h - 1, owner, () => capTone);
    base.top(m[4], m[5], m[6], m[7], h - 1, owner, () => capTone);
  } else base.top(x0, y0, x1, y1, h - 1, owner, () => capTone);
  const end: Shader = (_s, _z, f) => tones(partition ? b.inner : b.wall, f)[1];
  if (e0)
    base.face(
      ...((north ? [x0, y0, x0, y1] : [x1, y0, x0, y0]) as [number, number, number, number]),
      0,
      h,
      owner,
      end,
    );
  if (e1)
    base.face(
      ...((north ? [x1, y1, x1, y0] : [x0, y1, x1, y1]) as [number, number, number, number]),
      0,
      h,
      owner,
      end,
    );
}

/** Height of a gable roof above a point on the wall line, so end walls grow into a triangle. */
export function gableAt(b: Building, d: number): number {
  const half = ((b.roof === 'gableX' ? b.l : b.w) * TILE) / 2 + HALF;
  return b.height - 1 + (half - Math.abs(d)) * ROOF_SLOPE;
}

function gableTop(
  b: Building,
  north: boolean,
  forward: boolean,
  lead: number,
  run: number,
): ((s: number) => number) | null {
  if (b.roof === 'flat' || b.roof === 'none') return null;
  const end = b.roof === 'gableX' ? !north : north;
  if (!end) return null;
  const mid = b.roof === 'gableX' ? (b.y + b.l / 2) * TILE : (b.x + b.w / 2) * TILE;
  return s => {
    const at = forward ? run - lead + s : run + TILE + lead - s;
    return gableAt(b, at - mid);
  };
}

/** Sign board with its lettering, standing on the edge of the roof. */
export function drawSigns(b: Building, upper: Plot): void {
  for (const sign of b.signs) {
    const [ax, ay, bx, by] = sideLine(b, sign.side, 0);
    const len = Math.hypot(bx - ax, by - ay);
    const dx = (bx - ax) / len;
    const dy = (by - ay) / len;
    const nx = -dy * 5;
    const ny = dx * 5;
    const s0 = sign.from * TILE;
    const width = sign.width * TILE;
    const text = sign.text;
    // Letters twice as large where the board is long enough for them.
    const small = letterColumns(text);
    const big = small.length * 2 - 2 <= width - 6;
    const k = big ? 2 : 1;
    const rows = big ? BIG_ROWS : LETTER_ROWS;
    const z0 = b.height - 5;
    const z1 = z0 + rows.length + 2;
    const cols = big ? doubled(text) : small;
    const lead = Math.floor((width - cols.length + k) / 2);
    const glow = sign.lit ? FLAG.GLOW : 0;
    upper.face(
      ax + dx * s0 + nx,
      ay + dy * s0 + ny,
      ax + dx * (s0 + width) + nx,
      ay + dy * (s0 + width) + ny,
      z0,
      z1,
      b.id * 4 + 3,
      (s, z, f) => {
        const x = Math.floor(s) - lead;
        const row = rows[z1 - 2 - z] ?? -1;
        if (x >= 0 && x < cols.length && row >= 0 && (cols[x] >> row) & 1)
          return flat(sign.ink, sign.lit ? 1 : 0.96, f | glow);
        const t = tones(sign.back, f);
        return z === z0 || z === z1 - 1 ? t[0] : t[2];
      },
    );
    const lo = Math.min(ax + dx * s0, ax + dx * (s0 + width));
    const hi = Math.max(ax + dx * s0, ax + dx * (s0 + width));
    const lo2 = Math.min(ay + dy * s0, ay + dy * (s0 + width));
    const hi2 = Math.max(ay + dy * s0, ay + dy * (s0 + width));
    upper.top(
      Math.min(lo, lo + nx),
      Math.min(lo2, lo2 + ny),
      Math.max(hi, hi + nx),
      Math.max(hi2, hi2 + ny),
      z1 - 1,
      b.id * 4 + 3,
      () => flat(sign.back, 0.8, 0),
    );
  }
}

/** Glyph row for each pixel below the top of a sign: capitals are stretched from seven to ten rows. */
const LETTER_ROWS = [0, 1, 2, 3, 3, 4, 5, 5, 6, 7, 7, 8, 9, 10];

/** The same for large letters: every row twice, accents and tails once. */
const BIG_ROWS = [0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 10];

/** Large lettering with strokes two pixels wide. */
function doubled(text: string): number[] {
  const out: number[] = [];
  for (const ch of text) {
    const g = glyphOf(ch);
    for (let c = 0; c < g.w; c++) {
      let bits = 0;
      for (let r = 0; r < g.rows.length; r++) if ((g.rows[r] >> c) & 1) bits |= 1 << r;
      out.push(bits, bits);
    }
    out.push(0, 0);
  }
  return out;
}

/** Bold lettering: every glyph column is drawn twice as wide. Returns one bit mask per column. */
function letterColumns(text: string): number[] {
  const out: number[] = [];
  for (const ch of text) {
    const g = glyphOf(ch);
    const start = out.length;
    for (let c = 0; c <= g.w; c++) {
      let bits = 0;
      for (let r = 0; r < g.rows.length; r++)
        if ((g.rows[r] >> c) & 1 || (c > 0 && (g.rows[r] >> (c - 1)) & 1)) bits |= 1 << r;
      out[start + c] = bits;
    }
    out.push(0);
  }
  return out;
}

/** Striped cloth over a shop front with a scalloped hem. */
export function drawAwnings(b: Building, upper: Plot): void {
  for (const a of b.awnings) {
    const [ax, ay, bx, by] = sideLine(b, a.side, HALF);
    const len = Math.hypot(bx - ax, by - ay);
    const dx = (bx - ax) / len;
    const dy = (by - ay) / len;
    const s0 = a.from * TILE + HALF;
    const wide = a.width * TILE;
    const owner = b.id * 4 + 2;
    const at = (s: number, t: number): [number, number] => [ax + dx * s - dy * t, ay + dy * s + dx * t];
    const depth = 9;
    const stripe = (s: number): boolean => ((s >> 2) & 1) === 0;
    upper.slope(...at(s0, 0), ...at(s0 + wide, 0), depth, 25, 0.55, owner, (s, t) =>
      flat(stripe(s) ? a.color : 'snow', stripe(s) ? 1.06 - t * 0.012 : 0.98 - t * 0.01, 3),
    );
    upper.face(...at(s0, depth), ...at(s0 + wide, depth), 17, 21, owner, (s, z, f) => {
      if (z === 17 && (s & 3) === 0) return 0;
      return flat(stripe(s) ? a.color : 'snow', 0.8, f);
    });
  }
}
