import type { SideId } from '../grid.ts';
import { extend, fill, floor, hang, litter, near, spread } from './arrange.ts';
import { calendar, tell, type Furnish, type Home } from './home.ts';
import { line, rows } from './shops.ts';
import type { Space } from './space.ts';

const any = (s: Space, n: number) => (): number => s.rng.int(n);

/** Somebody lived behind the boxes for a while: a mattress, tins, days counted on the wall. */
export function hideout(s: Space, h: Home): boolean {
  const { rng } = s;
  const at = litter(s, 'mattress', 1 + rng.int(3), 14);
  if (at < 0) return false;
  s.w.props[at].rot = s.room.w >= s.room.l ? 0 : 1;
  hang(s, 'tally', 41, 11, rng.int(2));
  const p = s.w.props[at];
  const close = (x: number, y: number): number => 60 - Math.abs(x - p.x) - Math.abs(y - p.y);
  litter(s, 'dishes', 3, 5, close);
  litter(s, 'candles', 2, 5, close);
  litter(s, 'books', 1, 4, close);
  if (h.scene === 'hideout') tell(h);
  return true;
}

const stock: Furnish = (s, h) => {
  const { rng } = s;
  line(s, 'rack', Math.max(1, Math.round(s.area / 9)), any(s, 4));
  s.wall('cartons', { variant: rng.int(3) });
  s.wall('crate', { variant: 0 });
  if (['grocery', 'greengrocer', 'restaurant', 'cafe', 'mill', 'house'].includes(h.b.kind)) {
    s.wall('sacks', { variant: rng.int(3) });
    s.wall('pantryShelf', { variant: rng.int(3) });
  }
  if (s.area > 16) line(s, 'cartons', 2, any(s, 3));
  if (h.scene === 'hideout') hideout(s, h);
  if (rng.chance(0.5)) litter(s, 'bucket', rng.int(3), 5);
  if (rng.chance(0.5)) litter(s, 'papers', rng.int(3), 7);
};

const pantry: Furnish = (s, h) => {
  const { rng } = s;
  line(s, 'pantryShelf', s.area > 8 ? 2 : 1, any(s, 3));
  s.wall('sacks', { variant: rng.int(3) });
  if (s.area > 6) s.wall('cartons', { variant: rng.int(3) });
  if (h.scene === 'hideout') hideout(s, h);
  hang(s, 'dryingLine', 28, 13, rng.int(3));
  litter(s, 'bucket', 0, 5);
};

const archive: Furnish = s => {
  const row: number[] = [];
  for (let k = 0; k < Math.min(5, Math.round(s.area / 5)); k++) extend(s, row, 'fileCabinet', s.rng.int(4));
  line(s, 'rack', Math.round(s.area / 12), any(s, 4));
  s.wall('bookshelf', { variant: 3 });
  s.wall('cartons', { variant: 1 });
  litter(s, 'papers', 2, 8);
  litter(s, 'papers', 1, 8);
};

const mail: Furnish = s => {
  line(s, 'mailbags', Math.max(2, Math.round(s.area / 8)), any(s, 4));
  line(s, 'pigeonHoles', s.area > 14 ? 2 : 1, any(s, 4));
  s.wall('rack', { variant: 0 });
  s.wall('cartons', { variant: s.rng.int(3) });
  litter(s, 'papers', 2, 8);
};

const cold: Furnish = s => {
  line(s, 'meatRail', s.area > 11 ? 2 : 1, any(s, 4));
  s.wall('fridge', { variant: 3 });
  s.wall('kitchenSink', { variant: 4 });
  if (s.area > 10) s.wall('doughTable', { variant: 1 });
  litter(s, 'bucket', 1, 5);
};

const flour: Furnish = s => {
  line(s, 'sacks', Math.max(2, Math.round(s.area / 4)), () => 0);
  s.wall('cartons', { variant: s.rng.int(3) });
  if (s.area > 10) s.wall('pantryShelf', { variant: 0 });
  if (s.area > 14) s.wall('rack', { variant: 0 });
  litter(s, 'bucket', 1, 5);
};

