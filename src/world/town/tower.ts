import { dist } from '../../core/dmath.ts';
import { Edge, Ground, Side, type SideId } from '../grid.ts';
import { enclose, scatter } from './garden.ts';
import { noiseMap } from './noise.ts';
import { build, sizeOf } from './shell.ts';
import { claim, eachTile, On, put, regionId, Use, type Rect, type Site } from './site.ts';

/** Top of the hill; the rock steps run in rings around it. */
export const PEAK = { x: 29, y: 66 } as const;

/** Relay station on the hill in the north-west, with the mast that everybody sees from the town. */
export function layTower(s: Site): void {
  const rng = s.rng('tower');
  const region = regionId('tower');
  const top: Rect = { x: 21, y: 57, w: 18, l: 17 };
  claim(s, top, Use.Lot, Ground.Gravel);
  const size = sizeOf('towerHut', Side.S, rng);
  const b = build(
    s,
    { style: 'towerHut', region, x: 22 + rng.int(2), y: 59, ...size, front: Side.S, name: 'towerHut' },
    rng,
  );
  put(s, 'radioMast', 35.5, 62.5, { variant: 0 });
  put(s, 'bigDish', 37.5, 70.5, { rot: 1, variant: 0 });
  put(s, 'dish', b.x + 2, b.y + 2, { z: b.height, on: On.any, rot: 1, variant: 0 });
  put(s, 'dish', b.x + 5, b.y + 3, { z: b.height, on: On.any, rot: 0, variant: 1 });
  put(s, 'acUnit', b.x + 7, b.y + 5, { z: b.height, on: On.any });
  put(s, 'transformer', 23, 71.6, { rot: 0, variant: 0 });
  put(s, 'barrel', 25, 72.6, { variant: 0 });
  put(s, 'barrel', 25.6, 71.8, { variant: 0 });
  put(s, 'crates', 32.4, 72.2, { variant: rng.int(3) });
  put(s, 'car', 29.4, 71.4, { rot: rng.pick([0, 2] as const), variant: 7 + rng.int(7) });
  enclose(s, top, Edge.Chain, rng, { [Side.S]: [6, 7, 8, 9], [Side.E]: [10], [Side.N]: [9], [Side.W]: [3] }, 0.05);
  const shed = sizeOf('shed', Side.W, rng);
  build(s, { style: 'shed', region, x: 41, y: 86, ...shed, front: Side.W, name: 'towerShed' }, rng);
  steps(s);
  scatter(s, { x: 14, y: 48, w: 34, l: 44 }, ['rock', 'bush', 'boulder', 'fern', 'rock', 'bush'], 0.05, rng);
}

/** Rock steps in rings; the track and a few gullies cut through them. */
function steps(s: Site): void {
  const { w, use } = s;
  const bend = noiseMap(9, w.seed + 31);
  const gully = noiseMap(6, w.seed + 32);
  const ring = (x: number, y: number): number => {
    const d = dist(x - PEAK.x, (y - PEAK.y) * 0.95) + (bend[(y | 0) * 256 + (x | 0)] - 0.5) * 6;
    return d < 13 ? -1 : Math.floor((d - 13) / 7);
  };
  eachTile({ x: 6, y: 40, w: 48, l: 62 }, (i, x, y) => {
    const u = use[i];
    if (u !== Use.Free || gully[i] > 0.6) return;
    const r = ring(x, y);
    if (r < 0 || r > 2) return;
    for (const [side, dx, dy] of [
      [0, 1, 0],
      [1, 0, 1],
      [2, -1, 0],
      [3, 0, -1],
    ] as const) {
      if (ring(x + dx, y + dy) !== r + 1) continue;
      put(s, 'ledge', x + 0.5, y + 0.5, { rot: side as SideId, variant: (x * 3 + y) % 4 });
      return;
    }
  });
}
