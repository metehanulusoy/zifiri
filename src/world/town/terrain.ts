import { dist } from '../../core/dmath.ts';
import { Edge, Ground, MAP } from '../grid.ts';
import { noiseAt, noiseMap } from './noise.ts';
import { SETTLED } from './plan.ts';
import { blockTile, eachTile, On, put, Use, type Site } from './site.ts';

/** Meadow and forest floor. `woods` is reused later to decide where trees stand. */
export function layGround(s: Site): void {
  const { w, woods, town } = s;
  const n = noiseMap(21, w.seed + 1);
  const worn = noiseMap(13, w.seed + 2);
  const soft = 9;
  for (const r of SETTLED)
    for (let y = Math.max(0, r.y - soft); y < Math.min(MAP, r.y + r.l + soft); y++)
      for (let x = Math.max(0, r.x - soft); x < Math.min(MAP, r.x + r.w + soft); x++) {
        const d = Math.max(r.x - x, x - r.x - r.w + 1, r.y - y, y - r.y - r.l + 1);
        const t = Math.min(1, (soft - d) / (soft + 3));
        const i = y * MAP + x;
        if (t > town[i]) town[i] = t;
      }
  for (let i = 0; i < MAP * MAP; i++) {
    const v = Math.min(1, Math.max(0, (n[i] - 0.18) * 1.7)) * (1 - 0.86 * town[i]);
    woods[i] = v;
    w.ground[i] = v > 0.4 ? Ground.Forest : worn[i] > 0.77 ? Ground.Dirt : Ground.Grass;
  }
}

export const LAKE = { x: 213, y: 187, rx: 25, ry: 13 } as const;

/** The stream comes out of the western rock, passes under the main road and feeds the lake. */
export const STREAM: readonly (readonly [number, number])[] = [
  [38, 205],
  [50, 203.5],
  [72, 203.5],
  [92, 202.5],
  [106, 200],
  [118, 194],
  [132, 190.5],
  [150, 190],
  [164, 190],
  [176, 191.5],
  [192, 188],
];

/**
 * Lake and stream. Roads and paths that are already there cross them on bridges, and a path that ends
 * in the lake becomes a jetty.
 */
export function carveWater(s: Site): void {
  const { w, use } = s;
  const bend = noiseMap(12, w.seed + 5);
  // 1 stream, 2 shore, 3 lake.
  const wet = new Uint8Array(MAP * MAP);
  const reach = 1.35;
  for (let y = Math.floor(LAKE.y - LAKE.ry * reach); y <= LAKE.y + LAKE.ry * reach; y++)
    for (let x = Math.floor(LAKE.x - LAKE.rx * reach); x <= Math.min(MAP - 1, LAKE.x + LAKE.rx * reach); x++) {
      const i = y * MAP + x;
      const d = dist((x - LAKE.x) / LAKE.rx, (y - LAKE.y) / LAKE.ry) + (bend[i] - 0.5) * 0.55;
      if (d < 1) wet[i] = 3;
      else if (d < 1.13) wet[i] = 2;
    }
  for (let k = 0; k + 1 < STREAM.length; k++) {
    const [ax, ay] = STREAM[k];
    const [bx, by] = STREAM[k + 1];
    const n = Math.ceil(dist(bx - ax, by - ay) * 2);
    for (let q = 0; q <= n; q++) {
      const cx = ax + ((bx - ax) * q) / n;
      const at = ay + ((by - ay) * q) / n;
      const cy = at + (bend[Math.floor(at) * MAP + Math.floor(cx)] - 0.5) * 5 * (k === 0 ? 0 : 1);
      for (let y = Math.floor(cy - 2.6); y <= cy + 2.6; y++)
        for (let x = Math.floor(cx - 2.6); x <= cx + 2.6; x++) {
          const d = dist(x + 0.5 - cx, y + 0.5 - cy);
          const i = y * MAP + x;
          if (d < 1.25 && wet[i] !== 3) wet[i] = 1;
          else if (d < 2.1 && wet[i] === 0) wet[i] = 2;
        }
    }
  }
  for (let i = 0; i < MAP * MAP; i++) {
    if (wet[i] === 0) continue;
    const u = use[i];
    if (u === Use.Road || u === Use.Pave) continue;
    if (wet[i] === 2) {
      if (u === Use.Free) w.ground[i] = bend[i] > 0.56 ? Ground.Gravel : Ground.Sand;
      continue;
    }
    if (u === Use.Way) {
      w.ground[i] = Ground.Plank;
      continue;
    }
    use[i] = Use.Water;
    w.ground[i] = Ground.Water;
    blockTile(w, i, 3);
  }
  rails(s, wet);
}

/**
 * The stream falls out of the rock in the west. A spur of it reaches out to the first pool, wherever the
 * noise has left the rest of the rock.
 */
export function layFall(s: Site): void {
  const { use, w } = s;
  const [x, y] = STREAM[0];
  eachTile({ x: x - 14, y: y - 8, w: 13, l: 16 }, (i, tx, ty) => {
    const d = dist((tx + 0.5 - x + 7.5) / 1.4, ty + 0.5 - y) + noiseAt(tx, ty, 4, w.seed + 33) * 3;
    if (d < 6.4 && use[i] === Use.Free) use[i] = Use.Wall;
  });
  for (const ty of [y - 1, y]) use[ty * MAP + x - 2] = Use.Lot;
  put(s, 'waterfall', x - 1.6, y, { rot: 0, on: On.any });
}

/** Railings where a bridge borders the stream; the road gets a stone parapet, the jetty nothing. */
function rails(s: Site, wet: Uint8Array): void {
  const { w, use } = s;
  const isBridge = (i: number): boolean => wet[i] === 1 && use[i] !== Use.Water;
  const rail = (i: number, j: number, list: Uint8Array): void => {
    const near = isBridge(i) && use[j] === Use.Water;
    if (near || (isBridge(j) && use[i] === Use.Water))
      list[i] = use[near ? i : j] === Use.Way ? Edge.Fence : Edge.StoneWall;
  };
  for (let y = 1; y < MAP; y++)
    for (let x = 1; x < MAP; x++) {
      const i = y * MAP + x;
      if (wet[i] === 0) continue;
      rail(i, i - MAP, w.edgeN);
      rail(i, i - 1, w.edgeW);
    }
}
