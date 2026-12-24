import { dcos, dsin, PI, TAU } from '../../core/dmath.ts';
import { hash2f } from '../../core/rng.ts';
import { HORDE } from '../../data/happenings.ts';
import { EDGE_BLOCKS, EDGE_HP, MAP, SIZE, SUBS, TILE, type World } from '../../world/grid.ts';
import { FlowField, standing, type FlowSource } from '../flow.ts';
import { edgeBetween } from '../gridmap.ts';
import type { Sim } from '../sim.ts';
import { dice } from './plan.ts';
import { isOpen, tileOf, type Point } from './place.ts';

/** What flow.ts answers for a tile without room. */
const BLOCKED = 0xffff;

export const centre = (tile: number): Point => ({
  x: (tile % MAP) * TILE + TILE / 2,
  y: Math.floor(tile / MAP) * TILE + TILE / 2,
});

/** A way across the map: where it starts and ends, and how close it passes the player. */
export interface Way {
  from: number;
  to: number;
  player: number;
}

/** What is being worked out right now. Nothing of it is saved: after loading it starts again. */
const work = {
  sim: null as Sim | null,
  day: 0,
  tries: 0,
  best: null as Way | null,
  /** Exit to which the field leads or will lead. */
  goal: -1,
};
let field: FlowField | null = null;
/** The ground of this world, and where the base was when it was worked out. */
let open: { src: FlowSource; x: number; y: number } | null = null;

/** Walls nobody tramples down. */
const isHard = (kind: number): boolean => EDGE_BLOCKS[kind] === 1 && EDGE_HP[kind] === 0;

/**
 * Tiles where a crowd finds room: under the open sky, without a tree on them and part of a place two tiles wide.
 * Sixty of them do not squeeze through an alley, a thicket or a garden gate, they go around. Around the base as well.
 */
function roomy(w: World, base: Point): Uint8Array {
  const { solid, edgeN, edgeW } = w;
  const free = new Uint8Array(MAP * MAP);
  for (let i = 0; i < MAP * MAP; i++) {
    const q = Math.floor(i / MAP) * 2 * SUBS + (i % MAP) * 2;
    const taken = solid[q] || solid[q + 1] || solid[q + SUBS] || solid[q + SUBS + 1];
    const dx = (i % MAP) * TILE + TILE / 2 - base.x;
    const dy = Math.floor(i / MAP) * TILE + TILE / 2 - base.y;
    free[i] = w.building[i] === 0 && !taken && dx * dx + dy * dy > HORDE.baseGap * HORDE.baseGap ? 1 : 0;
  }
  const ok = new Uint8Array(MAP * MAP);
  for (let y = 0; y < MAP - 1; y++)
    for (let x = 0; x < MAP - 1; x++) {
      const t = y * MAP + x;
      if (!free[t] || !free[t + 1] || !free[t + MAP] || !free[t + MAP + 1]) continue;
      if (isHard(edgeN[t + MAP]) || isHard(edgeN[t + MAP + 1])) continue;
      if (isHard(edgeW[t + 1]) || isHard(edgeW[t + MAP + 1])) continue;
      ok[t] = ok[t + 1] = ok[t + MAP] = ok[t + MAP + 1] = 1;
    }
  for (let t = MAP; t < MAP * (MAP - 1); t++) {
    if (!isHard(edgeW[t]) && isHard(edgeW[t - MAP]) && isHard(edgeW[t + MAP])) ok[t] = ok[t - 1] = 0;
    if (!isHard(edgeN[t]) && isHard(edgeN[t - 1]) && isHard(edgeN[t + 1])) ok[t] = ok[t - MAP] = 0;
  }
  return mainland(w, ok);
}

/** Keeps only the largest place that hangs together: a clearing with no way out is no place to start or to end. */
function mainland(w: World, ok: Uint8Array): Uint8Array {
  const part = new Uint16Array(MAP * MAP);
  const queue = new Int32Array(MAP * MAP);
  let n = 0;
  let id = 0;
  const visit = (t: number, edge: number): void => {
    if (ok[t] === 0 || part[t] !== 0 || isHard(edge)) return;
    part[t] = id;
    queue[n++] = t;
  };
  let best = 0;
  let most = 0;
  for (let i = 0; i < MAP * MAP; i++) {
    if (ok[i] === 0 || part[i] !== 0) continue;
    n = 0;
    id++;
    visit(i, 0);
    for (let k = 0; k < n; k++) {
      const t = queue[k];
      visit(t + 1, w.edgeW[t + 1]);
      visit(t - 1, w.edgeW[t]);
      visit(t + MAP, w.edgeN[t + MAP]);
      visit(t - MAP, w.edgeN[t]);
    }
    if (n <= most) continue;
    most = n;
    best = id;
  }
  for (let i = 0; i < MAP * MAP; i++) if (part[i] !== best) ok[i] = 0;
  return ok;
}

