import { MATERIALS, type Cost } from '../../data/items.ts';
import { PEOPLE } from '../../data/people.ts';
import { PLAYER } from '../../data/player.ts';
import { BUILD, STRUCTURES, type StructureKind } from '../../data/structures.ts';
import { ZOMBIES, ZOMBIE_KINDS } from '../../data/zombies.ts';
import { Edge, EDGE_BLOCKS, Ground, inMap, MAP, SUBS, TILE } from '../../world/grid.ts';
import { canPay, inBase } from '../bag.ts';
import { edgeKind, edgeStructure, TILES, tileStructure } from '../gridmap.ts';
import { withinReach } from '../interact.ts';
import type { Sim } from '../sim.ts';
import type { GameState, Structure } from '../state.ts';
import { atHome, benchLevel, isOpenTo } from './places.ts';

/** Weakest first. A better wall may go up where a weaker one stands. */
export const WALLS: readonly StructureKind[] = ['barricade', 'reinforced', 'steelWall'];

/** These hang on the wires and tools of the base and make no sense anywhere else. */
const HOME_ONLY = new Set<StructureKind>([
  'projector',
  'generator',
  'turret',
  'electricFence',
  'radio',
  'workbench',
  'infirmary',
  'chest',
]);

/** Borders on which a wall may go up: open ground, and every hole in a building. */
const OPEN = new Set<number>([
  Edge.None,
  Edge.Window,
  Edge.WindowBroken,
  Edge.Door,
  Edge.DoorOpen,
  Edge.DoorLocked,
  Edge.DoorBroken,
  Edge.Garage,
  Edge.GarageOpen,
  Edge.Shop,
  Edge.ShopBroken,
  Edge.Gate,
  Edge.GateOpen,
  Edge.Boarded,
]);

const MACHINES = new Set<StructureKind>(['turret', 'generator']);

/** Does this household pay less for the kind today? A mechanic at home saves a fifth on machines. */
export const isCheap = (s: GameState, kind: StructureKind): boolean => MACHINES.has(kind) && atHome(s, 'mechanic');

function priceOf(kind: StructureKind, cheap: boolean): Cost {
  const { cost } = STRUCTURES[kind];
  if (!cheap) return cost;
  const out: Cost = {};
  for (const m of MATERIALS) if (cost[m]) out[m] = Math.round(cost[m] * PEOPLE.mechanicPrice);
  return out;
}

/** Price of a structure for this household. */
export const costOf = (s: GameState, kind: StructureKind): Cost => priceOf(kind, isCheap(s, kind));

/** What was paid for a structure that stands. Machines remember the lower price in `uses`, see `firstDay`. */
export const paidFor = (st: Structure): Cost => priceOf(st.kind, MACHINES.has(st.kind) && st.uses > 0);

/** Middle of the place where it would stand. */
export function siteMiddle(kind: StructureKind, x: number, y: number, rot: number): { x: number; y: number } {
  const edge = STRUCTURES[kind].place === 'edge';
  return {
    x: x * TILE + (edge && rot & 1 ? 0 : TILE / 2),
    y: y * TILE + (edge && !(rot & 1) ? 0 : TILE / 2),
  };
}

/** Does anybody stand in this box, grown by the size of the body? */
function somebodyIn(sim: Sim, x0: number, y0: number, x1: number, y1: number): boolean {
  const { player: p, people, zombies: z, vehicles } = sim.s;
  const inside = (x: number, y: number, r: number): boolean => x > x0 - r && x < x1 + r && y > y0 - r && y < y1 + r;
  if (p.vehicle < 0 && inside(p.x, p.y, PLAYER.radius)) return true;
  if (people.some(q => (q.state === 'base' || q.state === 'follow') && inside(q.x, q.y, PLAYER.radius)))
    return true;
  if (vehicles.some(v => inside(v.x, v.y, v.kind === 'truck' ? 16 : 8))) return true;
  for (let i = 0; i < z.n; i++)
    if (z.alive[i] === 1 && inside(z.x[i], z.y[i], ZOMBIES[ZOMBIE_KINDS[z.kind[i]]].radius)) return true;
  return false;
}

