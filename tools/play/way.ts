import { PLAYER } from '../../src/data/player.ts';
import { isFree } from '../../src/sim/collide.ts';
import { edgeBetween, edgeKind, edgeStops, Who } from '../../src/sim/gridmap.ts';
import type { Sim } from '../../src/sim/sim.ts';
import { distanceTo } from '../../src/sim/vehicle/body.ts';
import { Edge, MAP, SUB, SUBS } from '../../src/world/grid.ts';

const N = SUBS * SUBS;
/** The middle of a cell lies four pixels from a border, so whoever stands there still touches no wall. */
const BODY = 3.8;
/** Opening something costs as much time as so many steps. */
const DOOR = 6;
const BUCKETS = DOOR + 1;
const OPENS: Partial<Record<number, number>> = {
  [Edge.Door]: Edge.DoorOpen,
  [Edge.Garage]: Edge.GarageOpen,
  [Edge.Gate]: Edge.GateOpen,
};

export const cellOf = (x: number, y: number): number => Math.floor(y / SUB) * SUBS + Math.floor(x / SUB);
export const middleOf = (c: number): [number, number] => [
  ((c % SUBS) + 0.5) * SUB,
  (Math.floor(c / SUBS) + 0.5) * SUB,
];
const tileOf = (c: number): number => (Math.floor(c / SUBS) >> 1) * MAP + ((c % SUBS) >> 1);

/** Ways through the whole town, as somebody finds them who opens the doors on his way. */
export class Way {
  private readonly cost = new Int32Array(N);
  private readonly from = new Int32Array(N);
  private readonly stand = new Int8Array(N);
  private version = -1;
  /** The same town with every door open that a hand can open. */
  private open: Sim | null = null;

  private look(sim: Sim): Sim {
    if (this.open && this.version === sim.grid.version) return this.open;
    this.version = sim.grid.version;
    this.stand.fill(0);
    const ajar = (kinds: Uint8Array): Uint8Array => kinds.map(k => OPENS[k] ?? k);
    const { world } = sim;
    this.open = { ...sim, world: { ...world, edgeN: ajar(world.edgeN), edgeW: ajar(world.edgeW) } };
    return this.open;
  }

  private free(open: Sim, c: number): boolean {
    if (this.stand[c] === 0) {
      const [x, y] = middleOf(c);
      const clear = open.s.vehicles.every(v => distanceTo(v, x, y) > PLAYER.radius);
      this.stand[c] = clear && isFree(open, x, y, BODY, Who.Friend) ? 1 : -1;
    }
    return this.stand[c] > 0;
  }

  /** Steps from one place to the first cell that is good enough, itself included. Empty when there is none. */
  find(sim: Sim, x: number, y: number, good: (x: number, y: number) => boolean): number[] {
    const open = this.look(sim);
    const { cost, from } = this;
    cost.fill(-1);
    const rows: number[][] = Array.from({ length: BUCKETS }, () => []);
    const start = cellOf(x, y);
    cost[start] = 0;
    from[start] = -1;
    rows[0].push(start);
    for (let d = 0, idle = 0; idle < BUCKETS; d++) {
      const row = rows[d % BUCKETS];
      idle = row.length === 0 ? idle + 1 : 0;
      for (const c of row) {
        if (cost[c] !== d) continue;
        if (good(...middleOf(c))) return this.back(c);
        this.spread(sim, open, c, d, rows);
      }
      row.length = 0;
    }
    return [];
  }

  private spread(sim: Sim, open: Sim, c: number, d: number, rows: number[][]): void {
    const { cost, from } = this;
    const cx = c % SUBS;
    for (const by of [1, -1, SUBS, -SUBS]) {
      const next = c + by;
      if (next < 0 || next >= N || Math.abs((next % SUBS) - cx) > 1 || !this.free(open, next)) continue;
      let price = 1;
      const [t, u] = [tileOf(c), tileOf(next)];
      if (t !== u) {
        const key = edgeBetween(t, u);
        if (edgeStops(open, key, Who.Friend)) continue;
        if (OPENS[edgeKind(sim.world, key)] !== undefined) price = DOOR;
      }
      if (cost[next] >= 0 && cost[next] <= d + price) continue;
      cost[next] = d + price;
      from[next] = c;
      rows[(d + price) % BUCKETS].push(next);
    }
  }

  private back(c: number): number[] {
    const way: number[] = [];
    for (let i = c; i >= 0; i = this.from[i]) way.push(i);
    return way.reverse();
  }
}

/** The closed door between two cells of a way, or -1. */
export function doorBetween(sim: Sim, a: number, b: number): number {
  const [t, u] = [tileOf(a), tileOf(b)];
  if (t === u) return -1;
  const key = edgeBetween(t, u);
  return OPENS[edgeKind(sim.world, key)] === undefined ? -1 : key;
}
