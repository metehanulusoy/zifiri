import { isFree } from '../../src/sim/collide.ts';
import { edgeBetween, edgeKind, edgeStops, edgeStructure, Who, type WhoId } from '../../src/sim/gridmap.ts';
import type { Sim } from '../../src/sim/sim.ts';
import { EDGE_BLOCKS, MAP, SUB, SUBS } from '../../src/world/grid.ts';

/** Cells of half a tile along one side of the piece of ground the bot thinks about. */
export const SPAN = 72;
const N = SPAN * SPAN;
/** Tiles that the piece of ground touches along one side. */
const WIDE = SPAN / 2 + 1;
export const NEVER = 255;
const ABOUT_TO_FALL = 45;

/** Steps of half a tile from one or more places, as somebody who does not break anything would walk. */
export class Steps {
  readonly at = new Uint8Array(N);
  readonly from = new Int16Array(N);
  private readonly queue = new Int16Array(N);
  private readonly free = new Uint8Array(N);
  /** What is known about the northern and western borders of the tiles: 0 nothing yet, 1 open, 2 closed. */
  private readonly borders = new Uint8Array(WIDE * WIDE * 2);
  private readonly who: WhoId;
  private version = -1;
  private x0 = -1;
  private y0 = -1;

  constructor(who: WhoId) {
    this.who = who;
  }

  index(x: number, y: number): number {
    const cx = Math.floor(x / SUB) - this.x0;
    const cy = Math.floor(y / SUB) - this.y0;
    return cx < 0 || cy < 0 || cx >= SPAN || cy >= SPAN ? -1 : cy * SPAN + cx;
  }

  centre(i: number): [number, number] {
    return [((i % SPAN) + this.x0 + 0.5) * SUB, (Math.floor(i / SPAN) + this.y0 + 0.5) * SUB];
  }

  /**
   * Moves the window when the bot has come near its border, and looks again at what can be stood on
   * whenever something was built or broken.
   */
  look(sim: Sim, x: number, y: number): void {
    const cx = Math.floor(x / SUB);
    const cy = Math.floor(y / SUB);
    const inside =
      this.x0 >= 0 && Math.abs(cx - this.x0 - SPAN / 2) < SPAN / 4 && Math.abs(cy - this.y0 - SPAN / 2) < SPAN / 4;
    if (inside && this.version === sim.grid.version) return;
    this.version = sim.grid.version;
    if (!inside) {
      this.x0 = Math.min(SUBS - SPAN, Math.max(0, cx - SPAN / 2));
      this.y0 = Math.min(SUBS - SPAN, Math.max(0, cy - SPAN / 2));
    }
    for (let i = 0; i < N; i++) {
      const [px, py] = this.centre(i);
      this.free[i] = isFree(sim, px, py, 3.8, this.who) ? 1 : 0;
    }
  }

  /** The nearest cell that can be stood on: bodies are often pushed a little off the cells. */
  near(x: number, y: number): number {
    const i = this.index(x, y);
    if (i < 0 || this.free[i] === 1) return i;
    for (const d of [1, -1, SPAN, -SPAN, SPAN + 1, SPAN - 1, -SPAN + 1, -SPAN - 1])
      if (this.free[i + d] === 1) return i + d;
    return i;
  }

  /** A wall that is about to fall is no wall for whoever thinks a few seconds ahead. */
  private stops(sim: Sim, key: number): boolean {
    if (!edgeStops(sim, key, this.who)) return false;
    if (this.who === Who.Friend) return true;
    const st = edgeStructure(sim, key);
    return !st || st.hp > ABOUT_TO_FALL || EDGE_BLOCKS[edgeKind(sim.world, key)] === 1;
  }

  /** Is the border closed between two cells that lie beside each other in different tiles? */
  private closed(sim: Sim, x: number, y: number, nx: number, ny: number): boolean {
    const { x0, y0, borders } = this;
    const west = nx !== x ? 1 : 0;
    const tx = (Math.max(x, nx) + x0) >> 1;
    const ty = (Math.max(y, ny) + y0) >> 1;
    const k = ((ty - (y0 >> 1)) * WIDE + tx - (x0 >> 1)) * 2 + west;
    if (borders[k] === 0) {
      const here = ty * MAP + tx;
      borders[k] = this.stops(sim, edgeBetween(west ? here - 1 : here - MAP, here)) ? 2 : 1;
    }
    return borders[k] === 2;
  }

  /**
   * `crowd` holds the steps of others: cells they stand on are no way through. Nor are those where it is `hot`.
   */
  spread(sim: Sim, starts: readonly number[], crowd?: Uint8Array, hot?: (x: number, y: number) => boolean): void {
    const { at, from, queue, free, x0, y0 } = this;
    at.fill(NEVER);
    this.borders.fill(0);
    let head = 0;
    let tail = 0;
    for (const i of starts) {
      if (i < 0 || at[i] === 0) continue;
      at[i] = 0;
      from[i] = -1;
      queue[tail++] = i;
    }
    while (head < tail) {
      const i = queue[head++];
      const d = at[i] + 1;
      if (d >= NEVER) continue;
      const x = i % SPAN;
      const y = (i - x) / SPAN;
      for (let k = 0; k < 4; k++) {
        const nx = x + (k === 0 ? 1 : k === 1 ? -1 : 0);
        const ny = y + (k === 2 ? 1 : k === 3 ? -1 : 0);
        if (nx < 0 || ny < 0 || nx >= SPAN || ny >= SPAN) continue;
        const j = ny * SPAN + nx;
        if (at[j] <= d || free[j] === 0 || (crowd && crowd[j] <= 1) || hot?.(...this.centre(j))) continue;
        const crosses = (x + x0) >> 1 !== (nx + x0) >> 1 || (y + y0) >> 1 !== (ny + y0) >> 1;
        if (crosses && this.closed(sim, x, y, nx, ny)) continue;
        at[j] = d;
        from[j] = i;
        queue[tail++] = j;
      }
    }
  }

  /** The cell to walk to next on the way to `goal`, a few cells ahead where the way is straight. */
  toward(goal: number): number {
    const way: number[] = [];
    for (let i = goal; i >= 0 && this.from[i] >= 0; i = this.from[i]) way.push(i);
    if (way.length === 0) return goal;
    const n = way.length;
    let k = n - 1;
    const step = n > 1 ? way[n - 2] - way[n - 1] : 0;
    while (k > 0 && n - k < 4 && way[k - 1] - way[k] === step) k--;
    return way[k];
  }
}

export const forMe = (): Steps => new Steps(Who.Friend);
export const forThem = (): Steps => new Steps(Who.Zombie);
