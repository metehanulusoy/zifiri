import type { SideId } from '../grid.ts';
import { ahead, fill, hang, litter, near, onTop, spread } from './arrange.ts';
import { calendar, type Furnish } from './home.ts';
import { line, rows, tables, till } from './shops.ts';
import type { Place, Space } from './space.ts';
import { floorChair } from './stores.ts';

/** Rooms of the trades that have a board of their own over the door. */

const any = (s: Space, n: number) => (): number => s.rng.int(n);
/** Far walls of the usual view, where the front of a piece is seen. */
const seen = (p: Place): number => (p.rot === 1 || p.rot === 2 ? 4 : 0);
const snap = (v: number): number => Math.round(v / 8) * 8;
const middle =
  (s: Space) =>
  (p: { x: number; y: number }): number =>
    -(Math.abs(p.x - s.cx) + Math.abs(p.y - s.cy)) / 12;

const smithy: Furnish = (s, h) => {
  const { rng, w } = s;
  const f = s.wall('forge', { variant: rng.int(2), like: p => seen(p) + Math.min(3, s.fromDoor(p.x, p.y) / 30) });
  if (f >= 0) {
    const q = w.props[f];
    for (const aside of [-6, 6, 14, -14]) {
      const p = ahead(q, 30, aside);
      if (s.tryAt('anvil', snap(p.x), snap(p.y), ((q.rot + 1) % 4) as SideId, rng.int(2)) >= 0) break;
    }
    // Quenching tub and coal within a step.
    s.wall('barrel', { variant: 0, like: p => -near(s, f, p) / 12 });
    s.wall('sacks', { variant: 1, like: p => -near(s, f, p) / 14 });
  }
  line(s, 'toolBench', s.area > 45 ? 2 : 1, any(s, 3), seen);
  s.wall('drill', { variant: rng.int(2) });
  s.wall('toolChest', { variant: rng.int(4) });
  if (s.area > 34) s.wall('rack', { variant: 2, like: seen });
  if (s.area > 40) s.wall('gasBottles', { variant: rng.int(2) });
  fill(
    s,
    [
      ['scrap', 0],
      ['pipes', 0],
      ['longTable', 3],
    ],
    27,
    2,
  );
  hang(s, 'keyBoard', 22, 14, 2);
  hang(s, 'clockWall', 11, 11, 2);
  calendar(s, h);
  litter(s, 'hammer', 0, 7);
  litter(s, 'bucket', 1, 5);
};

const sawmill: Furnish = (s, h) => {
  const { rng, room } = s;
  const alongX = room.w >= room.l;
  // Boards travel along the hall, so the saws stand across the short way.
  const saws = rows(s, 'sawBench', s.area > 70 ? 2 : 1, alongX ? 1 : 0, any(s, 2), 64, 56);
  line(s, 'toolBench', 1, any(s, 3), seen);
  s.wall('toolChest', { variant: rng.int(4) });
  s.wall('rack', { variant: rng.int(4), like: seen });
  line(s, 'firewood', 2, any(s, 2));
  s.wall('woodpile');
  fill(
    s,
    [
      ['lumber', 0],
      ['lumber', 1],
      ['logs', 0],
      ['pallets', 0],
    ],
    25,
    s.area > 80 ? 5 : 3,
  );
  s.wall('gasBottles', { variant: 0 });
  // Nobody has swept since the last board.
  for (const i of saws) {
    const q = s.w.props[i];
    for (let k = 0; k < 2; k++)
      litter(s, 'sawdust', k, 9, (x, y) => 90 - 2 * Math.abs(x - q.x) - 2 * Math.abs(y - q.y));
  }
  for (let k = 0; k < 3; k++) litter(s, 'planks', k, 10);
  hang(s, 'fireBox', 16, 17, 0);
  hang(s, 'clockWall', 11, 11, 2);
  calendar(s, h);
  litter(s, 'hammer', 0, 7);
  litter(s, 'papers', 0, 7);
};

/** The turbine hall of the small power station by the lake. */
const powerhouse: Furnish = (s, h) => {
  const { rng, room } = s;
  const rot: SideId = room.w >= room.l ? 1 : 0;
  const t = s.open('turbine', rot, { variant: rng.int(2), like: middle(s) });
  if (t < 0) s.wall('turbine', { variant: 0 });
  line(s, 'console', s.area > 34 ? 2 : 1, any(s, 2), seen);
  s.wall('transformer', { like: seen });
  s.wall('toolChest', { variant: 2 });
  s.wall('lockers', { variant: rng.int(8), like: seen });
  if (s.area > 40) s.wall('gasBottles', { variant: 1 });
  fill(
    s,
    [
      ['spool', 0],
      ['pipes', 0],
    ],
    30,
    2,
  );
  hang(s, 'fireBox', 16, 17, 0);
  hang(s, 'noticeBoard', 26, 16, 1);
  hang(s, 'clockWall', 11, 11, 2);
  calendar(s, h);
  litter(s, 'papers', 1, 7);
  litter(s, 'bucket', 1, 5);
};

