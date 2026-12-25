import { STRUCTURES } from '../data/structures.ts';
import { PROPS, type PropDef } from '../data/props.ts';
import { EDGE_BLOCKS, Edge, MAP, SUB, SUBS, TILE, type World } from '../world/grid.ts';
import { Ev } from './bus.ts';
import type { Sim } from './sim.ts';
import type { Structure } from './state.ts';

/** What can change in the generated world. */
export const Layer = { EdgeN: 0, EdgeW: 1, Solid: 2, Ground: 3, Prop: 4 } as const;
export type LayerId = 0 | 1 | 2 | 3 | 4;
const SHIFT = 1 << 20;

const N = MAP * MAP;

/** Who wants to pass. Wheels take the own gates like a friend, and what is left of a broken pane does not hold them. */
export const Who = { Friend: 0, Zombie: 1, Crawler: 2, Wheels: 3 } as const;
export type WhoId = 0 | 1 | 2 | 3;

/** Lookup tables that can always be rebuilt from the state. An edge key is the tile index, plus N for west edges. */
export interface Grid {
  /** Structure id + 1. */
  edge: Uint16Array;
  tile: Uint16Array;
  /** 1 where a walker may bump into something. */
  near: Uint8Array;
  /** Grows with every change, so flow fields know when to start again. */
  version: number;
}

export function createGrid(): Grid {
  // Before the first look everything may be in the way.
  return { edge: new Uint16Array(N * 2), tile: new Uint16Array(N), near: new Uint8Array(N).fill(1), version: 1 };
}

export const WEST = N;

export function edgeKind(w: World, key: number): number {
  return key < N ? w.edgeN[key] : w.edgeW[key - N];
}

/** The two tiles an edge separates: the one it belongs to and the one north or west of it. */
export function tilesOf(key: number): [number, number] {
  return key < N ? [key, key - MAP] : [key - N, key - N - 1];
}

/** Middle of an edge in pixels. */
export function edgeCentre(key: number): [number, number] {
  const i = key < N ? key : key - N;
  const x = (i % MAP) * TILE;
  const y = Math.floor(i / MAP) * TILE;
  return key < N ? [x + TILE / 2, y] : [x, y + TILE / 2];
}

/** Key of the edge between two neighbouring tiles. */
export function edgeBetween(a: number, b: number): number {
  const d = b - a;
  if (d === 1) return N + b;
  if (d === -1) return N + a;
  return d > 0 ? b : a;
}

export function structureAt(sim: Sim, id: number): Structure | null {
  return sim.s.structures[id] ?? null;
}

export function edgeStructure(sim: Sim, key: number): Structure | null {
  const id = sim.grid.edge[key];
  return id === 0 ? null : sim.s.structures[id - 1];
}

export function tileStructure(sim: Sim, tile: number): Structure | null {
  const id = sim.grid.tile[tile];
  return id === 0 ? null : sim.s.structures[id - 1];
}

export function structureKey(st: Structure): number {
  return st.y * MAP + st.x + (st.rot & 1 ? N : 0);
}

/** Does this edge stop this kind of walker? */
export function edgeStops(sim: Sim, key: number, who: WhoId): boolean {
  const id = sim.grid.edge[key];
  if (id !== 0) {
    const st = sim.s.structures[id - 1];
    if (st && !(st.kind === 'gate' && (who === Who.Friend || who === Who.Wheels))) return true;
  }
  const kind = edgeKind(sim.world, key);
  if (EDGE_BLOCKS[kind] === 0) return false;
  if (who === Who.Friend) return true;
  if (kind === Edge.WindowBroken || kind === Edge.ShopBroken) return false;
  return !(who === Who.Crawler && kind === Edge.Fence);
}

export function solidStops(level: number, who: WhoId): boolean {
  return level !== 0 && !(level === 4 && who === Who.Crawler);
}

function markNear(sim: Sim, tx: number, ty: number): void {
  const { world: w, grid } = sim;
  for (let y = Math.max(0, ty - 1); y <= Math.min(MAP - 1, ty + 1); y++)
    for (let x = Math.max(0, tx - 1); x <= Math.min(MAP - 1, tx + 1); x++)
      grid.near[y * MAP + x] = busy(w, grid, x, y) ? 1 : 0;
}

/** Anything on the borders of this tile, on it, or on the corners around it? */
function busy(w: World, g: Grid, tx: number, ty: number): boolean {
  for (let y = Math.max(0, ty - 1); y <= Math.min(MAP - 1, ty + 1); y++)
    for (let x = Math.max(0, tx - 1); x <= Math.min(MAP - 1, tx + 1); x++) {
      const i = y * MAP + x;
      if (g.tile[i] !== 0) return true;
      if (y >= ty && (EDGE_BLOCKS[w.edgeN[i]] !== 0 || g.edge[i] !== 0)) return true;
      if (x >= tx && (EDGE_BLOCKS[w.edgeW[i]] !== 0 || g.edge[i + N] !== 0)) return true;
      const s = y * 2 * SUBS + x * 2;
      if (w.solid[s] | w.solid[s + 1] | w.solid[s + SUBS] | w.solid[s + SUBS + 1]) return true;
    }
  return false;
}

