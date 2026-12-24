import { Edge, Ground, Side } from '../grid.ts';
import { enclose, scatter } from './garden.ts';
import { build, signOn, sizeOf } from './shell.ts';
import { claim, fenceSide, On, put, regionId, setExit, Use, type Rect, type Site } from './site.ts';

/** The district hospital above the town. In front of it stands what was left of the first days. */
export function layHospital(s: Site): void {
  const rng = s.rng('hospital');
  const region = regionId('hospital');
  const S = Side.S;
  const court: Rect = { x: 172, y: 57, w: 52, l: 6 };
  claim(s, { x: 168, y: 39, w: 56, l: 18 }, Use.Lot, Ground.Grass);
  claim(s, court, Use.Lot, Ground.Yard);

  const size = sizeOf('hospital', S, rng);
  const x = 180 + rng.int(2);
  const b = build(s, { style: 'hospital', region, x, y: 57 - size.l, ...size, front: S, name: 'hospital' }, rng);
  // Emergency entrance on the ambulance side with its own board.
  const at = size.l - 4;
  setExit(s, b, Side.E, at, Edge.DoorBroken);
  setExit(s, b, Side.E, at + 1, Edge.DoorBroken);
  b.signs.push(signOn(b, Side.E, 'ACİL', 'red', 'snow', at - 1, true));
  b.awnings.push({ side: S, from: (size.w >> 1) - 3, width: 6, color: 'signgreen' });
  claim(s, { x: b.x + (size.w >> 1) - 1, y: 57, w: 2, l: 7 }, Use.Way);
  claim(s, { x: b.x + size.w, y: 52, w: 4, l: 12 }, Use.Way, Ground.Yard);

  const bay = sizeOf('ambulance', S, rng);
  build(s, { style: 'ambulance', region, x: 216, y: 49, ...bay, front: S, name: 'ambulances' }, rng);
  claim(s, { x: 217, y: 57, w: 3, l: 7 }, Use.Way, Ground.Yard);
  put(s, 'ambulance', b.x + size.w + 5.6, 59.8, { rot: rng.pick([0, 2] as const), variant: 0 });
  put(s, 'ambulance', b.x + size.w - 6, 60.6, { rot: rng.pick([1, 3] as const), variant: 1 });
  put(s, 'aidTent', b.x + 5.6, 60.4, { rot: 0 });
  put(s, 'crates', b.x + 9.6, 59.4, { variant: rng.int(3) });
  put(s, 'bench', b.x + size.w / 2 - 3.4, 58, { rot: 1 });
  put(s, 'bench', b.x + size.w / 2 + 3.4, 58, { rot: 1 });
  put(s, 'planter', b.x + size.w / 2 - 6, 57.8, { rot: 1, variant: rng.int(4) });
  put(s, 'roadBlock', b.x + 13, 62.4, { rot: 1, variant: 0 });
  put(s, 'floodlight', b.x + 2, 62, { rot: 3 });

  // Landing ground on the flat meadow beside the house.
  claim(s, { x: 170, y: 46, w: 8, l: 8 }, Use.Lot, Ground.Grass);
  put(s, 'helipad', 174, 50, { on: On.open });
  for (const [px, py] of [
    [170.5, 46.5],
    [177.5, 46.5],
    [170.5, 53.5],
    [177.5, 53.5],
  ] as const)
    put(s, 'cone', px, py);
  fenceSide(s, { x: 168, y: 40, w: 56, l: 24 }, Side.N, Edge.Chain, k => k % 13 === 6 || rng.chance(0.1));
  fenceSide(s, { x: 168, y: 40, w: 56, l: 17 }, Side.W, Edge.Chain, k => k === 8 || rng.chance(0.1));

  // Roof: the machines of a big house.
  for (let k = 0; k < 5; k++)
    put(s, k % 2 ? 'roofVent' : 'acUnit', b.x + 3 + k * 5.6 + rng.float(), b.y + 3 + rng.int(7), {
      z: b.height,
      on: On.any,
      variant: rng.int(2),
    });

  park(s, rng);
  const home = sizeOf('house', Side.N, rng, 10, 8);
  build(s, { style: 'house', region, x: 199 + rng.int(3), y: 69, ...home, front: Side.N, name: 'nurses' }, rng);
  const lot: Rect = { x: 197, y: 69, w: 15, l: 13 };
  claim(s, lot, Use.Lot);
  enclose(s, lot, Edge.Hedge, rng, { [Side.N]: [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], [Side.S]: [6] }, 0.05);
  put(s, 'washLine', 204, 79.5, { rot: 1, variant: rng.int(6) });
  put(s, 'cafeTable', 200, 79.6, { variant: rng.int(12) });
}

/** Park across the road, with a path to the market. */
function park(s: Site, rng: ReturnType<Site['rng']>): void {
  const r: Rect = { x: 168, y: 69, w: 27, l: 15 };
  claim(s, r, Use.Lot, Ground.Grass);
  put(s, 'spring', 176.5, 76, { rot: 1 });
  for (const [x, y, rot] of [
    [180, 72, 1],
    [174, 72, 1],
    [181, 78, 0],
    [172, 78.5, 2],
  ] as const)
    put(s, 'bench', x, y, { rot });
  for (let k = 0; k < 9; k++)
    put(s, k % 3 ? 'tree' : 'fruitTree', r.x + 1 + rng.float() * 25, r.y + 1 + rng.float() * 13, {
      variant: rng.int(8),
    });
  scatter(s, r, ['flowers', 'bush', 'flowers', 'fern'], 0.07, rng);
}
