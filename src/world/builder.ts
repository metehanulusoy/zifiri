import type { Color } from '../data/palette.ts';
import { PROPS, type PropDef, type PropKind } from '../data/props.ts';
import {
  Edge,
  Ground,
  MAP,
  Side,
  SUB,
  SUBS,
  TILE,
  setEdge,
  type Awning,
  type Building,
  type SideId,
  type Sign,
  type WallPattern,
  type World,
} from './grid.ts';

export interface Opening {
  side: SideId;
  /** Tile offset along the side, counted from the west or north corner. */
  at: number;
  kind: number;
}

export interface BuildingSpec {
  kind: string;
  region: number;
  x: number;
  y: number;
  w: number;
  l: number;
  wall: Color;
  trim?: Color;
  inner?: Color;
  frame?: Color;
  pattern?: WallPattern;
  roof?: Building['roof'];
  roofColor?: Color;
  height?: number;
  floor?: number;
  signs?: Sign[];
  awnings?: Awning[];
  openings?: Opening[];
}

export function fillGround(w: World, x: number, y: number, wide: number, long: number, kind: number): void {
  for (let j = Math.max(0, y); j < Math.min(MAP, y + long); j++)
    w.ground.fill(kind, j * MAP + Math.max(0, x), j * MAP + Math.min(MAP, x + wide));
}

/** Straight street with pavements on both sides and a dashed middle line. */
export function road(w: World, x: number, y: number, len: number, alongX: boolean, width = 4, walk = true): void {
  const at = (a: number, b: number): number => (alongX ? (y + b) * MAP + x + a : (y + a) * MAP + x + b);
  for (let a = 0; a < len; a++) {
    if (walk)
      for (const b of [-1, width]) {
        const i = at(a, b);
        if (w.ground[i] !== Ground.Asphalt) w.ground[i] = Ground.Sidewalk;
      }
    for (let b = 0; b < width; b++) {
      const i = at(a, b);
      const crossing = w.ground[i] === Ground.Asphalt;
      w.ground[i] = Ground.Asphalt;
      if (crossing) w.mark[i] = 0;
      else if (b === width >> 1) w.mark[i] = alongX ? 1 : 2;
    }
  }
}

export function addBuilding(w: World, s: BuildingSpec): Building {
  const b: Building = {
    id: w.buildings.length + 1,
    kind: s.kind,
    region: s.region,
    x: s.x,
    y: s.y,
    w: s.w,
    l: s.l,
    wall: s.wall,
    trim: s.trim ?? 'bone',
    inner: s.inner ?? 'cream',
    frame: s.frame ?? 'bone',
    pattern: s.pattern ?? 'plaster',
    roof: s.roof ?? 'flat',
    roofColor: s.roofColor ?? 'roof',
    height: s.height ?? 30,
    signs: s.signs ?? [],
    awnings: s.awnings ?? [],
    lit: false,
  };
  w.buildings.push(b);
  for (let y = s.y; y < s.y + s.l; y++)
    for (let x = s.x; x < s.x + s.w; x++) {
      const i = y * MAP + x;
      w.building[i] = b.id;
      w.ground[i] = s.floor ?? Ground.Wood;
      w.mark[i] = 0;
    }
  for (let x = s.x; x < s.x + s.w; x++) {
    setEdge(w, x, s.y, Side.N, Edge.Wall);
    setEdge(w, x, s.y + s.l - 1, Side.S, Edge.Wall);
  }
  for (let y = s.y; y < s.y + s.l; y++) {
    setEdge(w, s.x, y, Side.W, Edge.Wall);
    setEdge(w, s.x + s.w - 1, y, Side.E, Edge.Wall);
  }
  for (const o of s.openings ?? []) setSideEdge(w, b, o.side, o.at, o.kind);
  return b;
}

export function setSideEdge(w: World, b: Building, side: SideId, at: number, kind: number): void {
  if (side === Side.N) setEdge(w, b.x + at, b.y, side, kind);
  else if (side === Side.S) setEdge(w, b.x + at, b.y + b.l - 1, side, kind);
  else if (side === Side.W) setEdge(w, b.x, b.y + at, side, kind);
  else setEdge(w, b.x + b.w - 1, b.y + at, side, kind);
}

/** Puts a prop down and marks the ground it stands on as blocked. Returns its index. */
export function addProp(
  w: World,
  kind: PropKind | string,
  x: number,
  y: number,
  rot: SideId = 0,
  variant = 0,
  z = 0,
): number {
  const tx = Math.floor(x / TILE);
  const ty = Math.floor(y / TILE);
  const building = tx >= 0 && ty >= 0 && tx < MAP && ty < MAP ? w.building[ty * MAP + tx] : 0;
  w.props.push({ kind, x: Math.round(x), y: Math.round(y), rot, variant, z, building });
  const def = (PROPS as Record<string, PropDef | undefined>)[kind];
  if (def && def.block > 0 && z === 0) {
    const [fw, fl] = rot & 1 ? [def.foot[1], def.foot[0]] : def.foot;
    blockRect(w, x - fw / 2, y - fl / 2, fw, fl, def.under ? 4 : def.block);
  }
  return w.props.length - 1;
}

export function blockRect(w: World, x: number, y: number, wide: number, long: number, level: number): void {
  const x0 = Math.max(0, Math.round(x / SUB));
  const y0 = Math.max(0, Math.round(y / SUB));
  const x1 = Math.min(SUBS, Math.round((x + wide) / SUB));
  const y1 = Math.min(SUBS, Math.round((y + long) / SUB));
  for (let j = y0; j < Math.max(y1, y0 + 1); j++)
    for (let i = x0; i < Math.max(x1, x0 + 1); i++)
      if (w.solid[j * SUBS + i] < level) w.solid[j * SUBS + i] = level;
}
