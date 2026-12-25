import { BASE, type Color } from '../data/palette.ts';
import { EDGE_IS_WALL, Ground, MAP, TILE, type World } from '../world/grid.ts';
import { SHADOW_X, SHADOW_Y, TILT } from './bake.ts';
import { FLAG, hex, shade } from './color.ts';
import { BAYER } from './composite.ts';
import { CRACKS, ROUGH, SOFT, WHITE } from './noise.ts';
import { waterAt } from './water.ts';

/** Side of a scenery chunk on the view plane, in pixels. */
export const CHUNK = 128;

const G = (FLAG.GROUND << 24) >>> 0;

function ramp(color: Color, ...levels: number[]): Uint32Array {
  return new Uint32Array(levels.map(f => (hex(shade(BASE[color], f)) | G) >>> 0));
}

const GRASS = ramp('leaf', 0.72, 0.79, 0.88, 0.97);
const FOREST = ramp('moss', 0.62, 0.74, 0.86, 1);
const FIELD = ramp('olive', 0.62, 0.72, 0.82, 0.92);
const DIRT = ramp('bark', 0.92, 1.05, 1.18, 1.32);
const MUD = ramp('umber', 0.92, 1.05, 1.2, 1.35);
const ASPHALT = ramp('iron', 0.9, 0.98, 1.1, 1.2);
const WALK = ramp('felt', 0.86, 0.95, 1.04, 1.12);
const WALK_LINE = ramp('feltd', 0.8, 0.88, 0.94, 1);
const CURB = ramp('cream', 0.78, 0.86, 0.92, 0.97);
const YARD = ramp('feltd', 1.08, 1.18, 1.28, 1.38);
const YARD_LINE = ramp('feltd', 0.72, 0.78, 0.84, 0.9);
const GRAVEL = ramp('steel', 0.8, 0.92, 1.04, 1.2);
const SAND = ramp('sand', 0.82, 0.89, 0.95, 1.02);
const TEA = ramp('bark', 0.72, 0.82, 0.92, 1);
const CONCRETE = ramp('steel', 0.92, 1.0, 1.08, 1.16);
const WOOD = ramp('wood', 0.78, 0.88, 0.97, 1.06);
const PLANK = ramp('oak', 0.7, 0.78, 0.86, 0.94);
const TILES = ramp('bone', 0.8, 0.86, 0.92, 0.98);
const TILES_B = ramp('mint', 0.72, 0.78, 0.84, 0.9);
const CARPET = ramp('brick', 0.74, 0.82, 0.9, 0.98);
const CARPET_B = ramp('mustard', 0.7, 0.78, 0.86, 0.94);
const LINO = ramp('sky', 0.68, 0.74, 0.8, 0.86);
const LINO_B = ramp('bone', 0.74, 0.8, 0.86, 0.92);
const ROCK = ramp('slate', 0.72, 0.86, 1, 1.18);
const METAL = ramp('steel', 0.7, 0.78, 0.86, 0.96);
const PAINT = ramp('cream', 0.94, 1, 1.04, 1.08);
const TUFT = (hex(BASE.lime) | G) >>> 0;
const TUFT_DARK = (hex(shade(BASE.leaf, 0.62)) | G) >>> 0;
const FLOWER = (hex(BASE.gold) | G) >>> 0;
const LEAF = (hex(BASE.sand) | G) >>> 0;
const NEEDLE = (hex(shade(BASE.bark, 1.1)) | G) >>> 0;

/** Soft-edged materials wander into each other; hard ones keep straight borders. */
const NATURAL = new Uint8Array(32);
for (const k of [
  Ground.Grass,
  Ground.Forest,
  Ground.Dirt,
  Ground.Mud,
  Ground.Sand,
  Ground.Water,
  Ground.Field,
  Ground.Gravel,
  Ground.Rock,
  Ground.Tea,
])
  NATURAL[k] = 1;

const INDOOR = (FLAG.INDOOR << 24) >>> 0;
/** Side of the map in pixels. */
const SIDE = MAP * TILE;

/** What lies at a pixel that is on the map: at their borders soft materials wander into one another. */
function kindAt(ground: Uint8Array, ix: number, iy: number): number {
  const kind = ground[(iy >> 4) * MAP + (ix >> 4)];
  if (NATURAL[kind] === 0) return kind;
  const n = ((iy & 255) << 8) | (ix & 255);
  const jx = (ix + ((ROUGH[n] - 127) >> 4)) >> 4;
  const jy = (iy + ((ROUGH[(n + 20011) & 65535] - 127) >> 4)) >> 4;
  if (jx < 0 || jy < 0 || jx >= MAP || jy >= MAP) return kind;
  const other = ground[jy * MAP + jx];
  return NATURAL[other] === 1 ? other : kind;
}

