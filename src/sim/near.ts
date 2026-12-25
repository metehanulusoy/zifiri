import { SIZE, type World } from '../world/grid.ts';
import type { Sim } from './sim.ts';
import { ZState, type GameState } from './state.ts';

/** Whoever stands this near to a wall is at it. */
const AT_WALL = 52;

/** Is one of the dead who are awake at this place? */
export function isBeset({ zombies: z }: GameState, x: number, y: number, r = AT_WALL): boolean {
  for (let i = 0; i < z.n; i++)
    if (z.alive[i] === 1 && z.state[i] !== ZState.Sleep && (z.x[i] - x) ** 2 + (z.y[i] - y) ** 2 < r * r)
      return true;
  return false;
}

/** Is one of them after the player and nearer than this? */
export function isHunted({ zombies: z, player: p }: GameState, r: number): boolean {
  for (let i = 0; i < z.n; i++)
    if (
      z.alive[i] === 1 &&
      z.prey[i] === 0 &&
      (z.state[i] === ZState.Chase || z.state[i] === ZState.Attack) &&
      (z.x[i] - p.x) ** 2 + (z.y[i] - p.y) ** 2 < r * r
    )
      return true;
  return false;
}

const CELL = 64;
const COLS = SIZE / CELL;

interface Index {
  world: World;
  start: Int32Array;
  items: Int32Array;
}

let index: Index | null = null;

function build(w: World): Index {
  const n = COLS * COLS;
  const start = new Int32Array(n + 1);
  const cellOf = (i: number): number => {
    const p = w.props[i];
    const cx = Math.min(COLS - 1, Math.max(0, Math.floor(p.x / CELL)));
    return Math.min(COLS - 1, Math.max(0, Math.floor(p.y / CELL))) * COLS + cx;
  };
  for (let i = 0; i < w.props.length; i++) start[cellOf(i) + 1]++;
  for (let c = 0; c < n; c++) start[c + 1] += start[c];
  const fill = start.slice();
  const items = new Int32Array(w.props.length);
  for (let i = 0; i < w.props.length; i++) items[fill[cellOf(i)]++] = i;
  return { world: w, start, items };
}

/** Calls `visit` for every prop whose middle lies within r of the point. Props never move, so a fixed grid does. */
export function propsNear(
  sim: Sim,
  x: number,
  y: number,
  r: number,
  visit: (prop: number, d2: number) => void,
): void {
  if (index?.world !== sim.world) index = build(sim.world);
  const { start, items } = index;
  const x1 = Math.min(COLS - 1, Math.floor((x + r) / CELL));
  const y1 = Math.min(COLS - 1, Math.floor((y + r) / CELL));
  for (let cy = Math.max(0, Math.floor((y - r) / CELL)); cy <= y1; cy++)
    for (let cx = Math.max(0, Math.floor((x - r) / CELL)); cx <= x1; cx++) {
      const c = cy * COLS + cx;
      for (let k = start[c]; k < start[c + 1]; k++) {
        const p = sim.world.props[items[k]];
        const d2 = (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y);
        if (d2 <= r * r) visit(items[k], d2);
      }
    }
}