/** Bay of the ambulance: the car is out, the stretcher stayed. */
const ambulance: Furnish = (s, h) => {
  const { rng } = s;
  s.open('wardBed', rng.chance(0.5) ? 0 : 1, { variant: 1, like: middle(s) });
  s.wall('medCabinet', { variant: 0, like: seen });
  s.wall('hospitalCart', { variant: 0 });
  s.wall('lockers', { variant: rng.int(4), like: seen });
  const t = s.wall('desk', { variant: 3, like: seen });
  if (t >= 0) {
    floorChair(s, t, 0);
    onTop(s, t, 'radioSet', 1);
  }
  s.wall('wheelchair', { variant: rng.int(3) });
  if (s.area > 30) s.wall('gasBottles', { variant: 1 });
  if (s.area > 34) s.wall('seats', { variant: 2 });
  hang(s, 'noticeBoard', 26, 16, 1);
  hang(s, 'keyBoard', 22, 14, 1);
  hang(s, 'clockWall', 11, 11, 2);
  calendar(s, h);
  litter(s, 'papers', 0, 7);
};

const cobbler: Furnish = (s, h) => {
  const { rng } = s;
  till(s, 2 * rng.int(3) + 1);
  line(s, 'shoeShelf', Math.max(2, Math.round(s.area / 11)), any(s, 4), seen);
  s.wall('toolBench', { variant: 2, like: seen });
  s.wall('sewing', { variant: rng.int(3) });
  s.wall('seats', { variant: 1 });
  if (s.area > 30) s.wall('goodsGondola', { variant: 2, gap: 2 });
  if (s.short > 3) spread(s, 'runner', s.cx, s.cy, s.room.w >= s.room.l, h.rug);
  hang(s, 'mirror', 10, 15, 0);
  hang(s, 'clockWall', 11, 11, 0);
  calendar(s, h);
  for (const k of [0, 3, 1]) litter(s, 'shoes', k, 6);
};

/** Cloth by the metre. */
const draper: Furnish = (s, h) => {
  const { rng } = s;
  till(s, 1 + 2 * rng.int(4));
  line(s, 'fabricShelf', Math.max(3, Math.round(s.area / 9)), any(s, 4), seen);
  rows(s, 'clothRail', Math.floor(s.area / 20), s.room.w > s.room.l ? 0 : 1, any(s, 3));
  s.wall('mannequin', { variant: 0, gap: s.short > 4 ? 1 : 0, like: seen });
  s.wall('mannequin', { variant: 1 });
  s.wall('doughTable', { variant: 2 });
  hang(s, 'mirror', 10, 15, 1);
  calendar(s, h);
  litter(s, 'papers', 0, 7);
};

const pastry: Furnish = (s, h) => {
  const { rng } = s;
  const c = till(s, 1 + 2 * rng.pick([3, 4]));
  if (c >= 0) onTop(s, c, 'cake', 0);
  line(s, 'breadShelf', Math.max(1, Math.round(s.area / 18)), any(s, 3), seen);
  s.wall('drinksFridge', { variant: rng.int(4), like: seen });
  s.wall('vitrine', { variant: 0, like: seen });
  const t = tables(s, h, s.area > 28 ? 3 : 2, 'chair', () => rng.pick([1, 4, 0]) + 8);
  // One of them had something to celebrate.
  if (t.length > 1) onTop(s, t[1], 'cake', 1);
  hang(s, 'clockWall', 11, 11, 0);
  hang(s, 'picture', 14, 12, 1);
  calendar(s, h);
  litter(s, 'plant', rng.int(3), 6);
};

/** Parcel hall: goods on pallets, the fork lift where the shift ended. */
const freight: Furnish = (s, h) => {
  const { rng } = s;
  line(s, 'rack', Math.max(2, Math.round(s.area / 24)), any(s, 4), seen);
  s.open('forklift', rng.int(4) as SideId, { variant: rng.int(2), like: middle(s) });
  fill(
    s,
    [
      ['crates', 0],
      ['pallets', 0],
      ['cartons', 0],
      ['crate', 0],
      ['cartons', 2],
      ['pallets', 1],
    ],
    30,
    Math.floor(s.area / 14),
  );
  const t = s.wall('desk', { variant: 3, like: seen });
  if (t >= 0) floorChair(s, t);
  s.wall('toolChest', { variant: rng.int(4) });
  hang(s, 'noticeBoard', 26, 16, rng.int(4));
  hang(s, 'fireBox', 16, 17, 0);
  hang(s, 'clockWall', 11, 11, 2);
  calendar(s, h);
  litter(s, 'papers', 1, 7);
};

/** Big repair shop: somebody's car is still waiting for its engine. */
export function carOnJacks(s: Space): void {
  const c = s.open('car', s.rng.int(4) as SideId, { variant: s.rng.int(7), like: middle(s) });
  if (c >= 0) {
    const p = ahead(s.w.props[c], 28, 6);
    s.tryAt('engine', snap(p.x), snap(p.y), s.w.props[c].rot, 1);
    litter(s, 'hammer', 0, 7, (x, y) => 60 - Math.abs(x - s.w.props[c].x) - Math.abs(y - s.w.props[c].y));
  }
}

export const TRADE_ROOMS: Record<string, Furnish> = {
  smithy,
  sawmill,
  powerhouse,
  ambulance,
  cobbler,
  draper,
  pastry,
  freight,
};