const medicine: Furnish = s => {
  line(s, 'medShelf', Math.max(1, Math.round(s.area / 8)), any(s, 4));
  s.wall('cartons', { variant: s.rng.int(3) });
  s.wall('hospitalCart', { variant: s.rng.int(2) });
  if (s.area > 12) s.wall('rack', { variant: 0 });
  litter(s, 'papers', 0, 7);
};

const armory: Furnish = (s, h) => {
  line(s, 'weaponRack', s.area > 11 ? 2 : 1, any(s, 4));
  s.wall('lockers', { variant: s.rng.int(4) + 4 });
  s.wall('crate');
  line(s, 'footlocker', 2, any(s, 2));
  s.wall('cartons', { variant: 0 });
  if (h.scene === 'hideout') hideout(s, h);
};

const linen: Furnish = s => {
  s.wall('washer', { variant: 0 });
  line(s, 'rack', 1, () => 0);
  line(s, 'laundry', 2, any(s, 3));
  s.wall('ironing', { variant: s.rng.int(2) });
  s.wall('wardrobe', { variant: 3 });
};

const tea: Furnish = s => {
  line(s, 'teaSacks', Math.max(2, Math.round(s.area / 6)), any(s, 4));
  rows(s, 'teaSacks', Math.floor(s.area / 18), s.room.w > s.room.l ? 0 : 1, any(s, 4));
  s.wall('cartons', { variant: 2 });
};

const samples: Furnish = s => {
  line(s, 'labCabinet', Math.max(2, Math.round(s.area / 7)), any(s, 4));
  line(s, 'labTank', s.area > 14 ? 3 : 1, any(s, 2));
  s.wall('labBench', { variant: 0 });
  litter(s, 'papers', 1, 7);
};

const spares: Furnish = s => {
  s.wall('rack', { variant: 2 });
  s.wall('toolChest', { variant: 2 });
  s.wall('gasBottles', { variant: s.rng.int(2) });
  if (s.area > 9) s.wall('fuelTank', { variant: s.rng.int(2) });
  s.wall('cartons', { variant: s.rng.int(3) });
  litter(s, 'hammer', 0, 7);
};

const sports: Furnish = s => {
  s.wall('rack', { variant: 0 });
  s.wall('lockers', { variant: s.rng.int(4) });
  s.wall('cartons', { variant: 1 });
  for (let k = 0; k < 3; k++) litter(s, 'ball', k & 1, 4);
  const at = litter(s, 'mattress', 1, 14);
  if (at >= 0) s.w.props[at].rot = s.room.w >= s.room.l ? 0 : 1;
};

const shed: Furnish = (s, h) => {
  const { rng } = s;
  s.wall(s.area > 11 ? 'toolBench' : 'toolChest', { variant: rng.int(3) });
  s.wall('firewood', { variant: rng.int(2) });
  s.wall('crate');
  s.wall('sacks', { variant: 1 });
  s.wall('barrel');
  if (s.area > 14) s.wall('rack', { variant: rng.int(4) });
  if (h.scene === 'hideout') hideout(s, h);
  litter(s, 'bucket', rng.int(3), 5);
  if (h.told !== 'hideout') litter(s, 'hammer', 0, 7);
};

/** Big hall of racks with crates between them. The bay behind the gates stays free by itself. */
const depot: Furnish = (s, h) => {
  const { rng } = s;
  line(s, 'rack', Math.round(s.area / 20), any(s, 4));
  const rot: SideId = s.room.w > s.room.l ? 1 : 0;
  rows(s, 'rack', Math.floor(s.area / 16), rot, any(s, 4), 40);
  line(s, 'crates', 2, () => 0);
  line(s, 'cartons', 3, any(s, 3));
  fill(
    s,
    [
      ['crates', 0],
      ['pallets', 0],
      ['cartons', 1],
      ['spool', 0],
    ],
    30,
    Math.floor(s.area / 26),
  );
  s.wall('crate');
  s.wall('toolChest', { variant: rng.int(4) });
  const t = s.wall('desk', { variant: 3 });
  if (t >= 0) floorChair(s, t);
  hang(s, 'noticeBoard', 26, 16, rng.int(4));
  hang(s, 'fireBox', 16, 17, 0);
  calendar(s, h);
  litter(s, 'papers', rng.int(3), 7);
};

