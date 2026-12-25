import { STRUCTURES } from '../data/structures.ts';
import { Edge, MAP, SUBS, TILE, type World } from '../world/grid.ts';
import { edgeKind, TILES, type Grid } from './gridmap.ts';
import type { Structure } from './state.ts';

/** Cost units: ten for one straight tile. */
const STEP = 10;
const DIAGONAL = 14;
const NEVER = 0xffff;
export const FAR = 0xffffffff;
const RING = 2048;

/** What zombies pay to pass each kind of edge; NEVER is a wall. */
const EDGE_COST = new Uint16Array(32).fill(NEVER);
EDGE_COST[Edge.None] = 0;
EDGE_COST[Edge.DoorOpen] = 0;
EDGE_COST[Edge.DoorBroken] = 0;
EDGE_COST[Edge.GarageOpen] = 0;
EDGE_COST[Edge.GateOpen] = 0;
EDGE_COST[Edge.WindowBroken] = 40;
EDGE_COST[Edge.ShopBroken] = 30;
EDGE_COST[Edge.Window] = 60;
EDGE_COST[Edge.Shop] = 50;
EDGE_COST[Edge.Door] = 40;
EDGE_COST[Edge.DoorLocked] = 60;
EDGE_COST[Edge.Garage] = 120;
EDGE_COST[Edge.Boarded] = 70;
EDGE_COST[Edge.Fence] = 45;
EDGE_COST[Edge.Chain] = 80;
EDGE_COST[Edge.Gate] = 80;
EDGE_COST[Edge.Hedge] = 70;

export interface FlowSource {
  world: World;
  grid: Grid;
  structures: readonly (Structure | null)[];
}

/** Price of crossing an edge. A structure costs a fiftieth of its health in tiles, so a crowd finds the weak spot. */
export function crossing(src: FlowSource, key: number): number {
  const base = EDGE_COST[edgeKind(src.world, key)];
  const id = src.grid.edge[key];
  if (id === 0 || base === NEVER) return base;
  const st = src.structures[id - 1];
  return st ? Math.min(NEVER - 1, base + 5 + Math.round((st.hp / 50) * STEP)) : base;
}

/** Price of standing on a tile, NEVER when there is no room. */
export function standing(src: FlowSource, tile: number): number {
  const x = tile % MAP;
  const y = (tile - x) / MAP;
  const { solid } = src.world;
  const q = y * 2 * SUBS + x * 2;
  const n = (solid[q] ? 1 : 0) + (solid[q + 1] ? 1 : 0) + (solid[q + SUBS] ? 1 : 0) + (solid[q + SUBS + 1] ? 1 : 0);
  if (n >= 2) return NEVER;
  const id = src.grid.tile[tile];
  const st = id === 0 ? null : src.structures[id - 1];
  const extra = st ? (STRUCTURES[st.kind].solid ? 40 : 12) : 0;
  return STEP + n * 8 + extra;
}

/**
 * Distances from every tile of a window to the nearest goal, spread over several ticks if needed.
 * Readers keep using the last finished field while the next one is being worked out.
 */
export class FlowField {
  x0 = 0;
  y0 = 0;
  readonly w: number;
  readonly h: number;
  ready = false;
  version = 0;
  /** Where the finished field leads, in pixels. */
  goalX = -1e6;
  goalY = -1e6;
  private aimX = 0;
  private aimY = 0;
  private dist: Uint32Array;
  private back: Uint32Array;
  private readonly tileCost: Uint16Array;
  private readonly head = new Int32Array(RING).fill(-1);
  private readonly node: Int32Array;
  private readonly link: Int32Array;
  private entries = 0;
  private open = 0;
  private level = 0;
  private busy = false;
  private nx0 = 0;
  private ny0 = 0;
  private src: FlowSource | null = null;

  constructor(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.dist = new Uint32Array(w * h).fill(FAR);
    this.back = new Uint32Array(w * h);
    this.tileCost = new Uint16Array(w * h);
    this.node = new Int32Array(w * h * 6);
    this.link = new Int32Array(w * h * 6);
  }