export function rebuildGrid(sim: Sim): void {
  const { grid, s, world } = sim;
  grid.edge.fill(0);
  grid.tile.fill(0);
  for (const st of s.structures) if (st) link(sim, st, st.id + 1);
  // Mark tiles with content, then widen the marks by one tile.
  const own = new Uint8Array(N);
  for (let i = 0; i < N; i++) {
    const x = i % MAP;
    const y = (i - x) / MAP;
    const q = y * 2 * SUBS + x * 2;
    const solid = world.solid[q] | world.solid[q + 1] | world.solid[q + SUBS] | world.solid[q + SUBS + 1];
    if (
      solid ||
      grid.tile[i] ||
      grid.edge[i] ||
      grid.edge[i + N] ||
      EDGE_BLOCKS[world.edgeN[i]] ||
      EDGE_BLOCKS[world.edgeW[i]]
    )
      own[i] = 1;
  }
  grid.near.fill(0);
  for (let i = 0; i < N; i++) {
    if (own[i] === 0) continue;
    const x = i % MAP;
    for (const j of [i - MAP - 1, i - MAP, i - MAP + 1, i - 1, i, i + 1, i + MAP - 1, i + MAP, i + MAP + 1])
      if (j >= 0 && j < N && Math.abs((j % MAP) - x) <= 1) grid.near[j] = 1;
  }
  grid.version++;
}

function link(sim: Sim, st: Structure, value: number): void {
  if (STRUCTURES[st.kind].place === 'edge') sim.grid.edge[structureKey(st)] = value;
  else sim.grid.tile[st.y * MAP + st.x] = value;
}

/** Registers a new or removed structure in the lookup tables. */
export function linkStructure(sim: Sim, st: Structure, there: boolean): void {
  link(sim, st, there ? st.id + 1 : 0);
  markNear(sim, st.x, st.y);
  sim.grid.version++;
}

/** Changes the generated world, remembers it for the save and tells everybody. */
export function editWorld(sim: Sim, layer: LayerId, index: number, value: number): void {
  sim.s.edits.set(layer * SHIFT + index, value);
  apply(sim.world, layer, index, value);
  const [tx, ty] = placeOf(sim.world, layer, index);
  markNear(sim, tx, ty);
  sim.grid.version++;
  sim.bus.emit(Ev.WorldChanged, tx, ty, layer);
}

export function setEdgeKind(sim: Sim, key: number, kind: number): void {
  sim.s.edgeHp.delete(key);
  editWorld(sim, key < N ? Layer.EdgeN : Layer.EdgeW, key < N ? key : key - N, kind);
}

/** Replays saved changes on a freshly generated world. */
export function applyEdits(sim: Sim): void {
  for (const [key, value] of sim.s.edits) apply(sim.world, Math.floor(key / SHIFT) as LayerId, key % SHIFT, value);
}

function apply(w: World, layer: LayerId, index: number, value: number): void {
  if (layer === Layer.EdgeN) w.edgeN[index] = value;
  else if (layer === Layer.EdgeW) w.edgeW[index] = value;
  else if (layer === Layer.Solid) w.solid[index] = value;
  else if (layer === Layer.Ground) w.ground[index] = value;
  else if (layer === Layer.Prop) removeProp(w, index, value);
}

/** value 1 takes a prop away, 2 leaves a stump. */
function removeProp(w: World, index: number, value: number): void {
  const p = w.props[index];
  if (!p) return;
  const def = (PROPS as Record<string, PropDef | undefined>)[p.kind];
  if (def && def.block > 0 && p.z === 0) {
    const [fw, fl] = p.rot & 1 ? [def.foot[1], def.foot[0]] : def.foot;
    const x0 = Math.max(0, Math.round((p.x - fw / 2) / SUB));
    const y0 = Math.max(0, Math.round((p.y - fl / 2) / SUB));
    for (let y = y0; y < Math.min(SUBS, Math.max(y0 + 1, Math.round((p.y + fl / 2) / SUB))); y++)
      for (let x = x0; x < Math.min(SUBS, Math.max(x0 + 1, Math.round((p.x + fw / 2) / SUB))); x++)
        w.solid[y * SUBS + x] = 0;
  }
  p.kind = value === 2 ? 'stump' : 'gone';
}

function placeOf(w: World, layer: LayerId, index: number): [number, number] {
  if (layer === Layer.Solid) return [(index % SUBS) >> 1, Math.floor(index / SUBS) >> 1];
  if (layer === Layer.Prop) {
    const p = w.props[index];
    return p ? [Math.floor(p.x / TILE), Math.floor(p.y / TILE)] : [0, 0];
  }
  return [index % MAP, Math.floor(index / MAP)];
}

export { N as TILES };