/** The world as the herd sees it. What is too narrow counts as solid; fences and walls are read live. */
export function outdoors(sim: Sim): FlowSource {
  const { world, grid, s } = sim;
  const { x, y } = s.base;
  if (open?.src.world.edgeN === world.edgeN && open.src.structures === s.structures && open.x === x && open.y === y)
    return open.src;
  const solid = world.solid.slice();
  const ok = roomy(world, s.base);
  for (let i = 0; i < MAP * MAP; i++) {
    if (ok[i] === 1) continue;
    const q = Math.floor(i / MAP) * 2 * SUBS + (i % MAP) * 2;
    solid[q] = solid[q + 1] = solid[q + SUBS] = solid[q + SUBS + 1] = 2;
  }
  open = { src: { world: { ...world, solid }, grid, structures: s.structures }, x, y };
  return open.src;
}

/** The outermost ground in a direction from which the base can be reached; the valley is closed by rock. */
function rim(sim: Sim, angle: number): number {
  const half = SIZE / 2;
  for (let r = half * 1.35; r > half * 0.3; r -= 22) {
    const x = half + dcos(angle) * r;
    const y = half + dsin(angle) * r;
    const tile = tileOf(x, y);
    if (isOpen(sim, x, y) && standing(outdoors(sim), tile) < BLOCKED) return tile;
  }
  return -1;
}

/** The border between two tiles; a diagonal step crosses none that matters and gives the first tile's own. */
export function borderOf(a: number, b: number): number {
  const d = Math.abs(a - b);
  return d === 1 || d === MAP ? edgeBetween(a, b) : a;
}

/** Follows the finished field from one end to the other. Null without a way, or when own walls stand in it. */
function trace(sim: Sim, f: FlowField, from: number, to: number): Way | null {
  const { player: p } = sim.s;
  const src = outdoors(sim);
  let least = Infinity;
  let tiles = 1;
  for (let tile = from; tile !== to; tiles++) {
    const next = f.next(src, tile % MAP, Math.floor(tile / MAP));
    if (next < 0 || tiles > 900) return null;
    if (sim.grid.edge[borderOf(tile, next)] !== 0) return null;
    tile = next;
    const c = centre(tile);
    least = Math.min(least, (c.x - p.x) ** 2 + (c.y - p.y) ** 2);
  }
  return tiles > 50 ? { from, to, player: Math.sqrt(least) } : null;
}

/** Close enough to be seen, not so close that it walks over somebody without any chance to hide. */
const grade = (w: Way): number => Math.abs(w.player - HORDE.playerGap);

/** One end to the other, for the k-th try. */
function ends(sim: Sim, k: number): [number, number] {
  const { s } = sim;
  const a = (dice(s, 'horde', 1) + k * 0.31) * TAU;
  const b = a + PI + (hash2f(k, s.day, s.seed) - 0.5) * 1.4;
  return [rim(sim, a), rim(sim, b)];
}

/** Compares some ways, a slice of the work per tick. Answers 'wait' until it has decided, null without any way. */
export function chooseWay(sim: Sim): Way | null | 'wait' {
  field ??= new FlowField(MAP, MAP);
  if (work.sim !== sim || work.day !== sim.s.day) {
    Object.assign(work, { sim, day: sim.s.day, tries: 0, best: null, goal: -1 });
    field.start(outdoors(sim), 0, 0, []);
    field.run(1);
  }
  if (field.working && !field.run(HORDE.budget)) return 'wait';
  if (work.goal >= 0) {
    const way = trace(sim, field, ends(sim, work.tries)[0], work.goal);
    if (way && (!work.best || grade(way) < grade(work.best))) work.best = way;
    work.goal = -1;
    work.tries++;
  }
  if (work.tries >= HORDE.tries) return work.best;
  const [from, to] = ends(sim, work.tries);
  if (from < 0 || to < 0 || from === to) {
    work.tries++;
    return 'wait';
  }
  work.goal = to;
  field.start(outdoors(sim), 0, 0, [to]);
  return 'wait';
}

/** The field to an exit, once it is ready. Laid again after loading a game in the middle of it. */
export function wayTo(sim: Sim, exit: number): FlowField | null {
  field ??= new FlowField(MAP, MAP);
  if (work.sim !== sim || work.goal !== exit) {
    Object.assign(work, { sim, day: sim.s.day, tries: HORDE.tries, best: null, goal: exit });
    field.start(outdoors(sim), 0, 0, [exit]);
  }
  return field.run(HORDE.budget) ? field : null;
}
