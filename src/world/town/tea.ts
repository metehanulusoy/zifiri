import type { Rng } from '../../core/rng.ts';
import { addProp } from '../builder.ts';
import { Edge, Ground, MAP, Side, TILE, type SideId } from '../grid.ts';
import { scatter } from './garden.ts';
import { strew } from './industry.ts';
import { noiseMap } from './noise.ts';
import { build, doorOn, sizeOf } from './shell.ts';
import {
  claim,
  eachTile,
  fenceSide,
  isClear,
  On,
  put,
  putNear,
  regionId,
  Use,
  type Rect,
  type Site,
} from './site.ts';

/** The slope south-west of the factory, all tea. */
const SLOPE: Rect = { x: 50, y: 201, w: 70, l: 46 };

export function layTea(s: Site): void {
  const rng = s.rng('tea');
  const region = regionId('teaFactory');
  const S = Side.S;
  const yard: Rect = { x: 121, y: 197, w: 34, l: 16 };
  claim(s, yard, Use.Lot, Ground.Gravel);
  const size = sizeOf('teaFactory', S, rng);
  const b = build(
    s,
    { style: 'teaFactory', region, x: 122 + rng.int(2), y: 212 - size.l, ...size, front: S, name: 'teaFactory' },
    rng,
  );
  claim(s, { x: 121, y: 212, w: 34, l: 1 }, Use.Lot, Ground.Yard);
  put(s, 'smokestack', b.x + b.w + 1.6, 203.5);
  put(s, 'container', 153, 208.6, { rot: 1, variant: 2 });
  for (let k = 0; k < 5; k++)
    put(s, 'roofVent', b.x + 3 + k * 5, b.y + b.l / 2 + (k % 2 ? 2.4 : -2.4), {
      z: b.height + 11,
      on: On.any,
      variant: 0,
    });

  const low: Rect = { x: 121, y: 219, w: 33, l: 15 };
  claim(s, low, Use.Lot, Ground.Gravel);
  const hold = sizeOf('store', Side.N, rng);
  build(s, { style: 'store', region, x: 122 + rng.int(2), y: 221, ...hold, front: Side.N, name: 'teaStore' }, rng);
  for (let row = 0; row < 3; row++)
    for (let k = 0; k < 4; k++)
      if (rng.chance(0.82))
        put(s, 'teaRack', 140 + k * 3.5, 222.5 + row * 4, { rot: row % 2 ? 0 : 1, variant: rng.int(3) });
  strew(
    s,
    { x: 138, y: 220, w: 15, l: 13 },
    ['teaBaskets', 'teaBaskets', 'trailer', 'teaBaskets', 'crates', 'teaBaskets'],
    rng,
  );
  put(s, 'truckWreck', 126, 215, { rot: 0, variant: rng.int(2), on: On.road });
  fenceSide(s, low, Side.E, Edge.Fence, k => k === 6 || rng.chance(0.08));
  fenceSide(s, low, S, Edge.Fence, k => k === 7 || rng.chance(0.08));

  const hut = sizeOf('shed', Side.E, rng);
  const shed = build(
    s,
    { style: 'shed', region, x: 84, y: 220 + rng.int(3), ...hut, front: Side.E, name: 'teaShed' },
    rng,
  );
  // The pickers' way to the shed, or the rows could close up around it.
  const step = shed.y + doorOn(s.w, shed, Side.E);
  for (let x = shed.x + shed.w + 2; x < shed.x + 24 && s.use[step * MAP + x] !== Use.Way; x++)
    claim(s, { x, y: step, w: 1, l: 1 }, Use.Way, Ground.Dirt);
  const home = sizeOf('timber', Side.E, rng);
  const lot: Rect = { x: 55, y: 216, w: 12, l: 11 };
  claim(s, { ...lot, y: 217 }, Use.Lot, Ground.Grass);
  build(s, { style: 'timber', region, x: 57, y: 218, ...home, front: Side.E, name: 'teaHouse' }, rng);
  put(s, 'serender', 70, 222.6, { rot: 0 });
  // The rows may not close up around the granary either.
  if (s.w.plan >= 2) claim(s, { x: 67, y: 220, w: 6, l: 5 }, Use.Way, Ground.Grass);
  putNear(s, 'tractor', shed.x + shed.w + 3.5, shed.y - 1.5, 6, { rot: rng.int(4) as SideId, variant: rng.int(2) });
  scatter(s, { ...lot, y: 217 }, ['fruitTree', 'bush', 'flowers', 'hazel', 'stump'], 0.09, rng);
  terraces(s, rng);
}

/**
 * Tea follows the slope: rows two bushes deep along lines of equal height, a path between them, and a
 * dry stone step below every third row. Pickers' paths cut through all rows every few steps.
 */
function terraces(s: Site, rng: Rng): void {
  const { w, use } = s;
  const hump = noiseMap(26, w.seed + 21);
  const cut = noiseMap(11, w.seed + 22);
  const height = new Float32Array(MAP * MAP);
  eachTile(SLOPE, (i, x, y) => {
    height[i] = y * 0.85 + Math.abs(x - 84) * 0.13 + (hump[i] - 0.5) * 21;
  });
  const band = new Int16Array(MAP * MAP).fill(-1);
  eachTile(SLOPE, (i, x, y) => {
    if (use[i] !== Use.Free) return;
    const inside = Math.min(x - SLOPE.x, SLOPE.x + SLOPE.w - x, SLOPE.y + SLOPE.l - y) + (cut[i] - 0.5) * 9;
    if (inside < 2 || !isClear(w, x, y)) return;
    use[i] = Use.Lot;
    w.ground[i] = Ground.Tea;
    const r = Math.floor(height[i] / 3);
    band[i] = r;
    // Rows shift against each other, so the cross paths climb the slope in zigzag.
    const across = (((x + r * 4) % 11) + 11) % 11;
    if (height[i] - r * 3 < 1 || across === 0) return;
    addProp(w, 'tea', (x + 0.5) * TILE, (y + 0.5) * TILE, rng.int(4) as SideId, rng.int(4));
  });
  eachTile(SLOPE, (i, x, y) => {
    if (band[i] < 0 || band[i] % 3 !== 0 || isClear(w, x, y)) return;
    // The wall stands between the path and the bushes above it.
    const wall = (j: number, list: Uint8Array, at: number): void => {
      if (band[j] !== band[i] || !isClear(w, j % MAP, (j / MAP) | 0) || height[j] > height[i]) return;
      if (list[at] === 0 && rng.chance(0.94)) list[at] = Edge.StoneWall;
    };
    wall(i - MAP, w.edgeN, i);
    wall(i + MAP, w.edgeN, i + MAP);
  });
}