  get working(): boolean {
    return this.busy;
  }

  /** Starts a new field with the point (x, y) in the middle of the window as its goal. */
  aim(src: FlowSource, x: number, y: number): void {
    const tx = Math.floor(x / TILE);
    const ty = Math.floor(y / TILE);
    this.aimX = x;
    this.aimY = y;
    this.start(src, tx - (this.w >> 1), ty - (this.h >> 1), [ty * MAP + tx]);
  }

  /** Does the finished field lead to within `r` of this point? */
  leadsTo(x: number, y: number, r: number): boolean {
    const dx = x - this.goalX;
    const dy = y - this.goalY;
    return this.ready && dx * dx + dy * dy < r * r;
  }

  /** Starts a new field around the goal tiles (map tile indices). */
  start(src: FlowSource, x0: number, y0: number, goals: readonly number[]): void {
    this.nx0 = Math.max(0, Math.min(MAP - this.w, x0));
    this.ny0 = Math.max(0, Math.min(MAP - this.h, y0));
    this.src = src;
    this.back.fill(FAR);
    this.tileCost.fill(0);
    this.head.fill(-1);
    this.entries = 0;
    this.open = 0;
    this.level = 0;
    this.busy = true;
    this.version = src.grid.version;
    for (const g of goals) {
      const x = (g % MAP) - this.nx0;
      const y = Math.floor(g / MAP) - this.ny0;
      if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.push(y * this.w + x, 0);
    }
  }

  private push(i: number, d: number): void {
    this.back[i] = d;
    if (this.entries === this.node.length) return;
    const e = this.entries++;
    this.node[e] = i;
    this.link[e] = this.head[d % RING];
    this.head[d % RING] = e;
    this.open++;
  }

  private costOf(i: number): number {
    let c = this.tileCost[i];
    if (c === 0) {
      const x = i % this.w;
      c = this.tileCost[i] = standing(this.src!, ((i - x) / this.w + this.ny0) * MAP + x + this.nx0);
    }
    return c;
  }

  /** Works through up to `budget` tiles. True once the field is complete and in use. */
  run(budget: number): boolean {
    if (!this.busy) return true;
    const { w, h, back, head, node, link } = this;
    const src = this.src!;
    const { near } = src.grid;
    while (budget > 0 && this.open > 0) {
      const slot = this.level % RING;
      const e = head[slot];
      if (e < 0) {
        this.level++;
        continue;
      }
      head[slot] = link[e];
      this.open--;
      const i = node[e];
      const d = back[i];
      if (d < this.level) continue;
      budget--;
      const x = i % w;
      const y = (i - x) / w;
      const t = (y + this.ny0) * MAP + x + this.nx0;
      if (near[t] === 0 && x > 0 && y > 0 && x < w - 1 && y < h - 1) {
        this.flat(i, d);
        continue;
      }
      const north = y > 0 ? crossing(src, t) : NEVER;
      const south = y < h - 1 ? crossing(src, t + MAP) : NEVER;
      const west = x > 0 ? crossing(src, TILES + t) : NEVER;
      const east = x < w - 1 ? crossing(src, TILES + t + 1) : NEVER;
      const okN = north !== NEVER && this.relax(i - w, d + north);
      const okS = south !== NEVER && this.relax(i + w, d + south);
      const okW = west !== NEVER && this.relax(i - 1, d + west);
      const okE = east !== NEVER && this.relax(i + 1, d + east);
      // Diagonals only where nothing at all stands on the four edges around the corner.
      if (okN && north === 0) {
        if (okW && west === 0 && crossing(src, TILES + t - MAP) === 0 && crossing(src, t - 1) === 0)
          this.relax(i - w - 1, d, DIAGONAL - STEP);
        if (okE && east === 0 && crossing(src, TILES + t - MAP + 1) === 0 && crossing(src, t + 1) === 0)
          this.relax(i - w + 1, d, DIAGONAL - STEP);
      }
      if (okS && south === 0) {
        if (okW && west === 0 && crossing(src, TILES + t + MAP) === 0 && crossing(src, t + MAP - 1) === 0)
          this.relax(i + w - 1, d, DIAGONAL - STEP);
        if (okE && east === 0 && crossing(src, TILES + t + MAP + 1) === 0 && crossing(src, t + MAP + 1) === 0)
          this.relax(i + w + 1, d, DIAGONAL - STEP);
      }
    }
    if (this.open > 0) return false;
    const t = this.dist;
    this.dist = this.back;
    this.back = t;
    this.x0 = this.nx0;
    this.y0 = this.ny0;
    this.goalX = this.aimX;
    this.goalY = this.aimY;
    this.busy = false;
    this.ready = true;
    return true;
  }

