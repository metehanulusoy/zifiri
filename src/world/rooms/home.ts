import type { Rng } from '../../core/rng.ts';
import type { Building, SideId } from '../grid.ts';
import { ahead, chairs, doorway, extend, faces, floor, hang, litter, near, onTop, spread } from './arrange.ts';
import type { Place, Space } from './space.ts';

/** The household: what it likes and what happened to it. One number per matter keeps the rooms alike. */
export interface Home {
  b: Building;
  rng: Rng;
  /** Colour of the kitchen fronts, the wood, the covers, the quilts and the rugs. */
  kitchen: number;
  wood: number;
  cover: number;
  quilt: number;
  rug: number;
  chair: number;
  /** Mountain household: range, firewood, drying herbs. */
  rustic: boolean;
  /** Story scene this building should tell, or an empty string, and the one it has told. */
  scene: string;
  told: string;
  /** Has a table to eat at, a calendar. */
  table: boolean;
  calendar: boolean;
}

export type Furnish = (s: Space, h: Home) => void;

export function household(b: Building, rng: Rng): Home {
  return {
    b,
    rng,
    kitchen: rng.int(4),
    wood: rng.int(3),
    cover: rng.int(4),
    quilt: rng.int(4),
    rug: rng.int(4),
    chair: rng.int(4),
    rustic: b.kind === 'cabin' || (b.kind === 'house' && (b.pattern === 'plank' || rng.chance(0.25))),
    scene: '',
    told: '',
    table: false,
    calendar: false,
  };
}

/** The scene stands; nobody else in the house has to tell it again. */
export function tell(h: Home): void {
  h.told = h.scene;
  h.scene = '';
}

/** Every calendar in the valley shows the same leaf. */
export function calendar(s: Space, h: Home): void {
  if (h.calendar) return;
  h.calendar = hang(s, 'calendar', 11, 14, s.rng.int(3)) >= 0;
}

const toMiddle =
  (s: Space, pull = 10) =>
  (p: Place): number =>
    -(Math.abs(p.x - s.cx) + Math.abs(p.y - s.cy)) / pull;

/** Table with chairs in the middle of a room. The story scenes about a shared meal happen here. */
export function dining(s: Space, h: Home, size: 'diningTable' | 'smallTable' = 'diningTable'): number {
  const { rng } = s;
  const plain = size === 'diningTable' ? [0, 2, 3, 0, 2] : [0, 1, 2, 4];
  let look = rng.pick(plain);
  let n = size === 'diningTable' ? 4 : rng.between(2, 3);
  let fallen = false;
  if (size === 'diningTable') {
    if (h.scene === 'laidTable') {
      look = 1;
      fallen = true;
    } else if (h.scene === 'birthday') look = 4;
    else if (h.scene === 'radioNight') {
      look = 5;
      n = 3;
    }
  }
  const wood = h.wood << 3;
  const t = s.open(size, rng.chance(0.5) ? 0 : 1, { variant: look + wood, like: toMiddle(s) });
  if (t < 0) return -1;
  h.table = true;
  chairs(s, t, { n, variant: h.chair * 2 + (rng.chance(0.5) ? 1 : 0), fallen });
  if (size === 'smallTable') return t;
  if (look === 4) {
    litter(s, 'ball', 0, 4);
    hang(s, 'kidsArt', 28, 11, 1);
  }
  if (look === 1 || look === 4 || look === 5) tell(h);
  return t;
}

/** One wall of cupboards with stove, sink and fridge, then a table if there is room for one. */
export function kitchen(s: Space, h: Home): void {
  const { rng } = s;
  const c = h.kitchen << 2;
  const stretch = (p: Place): number => longest(s, p.side as SideId) * 0.7;
  const row: number[] = [];
  const cold = s.wall('fridge', { variant: h.kitchen + (rng.chance(0.25) ? 4 : 0), like: stretch });
  if (cold >= 0) row.push(cold);
  extend(s, row, 'kitchenUnit', c + rng.int(3));
  extend(s, row, 'kitchenSink', c + rng.int(2));
  if (h.rustic) extend(s, row, 'range', rng.int(2));
  else extend(s, row, 'stove', rng.int(3));
  extend(s, row, 'kitchenDrawers', c + rng.int(2));
  if (s.area > 13) extend(s, row, 'kitchenUnit', c + rng.int(4));
  if (s.area > 15 && !h.table) dining(s, h, s.area > 19 && s.short > 3 ? 'diningTable' : 'smallTable');
  if (s.area > 17) s.wall(h.rustic ? 'pantryShelf' : 'hutch', { variant: h.wood });
  if (h.rustic) {
    hang(s, 'dryingLine', 28, 13, rng.int(3));
    if (s.area > 11)
      s.wall('firewood', { variant: rng.int(2), like: p => (row.length ? -near(s, row[0], p) / 30 : 0) });
  } else hang(s, 'wallShelf', 26, 10, rng.int(3));
  calendar(s, h);
  if (rng.chance(0.4)) litter(s, 'bucket', rng.int(4), 5);
  if (rng.chance(0.4)) litter(s, 'plant', rng.int(3), 6);
}

