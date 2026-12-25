import type { SideId } from '../grid.ts';
import { ahead, chairs, extend, fill, floor, hang, litter, near, onTop } from './arrange.ts';
import { calendar, longest, tell, type Furnish } from './home.ts';
import { line, rows } from './shops.ts';
import type { Place, Space } from './space.ts';
import { floorChair } from './stores.ts';
import { carOnJacks } from './trades.ts';

const any = (s: Space, n: number) => (): number => s.rng.int(n);
const byWall =
  (s: Space, pull = 0.6) =>
  (p: Place): number =>
    longest(s, p.side as SideId) * pull;

const repair: Furnish = (s, h) => {
  const { rng } = s;
  if (s.area > 60) carOnJacks(s);
  line(s, 'toolBench', Math.max(1, Math.min(3, Math.round(s.area / 30))), any(s, 3));
  s.wall('toolChest', { variant: rng.int(2) });
  if (s.area > 14) s.wall('lathe', { variant: rng.int(2) });
  if (s.area > 20) s.wall('drill', { variant: rng.int(2) });
  if (s.area > 24) line(s, 'tyres', 2, any(s, 3));
  if (s.area > 30) {
    rows(s, 'engine', 1, 0, any(s, 2));
    s.wall('rack', { variant: 2 });
    s.wall('gasBottles', { variant: rng.int(2) });
    s.wall('fuelTank', { variant: rng.int(2) });
    s.wall('crate');
  }
  if (s.area > 70) {
    s.wall('lathe', { variant: 1 });
    line(s, 'rack', 2, any(s, 4));
    fill(
      s,
      [
        ['tyreStack', 0],
        ['longTable', 3],
        ['spool', 0],
        ['cartons', 1],
      ],
      30,
      4,
    );
  }
  hang(s, 'fireBox', 16, 17, 1);
  hang(s, 'clockWall', 11, 11, 2);
  calendar(s, h);
  litter(s, 'hammer', 0, 7);
  litter(s, 'bucket', 1, 5);
};

/** Withering troughs, rollers, the belt and the dryer, in the order the leaf goes through them. */
const tea: Furnish = (s, h) => {
  const rot: SideId = s.room.w > s.room.l ? 1 : 0;
  s.wall('teaDryer', { variant: 0, like: p => (p.rot === 1 || p.rot === 2 ? 4 : 0) });
  if (s.area > 180) s.wall('teaDryer', { variant: 1, like: p => (p.rot === 1 || p.rot === 2 ? 4 : 0) });
  rows(s, 'teaTrough', Math.max(1, Math.floor(s.area / 60)), rot, any(s, 2), 40, 64);
  rows(s, 'teaRoller', Math.max(1, Math.floor(s.area / 55)), 0, any(s, 2), 56, 56);
  if (s.area > 60) rows(s, 'conveyor', Math.floor(s.area / 70), rot, any(s, 4), 40, 48);
  line(s, 'teaSacks', Math.max(1, Math.round(s.area / 40)), any(s, 4));
  s.wall('toolChest', { variant: 3 });
  s.wall('console', { variant: 0 });
  if (s.area < 40) s.wall('desk', { variant: 3 });
  fill(
    s,
    [
      ['pallets', 0],
      ['teaSacks', 1],
      ['teaSacks', 2],
      ['pallets', 1],
    ],
    30,
    Math.floor(s.area / 26),
  );
  // Baskets came in with the last leaf and were never emptied.
  for (let k = 0; k < Math.min(5, s.area / 40); k++)
    litter(s, 'teaBaskets', k, 9, (x, y) => Math.min(40, s.fromDoor(x, y)) / 4);
  hang(s, 'fireBox', 16, 17, 0);
  hang(s, 'clockWall', 11, 11, 2);
  calendar(s, h);
  litter(s, 'bucket', 1, 5);
};