  /** Open ground on all nine tiles: every neighbour costs the same. */
  private flat(i: number, d: number): void {
    const { back, w } = this;
    const a = d + STEP;
    if (a < back[i - w]) this.push(i - w, a);
    if (a < back[i + w]) this.push(i + w, a);
    if (a < back[i - 1]) this.push(i - 1, a);
    if (a < back[i + 1]) this.push(i + 1, a);
    const b = d + DIAGONAL;
    if (b < back[i - w - 1]) this.push(i - w - 1, b);
    if (b < back[i - w + 1]) this.push(i - w + 1, b);
    if (b < back[i + w - 1]) this.push(i + w - 1, b);
    if (b < back[i + w + 1]) this.push(i + w + 1, b);
  }

  /** Tries to improve a tile. Returns whether anybody can stand there at all. */
  private relax(i: number, d: number, extra = 0): boolean {
    const c = this.costOf(i);
    if (c === NEVER) return false;
    const n = d + c + extra;
    if (n < this.back[i]) this.push(i, n);
    return true;
  }

  /** Distance of a map tile to the goal, FAR outside the window or without a way. */
  at(tx: number, ty: number): number {
    const x = tx - this.x0;
    const y = ty - this.y0;
    return x < 0 || y < 0 || x >= this.w || y >= this.h ? FAR : this.dist[y * this.w + x];
  }

  /**
   * Next tile on the way to the goal, or -1. Prefers neighbours that need no breaking in.
   * Whoever was pushed beside a piece of furniture, where nobody has room to stand, finds out again as well.
   */
  next(src: FlowSource, tx: number, ty: number): number {
    const here = this.at(tx, ty);
    if (here === 0) return -1;
    const t = ty * MAP + tx;
    let best = -1;
    let cost = here;
    const n = ty > 0 ? crossing(src, t) : NEVER;
    const s = ty < MAP - 1 ? crossing(src, t + MAP) : NEVER;
    const w = tx > 0 ? crossing(src, TILES + t) : NEVER;
    const e = tx < MAP - 1 ? crossing(src, TILES + t + 1) : NEVER;
    const look = (dx: number, dy: number, c: number): void => {
      const d = this.at(tx + dx, ty + dy);
      if (d === FAR || d + c >= cost) return;
      cost = d + c;
      best = t + dy * MAP + dx;
    };
    if (n !== NEVER) look(0, -1, n);
    if (s !== NEVER) look(0, 1, s);
    if (w !== NEVER) look(-1, 0, w);
    if (e !== NEVER) look(1, 0, e);
    if (n === 0 && w === 0 && crossing(src, TILES + t - MAP) === 0 && crossing(src, t - 1) === 0) look(-1, -1, 0);
    if (n === 0 && e === 0 && crossing(src, TILES + t - MAP + 1) === 0 && crossing(src, t + 1) === 0)
      look(1, -1, 0);
    if (s === 0 && w === 0 && crossing(src, TILES + t + MAP) === 0 && crossing(src, t + MAP - 1) === 0)
      look(-1, 1, 0);
    if (s === 0 && e === 0 && crossing(src, TILES + t + MAP + 1) === 0 && crossing(src, t + MAP + 1) === 0)
      look(1, 1, 0);
    return best;
  }
}
