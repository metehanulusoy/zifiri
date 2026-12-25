import type { Game } from '../../src/app/app.ts';
import { idleInput } from '../../src/sim/input.ts';
import type { Vehicle } from '../../src/sim/state.ts';
import { Ground, MAP, TILE, type World } from '../../src/world/grid.ts';
import { drivable } from '../../src/world/reach.ts';

/** What a tile beside the road costs against one on it. */
const OFF_ROAD = 6;
/** Tiles the driver looks ahead. */
const AHEAD = 4;

/** The truck needs two by two tiles; a place on its way is named by the first of the four. */
const middle = (tile: number): [number, number] => [((tile % MAP) + 1) * TILE, (Math.floor(tile / MAP) + 1) * TILE];

/** The cheapest way over tiles that carry a truck, on the road where there is one. */
function route(w: World, ok: Uint8Array, from: number, to: number): number[] {
  const cost = new Int32Array(MAP * MAP).fill(-1);
  const back = new Int32Array(MAP * MAP);
  const rows: number[][] = [[from]];
  cost[from] = 0;
  for (let d = 0; d < rows.length; d++) {
    for (const i of rows[d] ?? []) {
      if (cost[i] !== d) continue;
      if (i === to) {
        const way = [to];
        while (way[0] !== from) way.unshift(back[way[0]]);
        return way;
      }
      for (const next of [i - 1, i + 1, i - MAP, i + MAP]) {
        if (ok[next] !== 1) continue;
        const c = d + (w.ground[next] === Ground.Asphalt ? 1 : OFF_ROAD);
        if (cost[next] >= 0 && cost[next] <= c) continue;
        cost[next] = c;
        back[next] = i;
        (rows[c] ??= []).push(next);
      }
    }
  }
  return [];
}

/** The tile of `ok` next to a point given in shares of the map. */
function nearest(ok: Uint8Array, u: number, v: number): number {
  let best = -1;
  let far = Infinity;
  ok.forEach((on, i) => {
    const d = ((i % MAP) - u * MAP) ** 2 + (Math.floor(i / MAP) - v * MAP) ** 2;
    if (on !== 0 && d < far) [best, far] = [i, d];
  });
  return best;
}

export interface Trip {
  done: boolean;
  /** Pixels driven and pixels a straight line would have been. */
  driven: number;
  straight: number;
  /** Times the truck stood still and was put back on its way. */
  helped: number;
  /** Milliseconds of every picture. */
  pictures: number[];
}

/** Drives the truck from the north-west to the south-east of the valley at full speed and times every picture. */
export function drive(): Trip {
  const game = (window as unknown as { zifiri: Game }).zifiri;
  const sim = game.sim!;
  const { s, world } = sim;
  sim.debug.god = true;
  const p = s.player;
  const v = s.vehicles.find(q => q.kind === 'truck')!;
  const start = world.spots.find(q => q.kind === 'truck')!;
  const free = drivable(world, Math.floor(start.y / TILE) * MAP + Math.floor(start.x / TILE));
  const ok = free.map((on, i) => on & free[i + 1] & free[i + MAP] & free[i + MAP + 1]);
  const way = route(world, ok, nearest(ok, 0, 0), nearest(ok, 1, 1));
  const trip: Trip = { done: false, driven: 0, straight: 0, helped: 0, pictures: [] };
  const [fx, fy] = middle(way[0]);
  const [tx, ty] = middle(way[way.length - 1]);
  trip.straight = Math.hypot(tx - fx, ty - fy);

  const put = (q: Vehicle, at: number): void => {
    const [x, y] = middle(way[at]);
    const [nx, ny] = middle(way[Math.min(way.length - 1, at + 2)]);
    Object.assign(q, { x, y, px: x, py: y, vx: 0, vy: 0, speed: 0, angle: Math.atan2(ny - y, nx - x) });
  };
  put(v, 0);
  Object.assign(v, { hasBattery: true, hasTyre: true, battery: 100, hp: 200, engine: true, lights: true });
  Object.assign(p, { vehicle: v.id, mode: 'drive', action: null });

  let at = 0;
  let still = 0;
  let [mx, my] = [0, 0];
  game.input.sample = (_, frame) => void Object.assign(frame, idleInput(), { mx, my });
  const inside = game as unknown as { step(): void; draw(alpha: number, ms: number): void };
  const { step, draw } = inside;
  inside.step = () => {
    if (trip.done) return step.call(game);
    v.fuel = 40;
    while (at < way.length - 1 && Math.hypot(middle(way[at])[0] - v.x, middle(way[at])[1] - v.y) < AHEAD * TILE)
      at++;
    const [x, y] = middle(way[at]);
    const d = Math.hypot(x - v.x, y - v.y);
    [mx, my] = [(x - v.x) / d, (y - v.y) / d];
    const [ox, oy] = [v.x, v.y];
    step.call(game);
    const moved = Math.hypot(v.x - ox, v.y - oy);
    trip.driven += moved;
    still = moved < 0.2 ? still + 1 : 0;
    if (still > 90) {
      trip.helped++;
      put(v, at);
      still = 0;
    }
    if (at === way.length - 1) trip.done = true;
  };
  inside.draw = (alpha, ms) => {
    const from = performance.now();
    draw.call(game, alpha, ms);
    if (!trip.done) trip.pictures.push(performance.now() - from);
  };
  return trip;
}
