import { Rng } from '../../core/rng.ts';
import { PROPS, type PropDef, type PropKind } from '../../data/props.ts';
import { REGION_KEYS, type RegionKey } from '../../data/regions.ts';
import { addBuilding, addProp, setSideEdge, type BuildingSpec } from '../builder.ts';
import {
  Edge,
  EDGE_BLOCKS,
  EDGE_IS_DOOR,
  Ground,
  MAP,
  Side,
  SUB,
  SUBS,
  TILE,
  type Building,
  type SideId,
  type World,
} from '../grid.ts';

/** What a tile is set aside for while the town is laid out. */
export const Use = {
  Free: 0,
  /** Carriageway: only wrecks may stand here. */
  Road: 1,
  /** Pavement: lamps, bins, benches. */
  Pave: 2,
  /** Paths and door fronts, never blocked. */
  Way: 3,
  /** Part of somebody's design; the forest does not grow into it. */
  Lot: 4,
  Water: 5,
  /** Rock and thicket that close the map. */
  Wall: 6,
} as const;

/** Bit masks for `put`. */
export const On = {
  open: (1 << Use.Free) | (1 << Use.Lot),
  pave: (1 << Use.Free) | (1 << Use.Lot) | (1 << Use.Pave),
  road: 1 << Use.Road,
  water: 1 << Use.Water,
  any: 0xff,
} as const;

/** The world under construction plus what only the builders need to know. */
export interface Site {
  w: World;
  use: Uint8Array;
  /** How wooded a tile is, 0..1. */
  woods: Float32Array;
  /** How far inside a settlement a tile lies, 0..1. */
  town: Float32Array;
  /** Buildings the story needs to find again. */
  named: Map<string, Building>;
  /** Independent random stream per part, so that one part can change without moving the others. */
  rng(part: string): Rng;
}

export function openSite(w: World): Site {
  return {
    w,
    use: new Uint8Array(MAP * MAP),
    woods: new Float32Array(MAP * MAP),
    town: new Float32Array(MAP * MAP),
    named: new Map(),
    rng: part => new Rng(w.seed, 'town:' + part),
  };
}

export const regionId = (key: RegionKey): number => REGION_KEYS.indexOf(key) + 1;

export interface Rect {
  x: number;
  y: number;
  w: number;
  l: number;
}

export function eachTile(r: Rect, visit: (i: number, x: number, y: number) => void): void {
  for (let y = Math.max(0, r.y); y < Math.min(MAP, r.y + r.l); y++)
    for (let x = Math.max(0, r.x); x < Math.min(MAP, r.x + r.w); x++) visit(y * MAP + x, x, y);
}

/** Sets ground and use of a rectangle. Roads, water and rock that are already there stay. */
export function claim(s: Site, r: Rect, use: number, ground = -1): void {
  eachTile(r, i => {
    const u = s.use[i];
    if (u === Use.Road || u === Use.Water || u === Use.Wall || s.w.building[i] !== 0) return;
    if (u === Use.Pave && use !== Use.Way) return;
    if (u !== Use.Way) s.use[i] = use;
    if (ground >= 0 && u !== Use.Pave) s.w.ground[i] = ground;
  });
}

/** Is a rectangle still unclaimed? */
export function isVacant(s: Site, r: Rect): boolean {
  if (r.x < 1 || r.y < 1 || r.x + r.w > MAP - 1 || r.y + r.l > MAP - 1) return false;
  for (let y = r.y; y < r.y + r.l; y++)
    for (let x = r.x; x < r.x + r.w; x++) if (s.use[y * MAP + x] !== Use.Free) return false;
  return true;
}

export const STEP_X = [0, 1, 0, -1] as const;
export const STEP_Y = [-1, 0, 1, 0] as const;

/** Tile outside (or, with depth < 0, inside) an opening of a building. */
export function frontOf(b: Rect, side: SideId, at: number, depth = 0): [number, number] {
  if (side === Side.N) return [b.x + at, b.y - 1 - depth];
  if (side === Side.S) return [b.x + at, b.y + b.l + depth];
  if (side === Side.W) return [b.x - 1 - depth, b.y + at];
  return [b.x + b.w + depth, b.y + at];
}

