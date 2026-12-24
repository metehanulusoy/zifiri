import { STRUCTURES, type StructureKind } from '../../data/structures.ts';
import { PACE } from '../../data/who.ts';
import { Edge, EDGE_BLOCKS, EDGE_VAULT, MAP, SUB, SUBS } from '../../world/grid.ts';
import { edgeKind, edgeStructure, TILES, tileStructure, Who } from '../gridmap.ts';
import { openLine } from '../reach.ts';
import type { Sim } from '../sim.ts';

/**
 * The way finder of the people. Zombies share big flow fields; a handful of people each look for their own
 * way instead, on points half a tile apart: middles, borders and corners of tiles.
 */
export const Step = { No: 0, Free: 1, Door: 2, Over: 3 } as const;

/** Points per side of the window that is searched, 64 tiles. */
const SPAN = 128;
const CELLS = SPAN * SPAN;
/** Most turns a way may have. */
const TURNS = 160;

// Scratch space, filled anew by every search.
const far = new Uint16Array(CELLS);
const kind = new Uint8Array(CELLS);
const queue = new Int32Array(CELLS);
let i0 = 0;
let j0 = 0;

const DX = [1, -1, 0, 0, 1, 1, -1, -1];
const DY = [0, 0, 1, -1, 1, -1, 1, -1];
const AVOID = new Set<StructureKind>(['barbed', 'spikes', 'campfire', 'torchStand']);
/** With no other way out people climb, use a spare key or open a window. */
const FORCED = new Set<number>([Edge.Window, Edge.Shop, Edge.DoorLocked, Edge.Chain, Edge.Boarded]);

function crossing(sim: Sim, key: number, climb: boolean): number {
  const st = edgeStructure(sim, key);
  if (st) return st.kind === 'gate' ? Step.Door : climb ? Step.Over : Step.No;
  const k = edgeKind(sim.world, key);
  if (EDGE_BLOCKS[k] === 0) return Step.Free;
  if (k === Edge.Door || k === Edge.Garage || k === Edge.Gate) return Step.Door;
  return climb && (EDGE_VAULT[k] === 1 || FORCED.has(k)) ? Step.Over : Step.No;
}

function onTile(sim: Sim, tx: number, ty: number, climb: boolean): boolean {
  const st = tileStructure(sim, ty * MAP + tx);
  return st === null || !(STRUCTURES[st.kind].solid || (!climb && AVOID.has(st.kind)));
}

/** What it takes to stand on a point, in units of half a tile. */
function look(sim: Sim, i: number, j: number, climb: boolean): number {
  if (i < 2 || j < 2 || i > SUBS - 2 || j > SUBS - 2) return Step.No;
  const { solid } = sim.world;
  const c = j * SUBS + i;
  if (solid[c] !== 0 || solid[c - 1] !== 0 || solid[c - SUBS] !== 0 || solid[c - SUBS - 1] !== 0) return Step.No;
  const tx = i >> 1;
  const ty = j >> 1;
  const west = (i & 1) === 0;
  const north = (j & 1) === 0;
  if (!onTile(sim, tx, ty, climb)) return Step.No;
  if (west && !onTile(sim, tx - 1, ty, climb)) return Step.No;
  if (north && !onTile(sim, tx, ty - 1, climb)) return Step.No;
  const t = ty * MAP + tx;
  if (!west) return north ? crossing(sim, t, climb) : Step.Free;
  if (!north) return crossing(sim, TILES + t, climb);
  // Where four borders meet, nothing at all may stand on them.
  if (!onTile(sim, tx - 1, ty - 1, climb)) return Step.No;
  for (const key of [t, t - 1, TILES + t, TILES + t - MAP])
    if (crossing(sim, key, false) !== Step.Free) return Step.No;
  return Step.Free;
}

function stepOf(sim: Sim, i: number, j: number, climb: boolean): number {
  const c = (j - j0) * SPAN + i - i0;
  if (kind[c] === 0) kind[c] = look(sim, i, j, climb) + 1;
  return kind[c] - 1;
}