/** Longest piece of wall without openings, in tiles. */
export function longest(s: Space, side: SideId): number {
  let best = 0;
  let run = 0;
  for (let i = 0; i < s.lengthOf(side); i++) {
    const e = s.edge(side, i);
    run = e === 1 || e === 19 ? run + 1 : 0;
    best = Math.max(best, run);
  }
  return best;
}

export function living(s: Space, h: Home): void {
  const { rng } = s;
  doorway(s, rng.int(4));
  if (h.scene === 'together' && s.area > 13) together(s, h);
  else sitting(s, h);
  if (!h.table && s.area > 22 && s.short > 3) dining(s, h);
  if (rng.chance(h.rustic ? 0.9 : 0.55)) {
    const fire = s.wall('woodStove', { variant: rng.int(3), like: p => Math.min(4, s.fromDoor(p.x, p.y) / 24) });
    if (fire >= 0 && s.area > 16) s.wall('firewood', { variant: rng.int(2), like: p => -near(s, fire, p) / 16 });
  }
  if (rng.chance(0.75)) s.wall(rng.chance(0.5) ? 'vitrine' : 'bookshelf', { variant: rng.int(3) });
  if (s.area > 24) s.wall(rng.chance(0.5) ? 'bookshelf' : 'chestDrawers', { variant: rng.int(3) });
  hang(s, 'clockWall', 11, 11, rng.int(3));
  hang(s, 'picture', 14, 12, rng.int(4));
  if (s.area > 18) hang(s, 'picture', 14, 12, rng.int(4));
  calendar(s, h);
  litter(s, 'plant', rng.int(3), 6);
  if (rng.chance(0.6)) litter(s, 'floorLamp', rng.int(3), 6);
}

/** Sofa, low table and television; the sofa looks at the screen. */
function sitting(s: Space, h: Home): void {
  const { rng, w } = s;
  const tv = s.wall('television', { variant: rng.int(3) + (h.wood & 1) * 4 });
  const seat = s.wall('sofa', {
    variant: h.cover + (rng.chance(0.15) ? 4 : 0),
    like: p => {
      if (tv < 0) return 0;
      const q = w.props[tv];
      const mine = { ...q, x: p.x, y: p.y, rot: p.rot };
      return faces(mine, q) ? 6 : p.rot !== q.rot ? 1 : -3;
    },
  });
  if (seat < 0) {
    s.wall('armchair', { variant: h.cover });
    return;
  }
  const q = w.props[seat];
  const at = ahead(q, 28);
  spread(s, 'rug', at.x, at.y, (q.rot & 1) === 1, h.rug);
  const low = s.tryAt(
    'coffeeTable',
    q.x + (at.x - q.x) * (24 / 28),
    q.y + (at.y - q.y) * (24 / 28),
    q.rot,
    rng.int(3) + h.wood * 4,
  );
  if (s.area > 13) s.wall('armchair', { variant: h.cover, like: p => -near(s, low < 0 ? seat : low, p) / 14 });
  if (h.scene === 'drawing' && child(s, at.x, at.y)) tell(h);
}

/** A family that did not want to sleep in different rooms any more. */
function together(s: Space, h: Home): void {
  const { rng, room } = s;
  const along = room.w >= room.l;
  const rot: SideId = along ? 1 : 0;
  let laid = 0;
  for (let k = 0; k < 5 && laid < 4; k++) {
    const d = (k - 1.5) * 16;
    const x = Math.round((along ? s.cx + d : s.cx) / 8) * 8;
    const y = Math.round((along ? s.cy : s.cy + d) / 8) * 8;
    const [hx, hy] = along ? [8, 16] : [16, 8];
    if (!s.clear(x - hx, y - hy, x + hx, y + hy, false)) continue;
    s.occupy(x - hx, y - hy, x + hx, y + hy);
    s.drop('mattress', x, y, rot, rng.int(4));
    laid++;
  }
  if (laid > 1) tell(h);
  s.wall('sofa', { variant: 4 });
  s.wall('television', { variant: 0 });
  litter(s, 'candles', 1, 5);
  litter(s, 'dishes', 3, 5);
  litter(s, 'teddy', 0, 4, (x, y) => 30 - (Math.abs(x - s.cx) + Math.abs(y - s.cy)) / 3);
}