/** Office chair in front of a desk, turned to it. */
export function floorChair(s: Space, table: number, variant = s.rng.int(3)): number {
  const q = s.w.props[table];
  const fx = [1, 0, -1, 0][q.rot] * 15;
  const fy = [0, 1, 0, -1][q.rot] * 15;
  return floor(s, 'officeChair', q.x + fx, q.y + fy, ((q.rot + 2) % 4) as SideId, variant, 4);
}

const cages: Furnish = s => {
  line(s, 'rack', Math.max(2, Math.round(s.area / 8)), any(s, 4));
  s.wall('crates');
  s.wall('cartons', { variant: 0 });
  s.wall('fuelTank', { variant: s.rng.int(2) });
};

/** Changing room: lockers, a rack for boots, a bench. */
const changing: Furnish = s => {
  line(s, 'lockers', Math.max(1, Math.round(s.area / 6)), any(s, 8));
  s.wall('coatRack', { variant: 1 });
  s.wall('shoeRack', { variant: 0 });
  if (s.area > 10) s.wall('bench');
  litter(s, 'shoes', 2, 6);
};

/** Wash room next to a dormitory. */
const lockers: Furnish = s => {
  line(s, 'lockers', s.area > 9 ? 2 : 1, any(s, 8));
  s.wall('washbasin', { variant: 0 });
  s.wall('toilet', { variant: 0 });
  if (s.area > 9) s.wall('washbasin', { variant: 1 });
  if (s.area > 11) s.wall('laundry', { variant: 1 });
  litter(s, 'bucket', 0, 5);
};

const bunks: Furnish = (s, h) => {
  const { rng } = s;
  const cover = rng.int(4);
  const beds: number[] = [];
  for (let k = 0; k < Math.max(2, Math.round(s.area / 9)); k++) {
    const b = s.wall('bunk', {
      variant: (cover & 1) + (rng.chance(0.3) ? 2 : 0),
      like: p =>
        beds.reduce((sum, i) => sum + (s.w.props[i].rot === p.rot && Math.abs(near(s, i, p) - 32) < 1 ? 4 : 0), 0),
    });
    if (b < 0) break;
    beds.push(b);
  }
  line(s, 'footlocker', Math.max(1, beds.length), any(s, 2));
  s.wall('lockers', { variant: rng.int(8) });
  if (s.area > 26) {
    const t = s.open('longTable', s.room.w > s.room.l ? 1 : 0, {
      variant: 1,
      like: p => -(Math.abs(p.x - s.cx) + Math.abs(p.y - s.cy)) / 10,
    });
    if (t >= 0) {
      const [hx, hy] = s.half('longTable', s.w.props[t].rot);
      const q = s.w.props[t];
      for (const d of [-8, 8])
        for (const e of [-1, 1])
          floor(s, 'stool', q.x + (hx > hy ? d : e * (hx + 4)), q.y + (hx > hy ? e * (hy + 4) : d), 0, 0, 3);
    }
  }
  s.wall('woodStove', { variant: 1 });
  hang(s, 'noticeBoard', 26, 16, 1);
  calendar(s, h);
  litter(s, 'shoes', 2, 6);
};

const dorm: Furnish = (s, h) => {
  const { rng } = s;
  const n = Math.max(1, Math.min(4, Math.round(s.area / 8)));
  for (let k = 0; k < n; k++)
    s.wall('bunk', { variant: k === 0 ? 2 : rng.int(4), like: p => Math.min(3, s.fromDoor(p.x, p.y) / 24) });
  s.wall('lockers', { variant: rng.int(4) });
  line(s, 'footlocker', 2, any(s, 2));
  if (s.area > 14) spread(s, 'runner', s.cx, s.cy, s.room.w >= s.room.l, h.rug);
  hang(s, 'clockWall', 11, 11, 2);
  hang(s, 'picture', 14, 12, 1);
  litter(s, 'shoes', 0, 6);
};

export const STORES: Record<string, Furnish> = {
  stock,
  pantry,
  archive,
  mail,
  cold,
  flour,
  medicine,
  armory,
  linen,
  teaStore: tea,
  samples,
  spares,
  sports,
  shed,
  depot,
  cages,
  changing,
  lockers,
  bunks,
  dorm,
};