/** How wet it must be, 1 to 6, before a spot turns into a puddle; 0 means never. Open water is 7. */
function puddle(x: number, y: number, limit: number): number {
  const n = SOFT[(((y * 1.4) & 255) << 8) | ((x * 1.4) & 255)];
  if (n > limit) return 0;
  return 1 + Math.min(5, ((n * 6) / limit) | 0);
}

/**
 * Paints flat ground for some rows of a view-plane chunk. (u0, v0) is its corner; cos and sin belong to the
 * camera angle. The caller adds walls, props and shadows afterwards.
 */
export function paintGround(
  w: World,
  u0: number,
  v0: number,
  cos: number,
  sin: number,
  C: Uint32Array,
  from: number,
  to: number,
): void {
  const { ground, mark, building } = w;
  const land = (x: number, y: number): boolean =>
    x >= 0 && y >= 0 && x < SIDE && y < SIDE && kindAt(ground, Math.floor(x), Math.floor(y)) !== Ground.Water;
  let o = from * CHUNK;
  for (let py = from; py < to; py++) {
    const wv = (v0 + py + 0.5) / TILT;
    let x = (u0 + 0.5) * cos + wv * sin;
    let y = -(u0 + 0.5) * sin + wv * cos;
    const br = ((py + v0) & 3) << 2;
    for (let px = 0; px < CHUNK; px++, o++, x += cos, y -= sin) {
      const ix = Math.floor(x);
      const iy = Math.floor(y);
      let tx = ix >> 4;
      let ty = iy >> 4;
      if (tx < 0 || ty < 0 || tx >= MAP || ty >= MAP) {
        C[o] = ROCK[0];
        continue;
      }
      let t = ty * MAP + tx;
      const kind = kindAt(ground, ix, iy);
      const n = ((iy & 255) << 8) | (ix & 255);
      const b = BAYER[br | ((px + u0) & 3)] / 16;
      const soft = SOFT[(((iy >> 1) & 255) << 8) | ((ix >> 1) & 255)] / 255;
      const fx = ix & 15;
      const fy = iy & 15;
      let c: number;
      switch (kind) {
        case Ground.Grass:
          c = GRASS[tone(soft * 2.6 + 0.25, b)];
          break;
        case Ground.Forest: {
          c = FOREST[tone(soft * 2.4 + ROUGH[n] / 400, b)];
          if (WHITE[n] > 249) c = NEEDLE;
          break;
        }
        case Ground.Field:
          c = FIELD[tone(soft * 1.4 + ((iy >> 2) & 1) * 1.1 + 0.2, b)];
          break;
        case Ground.Dirt:
          c = DIRT[tone(soft * 2 + ROUGH[n] / 340, b)];
          if (WHITE[n] > 251) c = GRAVEL[2];
          c = wet(c, puddle(x, y, 84));
          break;
        case Ground.Mud:
          c = MUD[tone(soft * 1.8 + ROUGH[n] / 300, b)];
          c = wet(c, puddle(x, y, 104));
          break;
        case Ground.Asphalt: {
          c = ASPHALT[tone(soft * 1.9 + ROUGH[n] / 560, b)];
          if (CRACKS[n] === 1) c = soft < 0.55 ? darkLine : ASPHALT[0];
          const m = mark[t];
          if (m !== 0) c = paint(m, x, y, fx, fy, n, c);
          c = wet(c, puddle(x, y, 92));
          break;
        }
        case Ground.Sidewalk:
          c = sidewalk(ground, tx, ty, fx, fy, n, soft, b);
          if ((c & 0xffffff) !== (CURB[2] & 0xffffff)) c = wet(c, puddle(x, y, 52));
          break;
        case Ground.Yard: {
          const slab = WHITE[(((iy >> 5) & 255) << 8) | ((ix >> 5) & 255)] / 255;
          const line = (ix & 31) === 0 || (iy & 31) === 0;
          c = line ? YARD_LINE[1] : YARD[tone(soft * 1.5 + slab * 0.9 + ROUGH[n] / 700, b)];
          if (!line && CRACKS[(n + 5000) & 65535] === 1 && soft < 0.35) c = YARD_LINE[2];
          c = wet(c, puddle(x, y, 66));
          break;
        }
        case Ground.Gravel:
          c = GRAVEL[tone(WHITE[(((iy >> 1) & 255) << 8) | ((ix >> 1) & 255)] / 105 + soft * 0.8, b)];
          break;
        case Ground.Sand:
          c = SAND[tone(soft * 2 + ROUGH[n] / 500, b)];
          break;
        case Ground.Water:
          c = waterAt(w, x, y, cos, sin, land, soft, b);
          break;
        case Ground.Tea:
          c = TEA[tone(soft * 2 + 0.3, b)];
          break;
        case Ground.Rock:
          c = ROCK[tone(ROUGH[n] / 110 + soft, b)];
          break;
        default:
          c = floor(kind, ix, iy, n, soft, b);
      }
      if (building[t] !== 0) c = ((c & ~0x07000000) | INDOOR) >>> 0;
      C[o] = c;
      tx = ty = t = 0;
    }
  }
}

