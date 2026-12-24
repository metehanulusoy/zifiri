import type { Rng } from '../../core/rng.ts';
import type { PropKind } from '../../data/props.ts';
import { Edge, Ground, Side, type SideId } from '../grid.ts';
import { scatter } from './garden.ts';
import { build, doorOn, sizeOf } from './shell.ts';
import { claim, fenceSide, On, put, regionId, Use, type Rect, type Site } from './site.ts';

const { N, E, S, W } = Side;

/** Small works, a filling station, a sawmill and a scrap yard on both sides of the works road. */
export function layIndustry(s: Site): void {
  const rng = s.rng('industry');
  const region = regionId('industry');
  repairYard(s, region, rng);
  depotYard(s, region, rng);
  sawmill(s, region, rng);
  filling(s, region, rng);
  scrapYard(s, region, rng);
}

/** Drops things from a list over a yard until each has found a place or given up. */
export function strew(s: Site, r: Rect, things: readonly PropKind[], rng: Rng, on: number = On.open): void {
  for (const kind of things)
    for (let k = 0; k < 6; k++) {
      const x = r.x + 0.6 + rng.float() * (r.w - 1.2);
      const y = r.y + 0.6 + rng.float() * (r.l - 1.2);
      // Whole half tiles look tidy next to walls and keep the way between things wide enough.
      if (
        put(s, kind, Math.round(x * 2) / 2, Math.round(y * 2) / 2, {
          rot: rng.int(4) as SideId,
          variant: rng.int(12),
          on,
        }) >= 0
      )
        break;
    }
}

function repairYard(s: Site, region: number, rng: Rng): void {
  const lot: Rect = { x: 204, y: 137, w: 16, l: 25 };
  claim(s, lot, Use.Lot, Ground.Gravel);
  claim(s, { x: 204, y: 137, w: 16, l: 3 }, Use.Lot, Ground.Yard);
  const size = sizeOf('repair', N, rng, 14);
  const b = build(s, { style: 'repair', region, x: 205, y: 140, ...size, front: N, name: 'repair' }, rng);
  const forge = sizeOf('smith', E, rng);
  build(
    s,
    { style: 'smith', region, x: 205, y: 152, ...forge, l: Math.min(forge.l, 9), front: E, name: 'smith' },
    rng,
  );
  fenceSide(s, lot, W, Edge.Chain, k => k === 13 || rng.chance(0.06));
  fenceSide(s, lot, S, Edge.Chain, k => k === 10 || k === 11 || rng.chance(0.06));
  strew(s, { x: 214, y: 152, w: 6, l: 9 }, ['scrap', 'tyreStack', 'barrel', 'pallets', 'car', 'barrel'], rng);
  put(s, 'tyreStack', b.x + b.w + 0.6, 141.5, { variant: rng.int(3) });
  put(s, 'car', b.x + 11, 138.4, { rot: rng.pick([0, 2] as const), variant: 7 + rng.int(7) });
  put(s, 'roofVent', b.x + 3, b.y + 4, { z: b.height + (b.roof === 'flat' ? 0 : 8), on: On.any, variant: 1 });
}

function depotYard(s: Site, region: number, rng: Rng): void {
  const lot: Rect = { x: 221, y: 137, w: 21, l: 27 };
  claim(s, lot, Use.Lot, Ground.Yard);
  const size = sizeOf('depot', N, rng);
  const b = build(
    s,
    { style: 'depot', region, x: 222 + rng.int(2), y: 140, ...size, front: N, name: 'depot' },
    rng,
  );
  fenceSide(s, lot, E, Edge.Chain, k => k === 15 || rng.chance(0.06));
  fenceSide(s, lot, S, Edge.Chain, k => k === 5 || k === 6 || rng.chance(0.06));
  put(s, 'container', 226, 161.4, { rot: 0, variant: rng.int(4) });
  put(s, 'container', 231.4, 161, { rot: 0, variant: rng.int(4) });
  put(s, 'container', 239, 157.4, { rot: 1, variant: rng.int(4) });
  put(s, 'forklift', b.x + b.w + 1.2, b.y - 1.6, { rot: 1, variant: rng.int(2) });
  strew(
    s,
    { x: 222, y: 154, w: 16, l: 5 },
    ['pallets', 'crates', 'pipes', 'spool', 'pallets', 'barrel', 'spool'],
    rng,
  );
  put(s, 'truckWreck', 230, 138.4, { rot: rng.pick([0, 2] as const), variant: rng.int(2) });
  for (let k = 0; k < 4; k++)
    put(s, 'roofVent', b.x + 3 + k * 4, b.y + 4 + (k % 2) * 3, {
      z: b.height + (b.roof === 'flat' ? 0 : 9),
      on: On.any,
      variant: k % 2,
    });
}