/** Every batch was tasted and tested here: the benches, the cabinets of the chemist, cups on the table. */
const teaLab: Furnish = (s, h) => {
  const { rng } = s;
  line(s, 'labCabinet', Math.max(2, Math.round(s.area / 11)), any(s, 4));
  line(s, 'labBench', Math.max(1, Math.round(s.area / 16)), any(s, 3));
  s.wall('kitchenSink', { variant: 5 });
  if (s.area > 24) {
    const t = s.open('longTable', s.room.w > s.room.l ? 1 : 0, {
      variant: 1,
      like: p => -(Math.abs(p.x - s.cx) + Math.abs(p.y - s.cy)) / 12,
    });
    if (t >= 0) chairs(s, t, { kind: 'stool', n: 2 });
  }
  hang(s, 'clockWall', 11, 11, 2);
  calendar(s, h);
  litter(s, 'papers', 2, 8);
  litter(s, 'officeChair', rng.int(3), 6);
};

/** Racks of leaf that nobody turned any more, and the bag of somebody who went in without a light. */
const oxidation: Furnish = s => {
  s.wall('console', { variant: 1 });
  rows(s, 'teaRack', Math.max(1, Math.floor(s.area / 7)), s.room.w > s.room.l ? 1 : 0, () => 2);
  line(s, 'teaSacks', Math.max(1, Math.round(s.area / 20)), any(s, 4));
  s.wall('cartons', { variant: 2 });
  litter(s, 'satchel', 1, 4, (x, y) => Math.min(60, s.fromDoor(x, y)) / 2);
  litter(s, 'teaBaskets', 1, 9);
  litter(s, 'bucket', 1, 5);
};

const mill: Furnish = (s, h) => {
  const { rng } = s;
  if (
    s.open('millStones', 0, {
      variant: rng.int(2),
      like: p => -(Math.abs(p.x - s.cx) + Math.abs(p.y - s.cy)) / 14,
    }) < 0
  )
    s.wall('millStones', { variant: 0 });
  line(s, 'sacks', Math.max(2, Math.round(s.area / 11)), any(s, 3));
  s.wall('kitchenUnit', { variant: 0 });
  s.wall('woodStove', { variant: 1 });
  if (s.area > 24) s.wall('toolBench', { variant: 1 });
  if (s.area > 30) s.wall('teaSacks', { variant: 2 });
  hang(s, 'dryingLine', 28, 13, 0);
  calendar(s, h);
  litter(s, 'bucket', 2, 5);
};

const lab: Furnish = s => {
  const { rng } = s;
  line(s, 'labBench', Math.max(2, Math.round(s.area / 16)), any(s, 3));
  s.wall('labCabinet', { variant: rng.int(4) });
  s.wall('console', { variant: 0 });
  rows(s, 'labBench', Math.floor(s.area / 26), s.room.w > s.room.l ? 1 : 0, any(s, 3));
  if (s.area > 20) line(s, 'labTank', 2, any(s, 2));
  if (s.area > 18) s.wall('hospitalCart', { variant: 0 });
  litter(s, 'papers', 2, 8);
  litter(s, 'officeChair', 1, 6);
  hang(s, 'clockWall', 11, 11, 2);
};

const control: Furnish = s => {
  line(s, 'console', Math.max(1, Math.round(s.area / 12)), any(s, 2));
  s.wall('labTank', { variant: 0 });
  const t = s.wall('desk', { variant: 1 });
  if (t >= 0) floorChair(s, t);
  s.wall('labCabinet', { variant: 1 });
  litter(s, 'officeChair', 1, 6);
  litter(s, 'papers', 1, 7);
  hang(s, 'noticeBoard', 26, 16, 1);
};

/** Control room of a power station: gauges, the log, and somebody's coat still on its hook. */
const dispatch: Furnish = (s, h) => {
  const { rng } = s;
  const seen = (p: Place): number => (p.rot === 1 || p.rot === 2 ? 4 : 0);
  line(s, 'console', Math.max(1, Math.round(s.area / 9)), any(s, 2), seen);
  const t = s.wall('desk', { variant: 3 });
  if (t >= 0) {
    floorChair(s, t, 0);
    onTop(s, t, 'radioSet', 1);
  }
  s.wall('fileCabinet', { variant: 0 });
  s.wall('coatRack', { variant: rng.int(3) });
  if (s.area > 14) s.wall('armchair', { variant: h.cover });
  hang(s, 'keyBoard', 22, 14, 2);
  hang(s, 'clockWall', 11, 11, 1);
  calendar(s, h);
  litter(s, 'officeChair', 1, 6);
  litter(s, 'papers', 1, 7);
};