const darkLine = (hex(shade(BASE.iron, 0.66)) | G) >>> 0;

function tone(v: number, dither: number): number {
  const t = (v + dither) | 0;
  return t > 3 ? 3 : t < 0 ? 0 : t;
}

function wet(c: number, level: number): number {
  return level === 0 ? c : (c | (level << 24)) >>> 0;
}

function paint(m: number, x: number, y: number, fx: number, fy: number, n: number, c: number): number {
  const worn = ROUGH[n] > 168;
  if (worn) return c;
  if ((m & 1) !== 0 && fy < 2 && ((x % 32) + 32) % 32 < 14) return PAINT[1];
  if ((m & 2) !== 0 && fx < 2 && ((y % 32) + 32) % 32 < 14) return PAINT[1];
  if ((m & 4) !== 0 && fx % 8 < 4) return PAINT[0];
  if ((m & 8) !== 0 && fy % 8 < 4) return PAINT[0];
  return c;
}

function sidewalk(
  ground: Uint8Array,
  tx: number,
  ty: number,
  fx: number,
  fy: number,
  n: number,
  soft: number,
  b: number,
): number {
  const road = (x: number, y: number): boolean =>
    x >= 0 && y >= 0 && x < MAP && y < MAP && ground[y * MAP + x] === Ground.Asphalt;
  const d = Math.min(
    road(tx - 1, ty) ? fx : 99,
    road(tx + 1, ty) ? 15 - fx : 99,
    road(tx, ty - 1) ? fy : 99,
    road(tx, ty + 1) ? 15 - fy : 99,
    road(tx - 1, ty - 1) ? Math.max(fx, fy) : 99,
    road(tx + 1, ty - 1) ? Math.max(15 - fx, fy) : 99,
    road(tx - 1, ty + 1) ? Math.max(fx, 15 - fy) : 99,
    road(tx + 1, ty + 1) ? Math.max(15 - fx, 15 - fy) : 99,
  );
  if (d < 1) return WALK_LINE[0];
  if (d < 3) return CURB[tone(soft * 1.4 + 1, b)];
  const row = (fy >> 3) + ty * 2;
  const sx = (fx + (row & 1) * 4) & 7;
  if ((fy & 7) === 0 || sx === 0) return WALK_LINE[2];
  const block = WHITE[((row & 255) << 8) | ((((fx + (row & 1) * 4) >> 3) + tx * 2) & 255)] / 255;
  return WALK[tone(block * 1.7 + soft * 1.1 + ROUGH[n] / 900, b)];
}

function floor(kind: number, ix: number, iy: number, n: number, soft: number, b: number): number {
  switch (kind) {
    case Ground.Wood:
    case Ground.Plank: {
      const row = Math.floor(iy / 5);
      const end = (ix + WHITE[(row * 37) & 65535]) & 31;
      const board = WHITE[((row & 255) << 8) | (((ix + WHITE[(row * 37) & 65535]) >> 5) & 255)] / 255;
      const set = kind === Ground.Wood ? WOOD : PLANK;
      if (iy - row * 5 === 0 || end === 0) return set[0];
      return set[1 + Math.min(2, tone(board * 1.6 + soft * 0.7, b))];
    }
    case Ground.Tiles:
    case Ground.Lino: {
      const odd = ((ix >> 3) + (iy >> 3)) & 1;
      const set = kind === Ground.Tiles ? (odd ? TILES : TILES_B) : odd ? LINO : LINO_B;
      if (kind === Ground.Tiles && ((ix & 7) === 0 || (iy & 7) === 0)) return TILES_B[0];
      return set[tone(soft * 1.8 + ROUGH[n] / 600, b)];
    }
    case Ground.Carpet: {
      const k = ((ix & 15) + (iy & 15)) & 15;
      return (k === 3 || k === 11 ? CARPET_B : CARPET)[tone(soft * 1.8 + 0.4, b)];
    }
    case Ground.Metal:
      return METAL[((ix + iy) & 7) === 0 ? 3 : tone(soft * 2, b)];
    default:
      return CONCRETE[tone(soft * 1.9 + ROUGH[n] / 700, b)];
  }
}