function edgeReason(sim: Sim, kind: StructureKind, x: number, y: number, rot: number): string {
  const { world: w } = sim;
  const west = (rot & 1) === 1;
  if (!inMap(x, y) || x < 1 || y < 1) return 'why.outside';
  const key = y * MAP + x + (west ? TILES : 0);
  const old = edgeStructure(sim, key);
  if (old && !(WALLS.includes(kind) && WALLS.indexOf(kind) > WALLS.indexOf(old.kind) && WALLS.includes(old.kind)))
    return 'why.taken';
  const under = edgeKind(w, key);
  if (!OPEN.has(under)) return 'why.wall';
  // A door of one's own is no use behind a closed one.
  if (kind === 'gate' && EDGE_BLOCKS[under] === 1) return 'why.openFirst';
  const other = west ? y * MAP + x - 1 : (y - 1) * MAP + x;
  if (w.ground[y * MAP + x] === Ground.Water && w.ground[other] === Ground.Water) return 'why.water';
  // Furniture, trees and wrecks that reach across the line are in the way.
  const cell = y * 2 * SUBS + x * 2;
  const back = west ? -1 : -SUBS;
  const along = west ? SUBS : 1;
  for (const c of [cell, cell + along]) if (w.solid[c] !== 0 && w.solid[c + back] !== 0) return 'why.blocked';
  if (old) return '';
  const x0 = x * TILE;
  const y0 = y * TILE;
  const busy = west
    ? somebodyIn(sim, x0 - 3, y0, x0 + 3, y0 + TILE)
    : somebodyIn(sim, x0, y0 - 3, x0 + TILE, y0 + 3);
  return busy ? 'why.somebody' : '';
}

/** Why a tile cannot take this structure, whoever wants to build it. */
export function tileReason(sim: Sim, kind: StructureKind, x: number, y: number): string {
  const { world: w } = sim;
  if (!inMap(x, y)) return 'why.outside';
  const tile = y * MAP + x;
  if (tileStructure(sim, tile)) return 'why.taken';
  if (w.ground[tile] === Ground.Water) return 'why.water';
  const { indoor, solid } = STRUCTURES[kind];
  const inside = w.building[tile] !== 0;
  if (indoor === 'only' && !inside) return 'why.indoor';
  if (indoor === 'never' && inside) return 'why.outdoor';
  const cell = y * 2 * SUBS + x * 2;
  if (w.solid[cell] | w.solid[cell + 1] | w.solid[cell + SUBS] | w.solid[cell + SUBS + 1]) return 'why.blocked';
  const x0 = x * TILE;
  const y0 = y * TILE;
  const gap = solid ? 2 : 6;
  return somebodyIn(sim, x0 + gap, y0 + gap, x0 + TILE - gap, y0 + TILE - gap) ? 'why.somebody' : '';
}

/**
 * Why this cannot be built here now, as a text key; empty when it can. The preview is green or red by it,
 * and the finished work is checked with it once more.
 */
export function canBuild(sim: Sim, kind: StructureKind, x: number, y: number, rot: number): string {
  const { s } = sim;
  const def = STRUCTURES[kind];
  const at = siteMiddle(kind, x, y, rot);
  const place = def.place === 'edge' ? edgeReason(sim, kind, x, y, rot) : tileReason(sim, kind, x, y);
  if (place) return place;
  if (HOME_ONLY.has(kind) && !inBase(s, at.x, at.y)) return 'why.notHome';
  if (!withinReach(sim, at.x, at.y, BUILD.reach)) return 'why.far';
  if (def.place === 'tile' && !isOpenTo(sim, at.x, at.y)) return 'why.far';
  if (benchLevel(s) < def.bench) return `why.bench${def.bench}`;
  return canPay(s, costOf(s, kind)) ? '' : 'why.material';
}