/** Drawing on the floor, crayons around it, a bear that watches. */
export function child(s: Space, x: number, y: number): boolean {
  const k = s.rng.int(2);
  const at = floor(s, 'drawing', x, y, s.rng.int(4) as SideId, k, 6);
  const placed =
    at >= 0 ? at : litter(s, 'drawing', k, 7, (a, b) => 20 - (Math.abs(a - s.cx) + Math.abs(b - s.cy)) / 6);
  if (placed < 0) return false;
  const p = s.w.props[placed];
  litter(s, 'teddy', s.rng.int(2), 4, (a, b) => 60 - Math.abs(a - p.x) - Math.abs(b - p.y));
  return true;
}

/** Bed with its head at the wall, a small table on one or both sides. */
export function sleep(s: Space, h: Home, kind: 'bed' | 'doubleBed', state: number): number {
  const at = s.wall(kind, {
    variant: state + h.quilt * 4,
    like: p => Math.min(4, s.fromDoor(p.x, p.y) / 20) + (p.rot === 1 || p.rot === 2 ? 1.5 : 0),
  });
  if (at < 0) return -1;
  const both = kind === 'doubleBed' ? 2 : 1;
  const row = [at];
  for (let k = 0; k < both; k++) extend(s, row, 'nightstand', s.rng.int(4) + h.wood * 4, false);
  return at;
}

export function bedroom(s: Space, h: Home): void {
  const { rng, w } = s;
  const big = s.area > 11 && s.short > 2 && rng.chance(0.7);
  let at = sleep(s, h, big ? 'doubleBed' : 'bed', rng.pick([0, 1, 1, 3]));
  if (at < 0) at = sleep(s, h, 'bed', 1);
  s.wall('wardrobe', { variant: h.wood + (rng.chance(0.4) ? 4 : 0) });
  if (s.area > 10) s.wall('chestDrawers', { variant: rng.int(2) + h.wood * 2 });
  if (h.scene === 'crib') {
    const c = s.wall('crib', { variant: rng.int(2), like: p => (at < 0 ? 0 : -near(s, at, p) / 14) });
    if (c >= 0) {
      const p = ahead(w.props[c], 16);
      floor(s, 'chair', p.x, p.y, ((w.props[c].rot + 2) % 4) as SideId, 1, 4);
      tell(h);
    }
  }
  if (h.scene === 'letter') desk(s, h);
  if (at >= 0) {
    const q = w.props[at];
    const p = ahead(q, 4, big ? 26 : 18);
    if (s.area > 11) spread(s, 'runner', p.x, p.y, (q.rot & 1) === 0, h.rug);
    const f = ahead(q, 10, big ? 21 : 13);
    floor(s, 'shoes', f.x, f.y, q.rot, 1, 4);
  }
  hang(s, 'picture', 10, 12, rng.pick([0, 3]));
  if (rng.chance(0.5)) hang(s, 'mirror', 10, 15, rng.int(2));
}

/** Small table with a letter that ends in the middle of a line. */
export function desk(s: Space, h: Home): void {
  const t = s.wall('smallTable', { variant: 3 + h.wood * 8 });
  if (t < 0) return;
  onTop(s, t, 'letter', s.rng.int(2), 0, 1);
  onTop(s, t, 'candles', 0, s.w.props[t].rot & 1 ? 4 : -2, s.w.props[t].rot & 1 ? -2 : 5);
  chairs(s, t, { n: 1, variant: h.chair * 2 });
  tell(h);
}

export function kids(s: Space, h: Home): void {
  const { rng } = s;
  sleep(s, h, 'bed', 1);
  if (s.area > 11) sleep(s, h, 'bed', rng.pick([0, 1]));
  s.wall('wardrobe', { variant: 3 });
  if (s.area > 10) {
    const t = s.wall('smallTable', { variant: 2 + 8 });
    if (t >= 0) chairs(s, t, { n: 1, variant: 6 });
  }
  if (s.area > 13) s.wall('bookshelf', { variant: 1 });
  if (s.short > 2) spread(s, 'rug', s.cx, s.cy, s.room.w >= s.room.l, rng.int(4));
  hang(s, 'kidsArt', 28, 11, rng.int(4));
  litter(s, 'ball', rng.int(2), 4);
  litter(s, 'teddy', rng.int(2), 4);
  if (h.scene === 'drawing') {
    if (child(s, s.cx, s.cy)) tell(h);
  } else if (rng.chance(0.3)) child(s, s.cx, s.cy);
}