const STROKES = [
  [0, 0, 1, 1],
  [0, 1, 1, 0],
  [0, 0, 1, 1, 2, 2],
  [0, 2, 1, 1, 2, 0],
  [0, 0, 0, 1],
  [0, 1, 1, 0, 2, 0],
] as const;

/** Tufts, flowers, fallen leaves and rubble: upright little marks scattered by the world seed. */
export function paintDetail(
  w: World,
  u0: number,
  v0: number,
  cos: number,
  sin: number,
  C: Uint32Array,
  tiles: Int32Array,
  count: number,
): void {
  const put = (u: number, v: number, c: number): void => {
    if (u < 0 || v < 0 || u >= CHUNK || v >= CHUNK) return;
    const i = v * CHUNK + u;
    if ((C[i] & (G | INDOOR)) >>> 0 === G) C[i] = c;
  };
  for (let k = 0; k < count; k++) {
    const t = tiles[k];
    const kind = w.ground[t];
    if (kind !== Ground.Grass && kind !== Ground.Forest && kind !== Ground.Field) continue;
    if (w.building[t] !== 0) continue;
    const tx = t % MAP;
    const ty = (t / MAP) | 0;
    let h = (Math.imul(t + 1, 0x9e3779b1) ^ w.seed) >>> 0;
    const next = (): number => {
      h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) >>> 0;
      h = (h ^ (h >>> 12)) >>> 0;
      return h;
    };
    const lush = SOFT[(((ty * 8) & 255) << 8) | ((tx * 8) & 255)];
    const clusters = kind === Ground.Forest ? 1 : 1 + (lush > 110 ? 1 : 0) + (next() % 3 === 0 ? 1 : 0);
    for (let c = 0; c < clusters; c++) {
      const x = tx * TILE + (next() % 160) / 10;
      const y = ty * TILE + (next() % 160) / 10;
      const u = Math.floor(x * cos - y * sin) - u0;
      const v = Math.floor((x * sin + y * cos) * TILT) - v0;
      const n = 2 + (next() % 4);
      const color =
        kind === Ground.Forest ? (next() % 3 === 0 ? TUFT_DARK : FOREST[3]) : next() % 7 === 0 ? TUFT_DARK : TUFT;
      for (let s = 0; s < n; s++) {
        const stroke = STROKES[next() % STROKES.length];
        const du = (next() % 11) - 5;
        const dv = (next() % 7) - 3;
        for (let i = 0; i < stroke.length; i += 2) put(u + du + stroke[i], v + dv + stroke[i + 1], color);
      }
    }
    if (next() % (kind === Ground.Grass ? 9 : 14) === 0) {
      const x = tx * TILE + (next() % 160) / 10;
      const y = ty * TILE + (next() % 160) / 10;
      const u = Math.floor(x * cos - y * sin) - u0;
      const v = Math.floor((x * sin + y * cos) * TILT) - v0;
      const c = next() % 4 === 0 ? LEAF : kind === Ground.Grass ? FLOWER : NEEDLE;
      for (let i = 0; i < 3; i++) put(u + i, v, c);
      put(u + 1, v + 1, c);
      put(u + 2, v + 1, c);
      if (next() % 2) put(u, v - 1, c);
      else put(u + 3, v + 1, c);
    }
  }
}

/** Darkens ground under the projected shadow of buildings. Light comes from the upper left. */
export function shadeGround(
  w: World,
  u0: number,
  v0: number,
  cos: number,
  sin: number,
  C: Uint32Array,
  darken: (c: number) => number,
  from: number,
  to: number,
): void {
  const { building, buildings } = w;
  // One pixel up towards the light is so far on the ground.
  const stepX = SHADOW_X * cos + (SHADOW_Y / TILT) * sin;
  const stepY = -SHADOW_X * sin + (SHADOW_Y / TILT) * cos;
  for (let py = from, o = from * CHUNK; py < to; py++)
    for (let px = 0; px < CHUNK; px++, o++) {
      const c = C[o];
      if ((c & (G | INDOOR)) >>> 0 !== G) continue;
      const u = u0 + px + 0.5;
      const wv = (v0 + py + 0.5) / TILT;
      const x = u * cos + wv * sin;
      const y = -u * sin + wv * cos;
      for (let h = 4; h <= 44; h += 8) {
        const tx = Math.floor((x - h * stepX) / TILE);
        const ty = Math.floor((y - h * stepY) / TILE);
        if (tx < 0 || ty < 0 || tx >= MAP || ty >= MAP) continue;
        const id = building[ty * MAP + tx];
        if (id !== 0 && buildings[id - 1].height >= h) {
          C[o] = darken(c);
          break;
        }
      }
    }
}

/** True when a wall stands between two tiles; used for contact shade along walls. */
export function walled(kind: number): boolean {
  return EDGE_IS_WALL[kind] === 1;
}