function sawmill(s: Site, region: number, rng: Rng): void {
  const lot: Rect = { x: 219, y: 103, w: 26, l: 28 };
  claim(s, lot, Use.Lot, Ground.Dirt);
  const size = sizeOf('sawmill', S, rng);
  build(
    s,
    { style: 'sawmill', region, x: 220 + rng.int(2), y: 129 - size.l, ...size, front: S, name: 'sawmill' },
    rng,
  );
  const freight = sizeOf('freight', S, rng, 15, 10);
  build(s, { style: 'freight', region, x: 220 + rng.int(2), y: 104, ...freight, front: S, name: 'freight' }, rng);
  claim(s, { x: 218, y: 114, w: 19, l: 2 }, Use.Way, Ground.Dirt);
  put(s, 'waterTower', 240.6, 126.5, { variant: rng.int(3) });
  put(s, 'transformer', 240.4, 106.4, { rot: 2, variant: rng.int(2) });
  strew(
    s,
    { x: 236, y: 109, w: 8, l: 14 },
    ['lumber', 'lumber', 'logs', 'lumber', 'logs', 'stump', 'pallets', 'logs'],
    rng,
  );
  strew(s, { x: 219, y: 116, w: 16, l: 2 }, ['lumber', 'logs', 'spool'], rng);
  fenceSide(s, lot, N, Edge.Chain, k => k % 9 === 4 || rng.chance(0.08));
  fenceSide(s, lot, E, Edge.Chain, k => k % 11 === 7 || rng.chance(0.08));
}

/** Two pumps under the open sky, the shop behind them. */
function filling(s: Site, region: number, rng: Rng): void {
  const lot: Rect = { x: 203, y: 117, w: 10, l: 14 };
  claim(s, lot, Use.Lot, Ground.Yard);
  const size = sizeOf('filling', S, rng);
  build(s, { style: 'filling', region, x: 203, y: 124 - size.l, ...size, front: S, name: 'filling' }, rng);
  const color = rng.int(3);
  put(s, 'gasPump', 206.5, 127.8, { rot: 1, variant: color });
  put(s, 'gasPump', 209.5, 127.8, { rot: 1, variant: color });
  put(s, 'priceBoard', 212.6, 129.6, { rot: 0, variant: color });
  put(s, 'car', 205.6, 129.9, { rot: 0, variant: rng.int(14) });
  put(s, 'barrel', 203.6, 126.4, { variant: 0 });
}

function scrapYard(s: Site, region: number, rng: Rng): void {
  const lot: Rect = { x: 201, y: 93, w: 12, l: 18 };
  claim(s, lot, Use.Lot, Ground.Mud);
  const size = sizeOf('shed', E, rng);
  const shed = build(s, { style: 'shed', region, x: 202, y: 105, ...size, front: E, name: 'scrapShed' }, rng);
  // A lane to the road, or the heaps could shut the door.
  const lane: Rect = { x: shed.x + shed.w, y: shed.y + doorOn(s.w, shed, E), w: 14 - shed.w, l: 1 };
  claim(s, lane, Use.Way, Ground.Mud);
  fenceSide(s, lot, W, Edge.Chain, k => k === 9 || rng.chance(0.05));
  fenceSide(s, lot, N, Edge.Chain, k => k === 4 || k === 5 || rng.chance(0.05));
  fenceSide(s, lot, S, Edge.Chain, k => k === 8 || rng.chance(0.05));
  strew(
    s,
    lot,
    [
      'scrap',
      'car',
      'scrap',
      'car',
      'tyreStack',
      'car',
      'scrap',
      'minibus',
      'car',
      'barrel',
      'tyreStack',
      'pipes',
      'barrel',
    ],
    rng,
  );
  scatter(s, { x: 203, y: 93, w: 40, l: 68 }, ['bush', 'fern', 'flowers', 'cone'], 0.025, rng);
}