const inside = (i: number, j: number): boolean => i >= i0 && j >= j0 && i < i0 + SPAN && j < j0 + SPAN;

/** The nearest point to stand on, as an index into the window, or -1. */
function snap(sim: Sim, x: number, y: number, climb: boolean): number {
  const ci = Math.round(x / SUB);
  const cj = Math.round(y / SUB);
  let best = -1;
  let score = Infinity;
  for (let j = cj - 2; j <= cj + 2; j++)
    for (let i = ci - 2; i <= ci + 2; i++) {
      if (!inside(i, j)) continue;
      const d = (i * SUB - x) ** 2 + (j * SUB - y) ** 2;
      if (d >= score || stepOf(sim, i, j, climb) !== Step.Free) continue;
      if (d > 72 && !openLine(sim, x, y, i * SUB, j * SUB, Who.Friend, PACE.radius - 1)) continue;
      score = d;
      best = (j - j0) * SPAN + i - i0;
    }
  return best;
}

/** May one go from point c in this direction? Corners are only cut on open ground. */
function goes(sim: Sim, c: number, d: number, climb: boolean): number {
  const i = (c % SPAN) + i0 + DX[d];
  const j = Math.floor(c / SPAN) + j0 + DY[d];
  if (!inside(i, j)) return -1;
  const s = stepOf(sim, i, j, climb);
  if (s === Step.No) return -1;
  if (d > 3) {
    if (s !== Step.Free || kind[c] - 1 !== Step.Free) return -1;
    if (stepOf(sim, i - DX[d], j, climb) !== Step.Free || stepOf(sim, i, j - DY[d], climb) !== Step.Free) return -1;
  }
  return (j - j0) * SPAN + i - i0;
}

/**
 * Looks for a way and writes its turning points into `way`: x, y and the kind of step, three numbers each.
 * Returns false when there is none within the window.
 */
export function plan(
  sim: Sim,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  climb: boolean,
  way: number[],
): boolean {
  way.length = 0;
  const side = SUBS - SPAN;
  i0 = Math.max(0, Math.min(side, Math.round((x0 + x1) / 2 / SUB) - SPAN / 2));
  j0 = Math.max(0, Math.min(side, Math.round((y0 + y1) / 2 / SUB) - SPAN / 2));
  kind.fill(0);
  far.fill(0);
  const from = snap(sim, x0, y0, climb);
  const to = snap(sim, x1, y1, climb);
  if (from < 0 || to < 0) return false;
  // Backwards from the goal, so that the way can be read off by walking downhill.
  let head = 0;
  let tail = 0;
  queue[tail++] = to;
  far[to] = 1;
  while (head < tail && far[from] === 0) {
    const c = queue[head++];
    for (let d = 0; d < 8; d++) {
      const n = goes(sim, c, d, climb);
      if (n < 0 || far[n] !== 0) continue;
      far[n] = far[c] + 1;
      queue[tail++] = n;
    }
  }
  if (far[from] === 0) return false;
  let c = from;
  let last = -1;
  while (c !== to && way.length < TURNS * 3) {
    let next = -1;
    let dir = -1;
    for (let d = 0; d < 8; d++) {
      const n = goes(sim, c, d, climb);
      if (n >= 0 && far[n] !== 0 && far[n] < far[c] && (next < 0 || far[n] < far[next])) {
        next = n;
        dir = d;
      }
    }
    if (next < 0) return false;
    // A straight stretch needs only its last point; doors and the points around them always stay.
    const n = way.length;
    const step = kind[next] - 1;
    if (dir === last && n >= 6 && step === Step.Free && way[n - 1] === Step.Free && way[n - 4] === Step.Free)
      way.length = n - 3;
    way.push(((next % SPAN) + i0) * SUB, (Math.floor(next / SPAN) + j0) * SUB, step);
    last = dir;
    c = next;
  }
  way.push(x1, y1, Step.Free);
  return true;
}