const sewing: Furnish = (s, h) => {
  const { rng } = s;
  for (let k = 0; k < Math.max(1, Math.min(4, Math.round(s.area / 7))); k++) {
    const m = s.wall('sewing', { variant: rng.int(3) });
    if (m < 0) break;
    const p = ahead(s.w.props[m], 12);
    floor(s, 'chair', p.x, p.y, ((s.w.props[m].rot + 2) % 4) as SideId, h.chair * 2 + 1, 4);
  }
  s.wall('fabricShelf', { variant: rng.int(4) });
  s.wall('ironing', { variant: rng.int(2) });
  s.wall('mannequin', { variant: 1 });
  if (s.area > 15) s.wall('clothRail', { variant: rng.int(3) });
  litter(s, 'papers', 0, 7);
};

const bakehouse: Furnish = s => {
  const { rng } = s;
  const o = s.wall('bakeryOven', { variant: rng.int(3), like: p => (p.rot === 1 || p.rot === 2 ? 6 : 0) });
  if (o < 0) s.wall('range', { variant: 0 });
  s.wall('doughTable', { variant: rng.int(3), gap: s.area > 16 ? 1 : 0 });
  s.wall('kitchenSink', { variant: 4 });
  s.wall('trayRack', { variant: 0 });
  if (s.area > 15) s.wall('doughTable', { variant: 1 });
  line(s, 'sacks', s.area > 14 ? 2 : 1, () => 0);
  if (s.area > 18) s.wall('trayRack', { variant: 2 });
  if (s.area > 18) s.wall('kitchenUnit', { variant: 5 });
  litter(s, 'bucket', 1, 5);
};

/** Kitchen that cooks for guests: steel tops, two cookers. */
const galley: Furnish = (s, h) => {
  const { rng } = s;
  const row: number[] = [];
  const f = s.wall('fridge', { variant: 3, like: byWall(s) });
  if (f >= 0) row.push(f);
  extend(s, row, 'kitchenSink', 4 + rng.int(2));
  extend(s, row, 'stove', rng.int(2));
  extend(s, row, 'kitchenUnit', 4 + rng.int(4));
  if (s.area > 9) extend(s, row, 'kitchenDrawers', 4 + rng.int(2));
  if (s.area > 13) extend(s, row, 'stove', 1);
  if (s.area > 15) s.open('doughTable', s.room.w > s.room.l ? 1 : 0, { variant: 2 });
  if (s.area > 11) s.wall('hutch', { variant: 3 });
  hang(s, 'wallShelf', 26, 10, 1);
  calendar(s, h);
  litter(s, 'dishes', 2, 5);
};

/** Kitchen of a crew: one long table, everybody's cup. */
const mess: Furnish = (s, h) => {
  const { rng } = s;
  const row: number[] = [];
  const f = s.wall('fridge', { variant: 0, like: byWall(s) });
  if (f >= 0) row.push(f);
  extend(s, row, 'kitchenSink', h.kitchen * 4 + 1);
  extend(s, row, 'stove', 0);
  extend(s, row, 'kitchenUnit', h.kitchen * 4);
  if (s.area > 14) extend(s, row, 'kitchenDrawers', h.kitchen * 4);
  if (s.area > 11) {
    const t = s.open('longTable', s.room.w > s.room.l ? 1 : 0, {
      variant: rng.pick([0, 1, 4]),
      like: p => -(Math.abs(p.x - s.cx) + Math.abs(p.y - s.cy)) / 12,
    });
    if (t >= 0) chairs(s, t, { n: 5, variant: h.chair * 2 });
  }
  if (s.area > 18) s.wall('television', { variant: 0 });
  hang(s, 'clockWall', 11, 11, 1);
  hang(s, 'noticeBoard', 26, 16, 0);
  calendar(s, h);
};

