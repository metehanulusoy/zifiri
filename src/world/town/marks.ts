import type { Rng } from '../../core/rng.ts';
import { SEARCH } from '../../data/loot.ts';
import { EDGE_IS_DOOR, MAP, TILE, type Building, type Prop } from '../grid.ts';
import { strollable } from '../reach.ts';
import { hasRoom, isClear, propDef, type Site } from './site.ts';

/**
 * The finished map as seen by somebody who looks for a place to stand: which tiles can be reached from
 * the station by opening doors only, and how far away they are. Whatever is placed with it needs no tools.
 */
export interface Marks {
  s: Site;
  rng: Rng;
  /** Steps from the station plus one, 0 where nobody gets to without breaking or climbing. */
  steps: Uint16Array;
}

export function openMarks(s: Site, from: number): Marks {
  return { s, rng: s.rng('marks'), steps: strollable(s.w, from) };
}

/** Reachable and completely empty. */
export function isGood(m: Marks, x: number, y: number): boolean {
  return x > 0 && y > 0 && x < MAP - 1 && y < MAP - 1 && m.steps[y * MAP + x] > 0 && isClear(m.s.w, x, y);
}

export const isOutside = (m: Marks, x: number, y: number): boolean => m.s.w.building[y * MAP + x] === 0;

/** A place for a crate from the sky or a cart: three by three tiles without anything on them. */
export function isPlaza(m: Marks, x: number, y: number): boolean {
  for (let j = -1; j < 2; j++)
    for (let i = -1; i < 2; i++) if (!isGood(m, x + i, y + j) || !isOutside(m, x + i, y + j)) return false;
  return true;
}

type Test = (m: Marks, x: number, y: number) => boolean;

/** Nearest tile that passes a test, searched in growing squares. Returns a tile index or -1. */
export function nearest(m: Marks, cx: number, cy: number, max: number, test: Test): number {
  const x0 = Math.floor(cx);
  const y0 = Math.floor(cy);
  for (let r = 0; r <= max; r++) {
    let best = -1;
    let near = 1e9;
    for (let y = y0 - r; y <= y0 + r; y++)
      for (let x = x0 - r; x <= x0 + r; x++) {
        if (Math.max(Math.abs(x - x0), Math.abs(y - y0)) !== r || x < 1 || y < 1 || x > MAP - 2 || y > MAP - 2)
          continue;
        const d = (x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2;
        if (d < near && test(m, x, y)) {
          near = d;
          best = y * MAP + x;
        }
      }
    if (best >= 0) return best;
  }
  return -1;
}

/** Free tiles of a building, those furthest from the way in first. Door steps are left out. */
export function insideOf(m: Marks, b: Building): number[] {
  const { w } = m.s;
  const out: number[] = [];
  for (let y = b.y; y < b.y + b.l; y++)
    for (let x = b.x; x < b.x + b.w; x++) {
      const i = y * MAP + x;
      if (!isGood(m, x, y)) continue;
      if (
        EDGE_IS_DOOR[w.edgeN[i]] ||
        EDGE_IS_DOOR[w.edgeN[i + MAP]] ||
        EDGE_IS_DOOR[w.edgeW[i]] ||
        EDGE_IS_DOOR[w.edgeW[i + 1]]
      )
        continue;
      out.push(i);
    }
  return out.sort((p, q) => m.steps[q] - m.steps[p] || p - q);
}

const FACE_X = [1, 0, -1, 0];
const FACE_Y = [0, 1, 0, -1];

/** Where somebody stands to use a piece of furniture. Returns a tile index or -1. */
export function beforeProp(m: Marks, p: Prop): number {
  const deep = propDef(p.kind).foot[0] / 2 + TILE / 2;
  const x = (p.x + FACE_X[p.rot] * deep) / TILE;
  const y = (p.y + FACE_Y[p.rot] * deep) / TILE;
  const { w } = m.s;
  const home = w.building[Math.floor(p.y / TILE) * MAP + Math.floor(p.x / TILE)];
  const room = w.room[Math.floor(p.y / TILE) * MAP + Math.floor(p.x / TILE)];
  const inRoom: Test = (_m, tx, ty) => isGood(m, tx, ty) && w.room[ty * MAP + tx] === room;
  const at = nearest(m, x, y, 2, inRoom);
  if (at >= 0) return at;
  const inHouse: Test = (_m, tx, ty) =>
    m.steps[ty * MAP + tx] > 0 && hasRoom(w, tx, ty) && w.building[ty * MAP + tx] === home;
  return nearest(m, x, y, 3, inHouse);
}

/** Can somebody stand close enough to a thing outside to look into it? Measured like in sim/loot.ts. */
export function isInReach(m: Marks, p: Prop): boolean {
  const { foot } = propDef(p.kind);
  const [w, l] = p.rot & 1 ? [foot[1], foot[0]] : foot;
  const x1 = Math.floor((p.x + w / 2 + SEARCH.reach) / TILE);
  const y1 = Math.floor((p.y + l / 2 + SEARCH.reach) / TILE);
  for (let y = Math.floor((p.y - l / 2 - SEARCH.reach) / TILE); y <= y1; y++)
    for (let x = Math.floor((p.x - w / 2 - SEARCH.reach) / TILE); x <= x1; x++) {
      if (x < 0 || y < 0 || x >= MAP || y >= MAP || m.steps[y * MAP + x] === 0) continue;
      const dx = Math.max(0, Math.abs((x + 0.5) * TILE - p.x) - w / 2);
      const dy = Math.max(0, Math.abs((y + 0.5) * TILE - p.y) - l / 2);
      if (dx * dx + dy * dy <= SEARCH.reach * SEARCH.reach) return true;
    }
  return false;
}

/** Marks a tile. `n` and `angle` mean whatever the kind of spot says. */
export function mark(m: Marks, kind: string, i: number, more: { n?: number; angle?: number } = {}): void {
  const { w } = m.s;
  const x = i % MAP;
  const y = (i - x) / MAP;
  w.spots.push({
    kind,
    x: x * TILE + TILE / 2,
    y: y * TILE + TILE / 2,
    region: w.region[i],
    building: w.building[i],
    n: more.n ?? 0,
    angle: more.angle ?? 0,
  });
}

/** Takes tiles from a list in random order as long as they keep their distance from each other. */
export function spread(m: Marks, list: number[], n: number, apart: number, taken: number[] = []): number[] {
  const out: number[] = [];
  const near = apart * apart;
  for (const i of m.rng.shuffle(list)) {
    if (out.length >= n) break;
    const x = i % MAP;
    const y = (i - x) / MAP;
    const free = (j: number): boolean => (x - (j % MAP)) ** 2 + (y - Math.floor(j / MAP)) ** 2 >= near;
    if (out.every(free) && taken.every(free)) out.push(i);
  }
  return out;
}
