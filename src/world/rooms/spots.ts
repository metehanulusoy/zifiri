import type { Rng } from '../../core/rng.ts';
import type { ContainerKind } from '../../data/loot-def.ts';
import { SURFACE } from '../../data/props-room.ts';
import { PROPS, type PropDef } from '../../data/props.ts';
import { Edge, EDGE_BLOCKS, edgeOf, type Prop, type Room, type Spot, type World } from '../grid.ts';
import { FACE_X, FACE_Y, roomAt } from './space.ts';

const defs = PROPS as Record<string, PropDef | undefined>;

/** What can be searched in a piece of this town. The granaries of the first edition are shut, and it stays that way. */
export function lootOf(w: World, kind: string): ContainerKind | null {
  const loot = (defs[kind]?.loot ?? null) as ContainerKind | null;
  return loot === 'granary' && w.plan < 2 ? null : loot;
}

/** Can the room be entered without breaking a lock? Rooms left locked are a bonus, never a duty. */
export function isOpenRoom(w: World, r: Room): boolean {
  let locks = 0;
  let ways = 0;
  const look = (tx: number, ty: number, side: 0 | 1 | 2 | 3): void => {
    const e = edgeOf(w, tx, ty, side);
    if (e === Edge.DoorLocked) locks++;
    else if (EDGE_BLOCKS[e] === 0 || e === Edge.Door || e === Edge.Garage) ways++;
  };
  for (let x = r.x; x < r.x + r.w; x++) {
    look(x, r.y, 0);
    look(x, r.y + r.l - 1, 2);
  }
  for (let y = r.y; y < r.y + r.l; y++) {
    look(r.x, y, 3);
    look(r.x + r.w - 1, y, 1);
  }
  return ways > 0 || locks === 0;
}

function openAt(w: World, p: Prop): boolean {
  const r = roomAt(w, p.x, p.y);
  return r === undefined || isOpenRoom(w, r);
}

/**
 * Prop indices of one kind of container in a building, best choice first. Pieces behind a locked inner
 * door are only listed when there is nothing else, so a gift never hides there by accident.
 */
export function findProp(w: World, buildingId: number, loot: ContainerKind): number[] {
  const open: number[] = [];
  const shut: number[] = [];
  for (let i = 0; i < w.props.length; i++) {
    const p = w.props[i];
    if (p.building === buildingId && lootOf(w, p.kind) === loot) (openAt(w, p) ? open : shut).push(i);
  }
  // Things on the wall or on the floor come after real furniture.
  open.sort((a, b) => weight(w.props[b]) - weight(w.props[a]) || a - b);
  return open.length > 0 ? open : shut;
}

function weight(p: Prop): number {
  return p.z > 0 ? 0 : defs[p.kind]?.block === 0 ? 1 : 2;
}

/** Height of whatever stands at a point, so that a sheet of paper can be drawn on it. */
export function restHeight(w: World, x: number, y: number): number {
  let best = 0;
  for (const p of w.props) {
    const z = SURFACE[p.kind];
    if (z === undefined || p.z > 0 || z <= best) continue;
    const f = defs[p.kind]?.foot ?? [0, 0];
    const hx = (p.rot & 1 ? f[1] : f[0]) / 2;
    const hy = (p.rot & 1 ? f[0] : f[1]) / 2;
    if (Math.abs(p.x - x) <= hx && Math.abs(p.y - y) <= hy) best = z;
  }
  return best;
}

/** Best places for paper first. */
const WRITING: Readonly<Record<string, number>> = {
  desk: 5,
  radioDesk: 5,
  smallTable: 4,
  diningTable: 4,
  longTable: 4,
  coffeeTable: 3,
  nightstand: 3,
  chestDrawers: 2,
  counter: 3,
  teaBar: 2,
  labBench: 3,
  toolBench: 3,
  doughTable: 2,
  bed: 2,
  doubleBed: 2,
  wardBed: 2,
};

function spotOn(w: World, p: Prop, kind: string, n: number): Spot {
  const deep = defs[p.kind]?.foot[0] ?? 0;
  // Near the front edge, where a hand reaches it.
  const out = Math.max(0, Math.min(6, deep / 2 - 4));
  const b = w.buildings[p.building - 1];
  return {
    kind,
    x: p.x + FACE_X[p.rot] * out,
    y: p.y + FACE_Y[p.rot] * out,
    region: b?.region ?? 0,
    building: p.building,
    n,
    angle: 0,
  };
}

/**
 * Places for story notes on desks, tables and beds, the best one of every building first, then the
 * second best ones and so on; buildings come in random order. Nothing is added to the world: the
 * caller picks by region or building, sets `n` and pushes the spot.
 */
export function noteSpots(w: World, rng: Rng): Spot[] {
  const by = new Map<number, { spot: Spot; score: number }[]>();
  for (const p of w.props) {
    const good = WRITING[p.kind];
    if (good === undefined || p.building === 0 || p.z > 0 || !openAt(w, p)) continue;
    const list = by.get(p.building) ?? [];
    if (list.length === 0) by.set(p.building, list);
    list.push({ spot: spotOn(w, p, 'note', 0), score: good + rng.float() * 2.5 });
  }
  const groups = rng.shuffle([...by.values()]);
  for (const g of groups) g.sort((a, b) => b.score - a.score);
  const out: Spot[] = [];
  for (let k = 0; k < 4; k++) for (const g of groups) if (g[k]) out.push(g[k].spot);
  return out;
}

/** Three places for skill books in the school: on the library table, then in front of its shelves. */
export function bookSpots(w: World, rng: Rng): Spot[] {
  const homes = w.buildings.filter(b => b.kind === 'school');
  const list = homes.length > 0 ? homes : w.buildings.filter(b => b.kind === 'stationer' || b.kind === 'townhall');
  const found: { spot: Spot; score: number; room: number }[] = [];
  for (const b of list) {
    const shelves = new Map<number, number>();
    const mine = w.props.filter(p => p.building === b.id && openAt(w, p));
    for (const p of mine) {
      const r = roomAt(w, p.x, p.y);
      if (r && p.kind === 'bookshelf') shelves.set(r.id, (shelves.get(r.id) ?? 0) + 1);
    }
    for (const p of mine) {
      const r = roomAt(w, p.x, p.y);
      if (!r || p.z > 0) continue;
      const calm = Math.min(4, shelves.get(r.id) ?? 0);
      if (WRITING[p.kind] >= 3)
        found.push({ spot: spotOn(w, p, 'book', 0), score: calm * 3 + 2 + rng.float(), room: r.id });
      else if (p.kind === 'bookshelf') {
        const spot = spotOn(w, p, 'book', 0);
        spot.x = p.x + FACE_X[p.rot] * 9;
        spot.y = p.y + FACE_Y[p.rot] * 9;
        found.push({ spot, score: calm * 3 + rng.float(), room: r.id });
      }
    }
  }
  found.sort((a, b) => b.score - a.score);
  const out: Spot[] = [];
  for (const f of found) {
    if (out.length === 3) break;
    if (out.some(o => Math.abs(o.x - f.spot.x) + Math.abs(o.y - f.spot.y) < 20)) continue;
    out.push({ ...f.spot, n: out.length + 1 });
  }
  return out;
}