/** Puts up a building, keeps its door fronts free and gives the ground under it to its region. */
export function raise(s: Site, spec: BuildingSpec, name = ''): Building {
  const b = addBuilding(s.w, spec);
  eachTile(b, i => {
    s.use[i] = Use.Lot;
    s.w.region[i] = spec.region;
  });
  for (const o of spec.openings ?? []) if (o.kind !== Edge.Wall) keepFree(s, b, o.side, o.at, o.kind);
  if (name) s.named.set(name, b);
  return b;
}

/** Nothing may stand in front of an opening: two tiles for a door, one for a window. */
function keepFree(s: Site, b: Rect, side: SideId, at: number, kind: number): void {
  for (let d = 0; d < (EDGE_IS_DOOR[kind] ? 2 : 1); d++) {
    const [x, y] = frontOf(b, side, at, d);
    if (x > 0 && y > 0 && x < MAP && y < MAP) claim(s, { x, y, w: 1, l: 1 }, Use.Way);
  }
}

/** Cuts one more opening into a finished building. */
export function setExit(s: Site, b: Building, side: SideId, at: number, kind: number): void {
  setSideEdge(s.w, b, side, at, kind);
  keepFree(s, b, side, at, kind);
}

export function propDef(kind: string): PropDef {
  return (PROPS as Record<string, PropDef | undefined>)[kind] ?? { foot: [0, 0], block: 0 };
}

/** Would this prop stand on allowed, empty ground without crossing a fence? Coordinates in tiles. */
export function fits(s: Site, kind: string, tx: number, ty: number, rot: SideId, on: number): boolean {
  const { w, use } = s;
  const def = propDef(kind);
  const [fw, fl] = rot & 1 ? [def.foot[1], def.foot[0]] : def.foot;
  const x = Math.round(tx * TILE);
  const y = Math.round(ty * TILE);
  if (def.block === 0) {
    const i = (y >> 4) * MAP + (x >> 4);
    return y > 8 && x > 8 && y < MAP * TILE - 8 && x < MAP * TILE - 8 && (on >> use[i]) % 2 === 1;
  }
  const x0 = Math.round((x - fw / 2) / SUB);
  const y0 = Math.round((y - fl / 2) / SUB);
  const x1 = Math.max(x0 + 1, Math.round((x + fw / 2) / SUB));
  const y1 = Math.max(y0 + 1, Math.round((y + fl / 2) / SUB));
  if (x0 < 2 || y0 < 2 || x1 > SUBS - 2 || y1 > SUBS - 2) return false;
  // Water is solid for feet, but a boat may lie on it.
  const afloat = (on & On.water) !== 0 ? 3 : 0;
  for (let j = y0; j < y1; j++)
    for (let i = x0; i < x1; i++) {
      const v = w.solid[j * SUBS + i];
      if (v !== 0 && v !== afloat) return false;
    }
  const [a, b, c, d] = [x0 >> 1, y0 >> 1, (x1 - 1) >> 1, (y1 - 1) >> 1];
  const home = w.building[b * MAP + a];
  for (let j = b; j <= d; j++)
    for (let i = a; i <= c; i++) {
      const t = j * MAP + i;
      if ((on >> use[t]) % 2 === 0 || w.building[t] !== home) return false;
      if (i > a && w.edgeW[t] !== 0) return false;
      if (j > b && w.edgeN[t] !== 0) return false;
    }
  return true;
}

export interface PutOptions {
  rot?: SideId;
  variant?: number;
  z?: number;
  /** Which uses of the ground are allowed, see On. */
  on?: number;
}

/** Places a prop with its middle at a point given in tiles, if there is room. Returns its index or -1. */
export function put(s: Site, kind: PropKind, tx: number, ty: number, o: PutOptions = {}): number {
  const rot = o.rot ?? 0;
  // Inside a house the furnisher decides; from here only roofs are filled.
  if (!o.z && s.w.building[Math.floor(ty) * MAP + Math.floor(tx)] !== 0) return -1;
  if (!fits(s, kind, tx, ty, rot, o.on ?? On.open)) return -1;
  return addProp(s.w, kind, tx * TILE, ty * TILE, rot, o.variant ?? 0, o.z ?? 0);
}

