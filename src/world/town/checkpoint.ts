import type { Rng } from '../../core/rng.ts';
import { Edge, Ground, Side, type SideId } from '../grid.ts';
import { scatter } from './garden.ts';
import { strew } from './industry.ts';
import { build, sizeOf } from './shell.ts';
import { claim, eachTile, fenceSide, On, put, regionId, Use, type Rect, type Site } from './site.ts';

/** Roadblock below the closed tunnel. Everybody has left in a hurry; nobody is to be seen. */
export function layCheckpoint(s: Site): void {
  const rng = s.rng('checkpoint');
  const region = regionId('checkpoint');
  const { E, S, W, N } = Side;
  const west: Rect = { x: 121, y: 15, w: 16, l: 29 };
  const east: Rect = { x: 143, y: 15, w: 19, l: 24 };
  claim(s, west, Use.Lot, Ground.Dirt);
  claim(s, east, Use.Lot, Ground.Gravel);
  tunnel(s, rng);

  const long = sizeOf('barracks', S, rng);
  build(s, { style: 'barracks', region, x: 122, y: 17, ...long, front: S, name: 'barracks' }, rng);
  const second = sizeOf('barracks', N, rng);
  build(s, { style: 'barracks', region, x: 122, y: 36, ...second, front: N, name: 'mess' }, rng);
  const post = sizeOf('guardhouse', W, rng);
  build(s, { style: 'guardhouse', region, x: 143, y: 27, ...post, front: W, name: 'guard', text: 'DUR' }, rng);
  const store = sizeOf('guardhouse', E, rng);
  build(s, { style: 'guardhouse', region, x: 137 - store.w - 1, y: 27, ...store, front: E, name: 'guard2' }, rng);

  // The yard between the barracks and the tents across the road.
  put(s, 'tent', 124.4, 27.6, { rot: 0, variant: 0 });
  put(s, 'tent', 124.4, 31.8, { rot: 0, variant: 1 });
  put(s, 'tent', 152.6, 18, { rot: 1, variant: 0 });
  put(s, 'tent', 156.4, 18, { rot: 1, variant: 1 });
  put(s, 'aidTent', 152.6, 23.8, { rot: 0 });
  put(s, 'watchTower', 146, 20.5, { variant: rng.int(2) });
  put(s, 'container', 158, 27.5, { rot: 1, variant: 1 });
  put(s, 'container', 153.6, 34.6, { rot: 0, variant: 1 });
  put(s, 'floodlight', 143.6, 25.4, { rot: 2 });
  put(s, 'floodlight', 136.2, 34.8, { rot: 0 });
  strew(
    s,
    { x: 143, y: 16, w: 18, l: 21 },
    ['armyCrate', 'armyCrate', 'armyCrate', 'crates', 'barrel', 'armyCrate', 'spool'],
    rng,
  );
  strew(s, { x: 122, y: 25, w: 11, l: 10 }, ['armyCrate', 'armyCrate', 'barrel', 'pallets', 'armyCrate'], rng);
  put(s, 'truckWreck', 156, 31, { rot: rng.pick([0, 2] as const), variant: 1 });
  fenceSide(s, east, E, Edge.Chain, k => k === 14 || rng.chance(0.05));
  fenceSide(s, east, S, Edge.Chain, k => k === 6 || k === 7 || rng.chance(0.05));
  fenceSide(s, west, W, Edge.Chain, k => k === 13 || rng.chance(0.05));
  fenceSide(s, west, S, Edge.Chain, k => k === 5 || rng.chance(0.05));

  barriers(s, rng);
  scatter(s, { x: 118, y: 12, w: 46, l: 34 }, ['bush', 'fern', 'bush'], 0.03, rng);
}

/** The road out of the valley ends in the rubble of its own tunnel. */
function tunnel(s: Site, rng: Rng): void {
  const { w, use } = s;
  eachTile({ x: 134, y: 0, w: 12, l: 13 }, (i, x, y) => {
    if (y < 10 || x < 137 || x > 142) use[i] = Use.Wall;
    else use[i] = Use.Lot;
    w.mark[i] = 0;
  });
  put(s, 'tunnel', 140, 12, { rot: 1, on: On.any });
  for (let k = 0; k < 4; k++)
    put(s, 'roadBlock', 137.5 + k * 1.7, 15.5 + (k % 2) * 0.6, { rot: 1, variant: k, on: On.any });
  put(s, 'minibus', 138.8, 18, { rot: 3, variant: 3 + rng.int(3), on: On.any });
  put(s, 'car', 141.2, 19.2, { rot: 3, variant: 7 + rng.int(7), on: On.any });
}

/** Chicane on the main road. There is always a lane of two tiles left, first on one side, then on the other. */
function barriers(s: Site, rng: Rng): void {
  // Not on the door steps of the two guard houses.
  const on = On.road | On.pave;
  const flip = rng.chance(0.5);
  const at = (x: number): number => (flip ? 280 - x : x);
  const side = (rot: SideId): SideId => (flip ? (((rot + 2) % 4) as SideId) : rot);
  put(s, 'barrierArm', at(141.4), 30, { rot: side(1), variant: 1, on });
  put(s, 'sandbags', at(142.4), 31.6, { rot: 1, on });
  put(s, 'sandbags', at(140.6), 33.4, { rot: 1, on });
  put(s, 'roadBlock', at(138.4), 38.5, { rot: 1, variant: 0, on });
  put(s, 'roadBlock', at(137.4), 40.4, { rot: 0, variant: 1, on });
  put(s, 'roadBlock', at(141.6), 45.5, { rot: 1, variant: 0, on });
  put(s, 'razorWire', at(142.9), 43.6, { rot: 0, on });
  for (const [x, y] of [
    [134.6, 45.6],
    [136, 47.2],
    [144.6, 41.4],
    [145.4, 43.2],
  ] as const)
    put(s, 'tankTrap', x, y, { variant: rng.int(2), on });
  for (const [x, y] of [
    [139, 47.5],
    [140, 48],
    [141, 47.4],
    [138.4, 36.4],
    [141.4, 36],
  ] as const)
    put(s, 'cone', x, y, { on });
  put(s, 'signPost', 143.4, 48.6, { rot: 1, variant: 0, on });
}