/** Room in the hotel: two are made up, one guest left without the suitcase. */
export function guest(s: Space, h: Home): void {
  const { rng } = s;
  h.quilt = 1;
  sleep(s, h, 'bed', rng.pick([0, 0, 1, 3]));
  if (s.area > 11) sleep(s, h, 'bed', rng.pick([0, 0, 1]));
  s.wall('wardrobe', { variant: h.wood });
  if (s.area > 9) s.wall('washbasin', { variant: rng.int(2) });
  if (s.area > 12) {
    const t = s.wall('smallTable', { variant: 4 + h.wood * 8 });
    if (t >= 0) chairs(s, t, { n: 1, variant: 5 });
  }
  hang(s, 'picture', 14, 12, rng.pick([1, 2]));
  if (rng.chance(0.4)) litter(s, 'suitcase', rng.int(4), 7);
}

/** Sleeping corner of a mountain hut. */
export function loft(s: Space, h: Home): void {
  const { rng } = s;
  sleep(s, h, 'bed', rng.pick([1, 3]));
  if (s.area > 13) sleep(s, h, 'bed', 3);
  s.wall(rng.chance(0.5) ? 'wardrobe' : 'chestDrawers', { variant: h.wood * 2 });
  spread(s, 'runner', s.cx, s.cy, s.room.w >= s.room.l, h.rug);
  hang(s, 'antlers', 18, 14, rng.int(2));
  litter(s, 'shoes', 2, 6);
}

/** The whole house in one room: stove, table, a bench to sleep on. */
export function cabin(s: Space, h: Home): void {
  const { rng } = s;
  doorway(s, 2);
  const row: number[] = [];
  const cook = s.wall('range', { variant: rng.int(2), like: p => longest(s, p.side as SideId) * 0.6 });
  if (cook >= 0) row.push(cook);
  extend(s, row, 'kitchenSink', rng.int(2));
  extend(s, row, 'kitchenUnit', rng.int(3));
  s.wall('firewood', { variant: rng.int(2), like: p => (cook < 0 ? 0 : -near(s, cook, p) / 20) });
  if (s.area > 12) {
    const t =
      h.scene === 'radioNight' && s.short > 3
        ? dining(s, h)
        : s.open('smallTable', 0, { variant: rng.pick([0, 1, 4]) + 16, like: toMiddle(s) });
    if (t >= 0 && !h.table) chairs(s, t, { kind: 'stool', n: 3, variant: rng.int(4) });
    h.table = true;
  }
  if (s.area > 18) s.wall('sofa', { variant: h.cover + 4 });
  if (s.area > 15) s.wall('pantryShelf', { variant: rng.int(2) });
  hang(s, 'dryingLine', 28, 13, rng.int(3));
  hang(s, 'antlers', 18, 14, rng.int(2));
  calendar(s, h);
  if (s.short > 3) spread(s, 'runner', s.cx, s.cy, s.room.w >= s.room.l, h.rug);
}

/** Wash room of a building where nobody lives: booths and basins. */
function washroom(s: Space): void {
  const { rng } = s;
  const n = Math.max(1, Math.min(4, Math.floor(s.area / 5)));
  const row: number[] = [];
  for (let k = 0; k < n; k++) extend(s, row, 'toilet', 2 + rng.int(2), k === 0);
  const sinks: number[] = [];
  for (let k = 0; k < Math.max(1, n - 1); k++) extend(s, sinks, 'washbasin', rng.int(2), k === 0);
  if (s.area > 9) s.wall('laundry', { variant: 1 });
  litter(s, 'bucket', rng.int(2), 5);
}

export function bath(s: Space, h: Home): void {
  if (!['house', 'hotel', 'cabin'].includes(h.b.kind)) return washroom(s);
  const { rng } = s;
  const wet = h.scene === 'waterTub';
  s.wall('toilet', { variant: rng.int(2) });
  s.wall('washbasin', { variant: rng.int(2) });
  s.wall('bathtub', { variant: wet ? 1 : rng.int(3) });
  if (s.area > 6 && h.b.kind === 'house') s.wall('washer', { variant: rng.int(2) });
  if (s.area > 6) s.wall('laundry', { variant: rng.int(3) });
  if (wet) {
    for (let k = 0; k < 3; k++) litter(s, 'bucket', 1 + (k & 1), 5);
    if (s.placed.some(i => s.w.props[i].kind === 'bathtub')) tell(h);
  } else if (rng.chance(0.5)) litter(s, 'bucket', 0, 5);
}