/** Fire station: the bay stays free, tools and coats along the walls, the axe behind its glass. */
const station: Furnish = (s, h) => {
  const { rng } = s;
  hang(s, 'fireBox', 16, 17, 0);
  const far = (p: Place): number => Math.min(4, s.fromDoor(p.x, p.y) / 30);
  s.wall('toolBench', { variant: 0, like: far });
  s.wall('lockers', { variant: 12 + rng.int(4), like: far });
  s.wall('toolChest', { variant: 0 });
  if (s.area > 24) s.wall('coatRack', { variant: 0 });
  if (s.area > 30) s.wall('tyres', { variant: 0 });
  if (s.area > 34) s.wall('gasBottles', { variant: 0 });
  s.wall('barrel');
  hang(s, 'clockWall', 11, 11, 2);
  hang(s, 'keyBoard', 22, 14, 1);
  calendar(s, h);
  litter(s, 'shoes', 2, 6);
  litter(s, 'bucket', 1, 5);
};

/** Filling station or a garage with a small shop in it. */
const garage: Furnish = (s, h) => {
  const { rng } = s;
  if (s.area > 15) till(s, 2 * rng.pick([1, 5]));
  s.wall('toolBench', { variant: rng.int(3) });
  s.wall('toolChest', { variant: rng.int(4) });
  if (s.area > 14) s.wall('tyres', { variant: rng.int(3) });
  if (s.area > 24) s.wall('fuelTank', { variant: 1 });
  if (s.area > 28) line(s, 'goodsShelf', 2, any(s, 4));
  if (s.area > 32) s.wall('drinksFridge', { variant: 1 });
  s.wall('barrel');
  if (s.area > 40) s.wall('engine', { variant: 0 });
  hang(s, 'clockWall', 11, 11, 2);
  calendar(s, h);
  litter(s, 'bucket', 1, 5);
};

function till(s: Space, variant: number): number {
  const at = s.wall('counter', { variant, gap: 1, like: p => (p.rot === 1 || p.rot === 2 ? 1 : 0) });
  return at < 0 ? s.wall('counter', { variant }) : at;
}

const radio: Furnish = (s, h) => {
  const { rng } = s;
  const r = s.wall('radioDesk', { variant: rng.int(2), like: p => (p.rot === 1 || p.rot === 2 ? 3 : 0) });
  if (r >= 0) floorChair(s, r, 0);
  s.wall('console', { variant: 1, like: p => (r < 0 ? 0 : -near(s, r, p) / 40) });
  const t = s.wall('desk', { variant: h.scene === 'letter' ? 4 : 3 });
  if (t >= 0) {
    floorChair(s, t, 0);
    if (h.scene === 'letter') tell(h);
  }
  s.wall('woodStove', { variant: 1 });
  if (s.area > 18) s.wall('bed', { variant: 3 });
  s.wall('toolChest', { variant: 2 });
  if (s.area > 22) s.wall('fileCabinet', { variant: 1 });
  hang(s, 'noticeBoard', 26, 16, 1);
  hang(s, 'tally', 31, 11, 0);
  calendar(s, h);
  litter(s, 'papers', 2, 8);
};

const guard: Furnish = (s, h) => {
  const { rng } = s;
  const t = s.wall('desk', { variant: 3 });
  if (t >= 0) {
    floorChair(s, t, 1);
    onTop(s, t, 'radioSet', 1, 0, 0);
  }
  s.wall('lockers', { variant: 4 + rng.int(4) });
  s.wall('woodStove', { variant: 1 });
  if (s.area > 13) s.wall('bed', { variant: 1 + rng.int(2) });
  hang(s, 'noticeBoard', 26, 16, rng.int(4));
  hang(s, 'keyBoard', 22, 14, 2);
  calendar(s, h);
  litter(s, 'papers', 0, 7);
};

const watch: Furnish = (s, h) => {
  const t = s.wall('desk', { variant: 0 });
  if (t >= 0) {
    floorChair(s, t, 0);
    onTop(s, t, 'radioSet', 2, 0, 0);
  }
  s.wall('fileCabinet', { variant: 0 });
  s.wall('armchair', { variant: h.cover });
  if (s.area > 12) s.wall('bookshelf', { variant: s.rng.int(3) });
  hang(s, 'noticeBoard', 26, 16, 1);
  hang(s, 'clockWall', 11, 11, 0);
  calendar(s, h);
  litter(s, 'plant', 0, 6);
};

export const WORKS: Record<string, Furnish> = {
  repair,
  tea,
  teaLab,
  oxidation,
  mill,
  lab,
  control,
  dispatch,
  sewing,
  bakehouse,
  galley,
  mess,
  station,
  garage,
  radio,
  guard,
  watch,
};