/** Like `put`, but moves away from the wished point tile by tile until there is room. */
export function putNear(
  s: Site,
  kind: PropKind,
  tx: number,
  ty: number,
  reach: number,
  o: PutOptions = {},
): number {
  for (let r = 0; r <= reach; r++)
    for (let j = -r; j <= r; j++)
      for (let i = -r; i <= r; i++) {
        if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue;
        const k = put(s, kind, tx + i, ty + j, o);
        if (k >= 0) return k;
      }
  return -1;
}

/** Draws a run of fence along one side of a rectangle; `skip` leaves gaps by offset. */
export function fenceSide(
  s: Site,
  r: Rect,
  side: SideId,
  kind: number,
  skip: (at: number) => boolean = () => false,
): void {
  const { w } = s;
  const n = side === Side.N || side === Side.S ? r.w : r.l;
  for (let k = 0; k < n; k++) {
    if (skip(k)) continue;
    const x = side === Side.E ? r.x + r.w : side === Side.W ? r.x : r.x + k;
    const y = side === Side.S ? r.y + r.l : side === Side.N ? r.y : r.y + k;
    const i = y * MAP + x;
    const north = side === Side.N || side === Side.S;
    const other = north ? i - MAP : i - 1;
    // Never across a road, a path or water, never on top of a wall.
    if (closed(s, i) || closed(s, other)) continue;
    const list = north ? w.edgeN : w.edgeW;
    if (list[i] === 0) list[i] = kind;
  }
}

function closed(s: Site, i: number): boolean {
  const u = s.use[i];
  return u === Use.Road || u === Use.Way || u === Use.Water || u === Use.Wall || s.w.building[i] !== 0;
}

export function addSpot(
  s: Site,
  kind: string,
  tx: number,
  ty: number,
  more: { n?: number; angle?: number } = {},
): void {
  const x = Math.floor(tx);
  const y = Math.floor(ty);
  const i = y * MAP + x;
  s.w.spots.push({
    kind,
    x: x * TILE + TILE / 2,
    y: y * TILE + TILE / 2,
    region: s.w.region[i],
    building: s.w.building[i],
    n: more.n ?? 0,
    angle: more.angle ?? 0,
  });
}

/** Fewer than two of the four cells are taken: a walker fits, see sim/flow.ts. */
export function hasRoom(w: World, tx: number, ty: number): boolean {
  const q = ty * 2 * SUBS + tx * 2;
  const { solid } = w;
  return (
    (solid[q] ? 1 : 0) + (solid[q + 1] ? 1 : 0) + (solid[q + SUBS] ? 1 : 0) + (solid[q + SUBS + 1] ? 1 : 0) < 2
  );
}

/** Nothing at all on the tile. */
export function isClear(w: World, tx: number, ty: number): boolean {
  const q = ty * 2 * SUBS + tx * 2;
  const { solid } = w;
  return (solid[q] | solid[q + 1] | solid[q + SUBS] | solid[q + SUBS + 1]) === 0;
}

/** Fills the four cells of a tile. */
export function blockTile(w: World, i: number, level: number): void {
  const x = i % MAP;
  const q = ((i - x) / MAP) * 2 * SUBS + x * 2;
  w.solid[q] = w.solid[q + 1] = w.solid[q + SUBS] = w.solid[q + SUBS + 1] = level;
}

export function isSoft(ground: number): boolean {
  return ground === Ground.Grass || ground === Ground.Forest || ground === Ground.Field;
}

/** Does anything that stops walking stand on the border between two neighbours? */
export function edgeShut(w: World, tx: number, ty: number, side: SideId): boolean {
  const x = side === Side.E ? tx + 1 : tx;
  const y = side === Side.S ? ty + 1 : ty;
  if (x >= MAP || y >= MAP) return true;
  const list = side === Side.N || side === Side.S ? w.edgeN : w.edgeW;
  return EDGE_BLOCKS[list[y * MAP + x]] !== 0;
}
