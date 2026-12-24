import type { SideId } from '../grid.ts';
import { ahead, chairs, doorway, extend, floor, hang, litter, near, onTop, spread } from './arrange.ts';
import { calendar, tell, type Furnish, type Home } from './home.ts';
import type { Place, Space } from './space.ts';

/** Counter with room behind it for whoever served there. */
export function till(s: Space, variant: number, kind = 'counter'): number {
  const inner = s.doors.find(d => !s.outer(d.side));
  const like = (p: Place): number =>
    -Math.abs(s.fromDoor(p.x, p.y) - 60) / 14 +
    (inner?.side === p.side ? 3 : 0) +
    (p.rot === 1 || p.rot === 2 ? 1.5 : 0);
  const at = s.wall(kind, { variant, gap: 1, like });
  if (at < 0) return s.wall(kind, { variant, like });
  const back = ahead(s.w.props[at], -15, 4);
  if (s.rng.chance(0.7)) floor(s, 'stool', back.x, back.y, s.w.props[at].rot, 0, 4);
  return at;
}

/** Puts up to `n` pieces of a kind along the walls. Returns how many found a place. */
export function line(s: Space, kind: string, n: number, look: () => number, like?: (p: Place) => number): number {
  let done = 0;
  for (let k = 0; k < n; k++) if (s.wall(kind, { variant: look(), like }) >= 0) done++;
  return done;
}

/** Free-standing pieces in rows with an aisle between them. */
export function rows(
  s: Space,
  kind: string,
  n: number,
  rot: SideId,
  look: () => number,
  step = 32,
  long = 32,
): number[] {
  const out: number[] = [];
  const like = (p: Place): number => {
    let score = -(Math.abs(p.x - s.cx) + Math.abs(p.y - s.cy)) / 40;
    for (const i of out) {
      const q = s.w.props[i];
      const [dx, dy] = [Math.abs(p.x - q.x), Math.abs(p.y - q.y)];
      const [away, along] = rot & 1 ? [dy, dx] : [dx, dy];
      if (along < 1 && Math.abs(away - step) < 1) score += 9;
      else if (away < 1 && Math.abs(along - long) < 1) score += 6;
      else if (away < step && along < long) score -= 8;
    }
    return score;
  };
  for (let k = 0; k < n; k++) {
    const at = s.open(kind, rot, { variant: look(), like });
    if (at < 0) break;
    out.push(at);
  }
  return out;
}

/** Small tables with stools or chairs, as many as fit. */
export function tables(
  s: Space,
  h: Home,
  n: number,
  seat: 'stool' | 'chair',
  look: () => number,
  kind = 'smallTable',
): number[] {
  const out: number[] = [];
  for (let k = 0; k < n; k++) {
    const at = s.open(kind, s.rng.chance(0.5) ? 0 : 1, {
      variant: look(),
      like: p => {
        let score = Math.min(3, s.fromDoor(p.x, p.y) / 20);
        for (const i of out) score -= Math.max(0, 56 - near(s, i, p)) / 6;
        return score;
      },
    });
    if (at < 0) break;
    out.push(at);
    chairs(s, at, { kind: seat, n: s.rng.between(2, 4), variant: seat === 'stool' ? s.rng.int(4) : h.chair * 2 });
  }
  return out;
}

const stockState = (s: Space) => (): number => s.rng.pick([0, 1, 1, 2, 2, 3]);

const grocery: Furnish = (s, h) => {
  const { rng } = s;
  const look = stockState(s);
  till(s, rng.int(2) + h.wood * 2);
  s.wall('drinksFridge', { variant: rng.int(4) });
  line(s, 'foodShelf', Math.round(s.area / 11), look);
  rows(s, 'foodGondola', Math.floor(s.area / 14), s.room.w > s.room.l ? 0 : 1, look);
  if (rng.chance(0.7)) s.wall('fruitStand', { variant: rng.int(3), like: p => -s.fromDoor(p.x, p.y) / 20 });
  if (s.area > 40) s.wall('drinksFridge', { variant: rng.int(4) });
  s.wall('goodsShelf', { variant: look() });
  if (rng.chance(0.6)) s.wall('cartons', { variant: rng.int(3) });
  hang(s, 'noticeBoard', 26, 16, rng.int(4));
  calendar(s, h);
  litter(s, 'papers', rng.int(3), 7);
};

const hardware: Furnish = (s, h) => {
  const { rng } = s;
  const look = stockState(s);
  till(s, rng.int(2) + 2 * rng.pick([0, 3, 5]));
  line(s, 'goodsShelf', Math.round(s.area / 12), look);
  s.wall('toolChest', { variant: rng.int(4) });
  rows(s, 'goodsGondola', Math.floor(s.area / 20), s.room.w > s.room.l ? 0 : 1, look);
  s.wall('toolBench', { variant: rng.int(3) });
  if (rng.chance(0.6)) s.wall('gasBottles', { variant: rng.int(2) });
  s.wall('barrel', { variant: 0 });
  if (rng.chance(0.5)) s.wall('tyres', { variant: rng.int(3) });
  hang(s, 'clockWall', 11, 11, 2);
  calendar(s, h);
  litter(s, 'hammer', 0, 7);
  litter(s, 'bucket', 2, 5);
};

const bakery: Furnish = (s, h) => {
  const { rng } = s;
  const c = till(s, 1 + 2 * rng.pick([3, 4]));
  const behind = c < 0 ? 1 : s.w.props[c].rot;
  line(
    s,
    'breadShelf',
    Math.max(2, Math.round(s.area / 14)),
    () => rng.int(3),
    p => (p.rot === behind ? 3 : 0),
  );
  s.wall('drinksFridge', { variant: rng.int(4) });
  tables(s, h, s.area > 24 ? 2 : 1, 'chair', () => rng.pick([1, 4]) + 8);
  if (rng.chance(0.6)) s.wall('trayRack', { variant: rng.int(3) });
  if (rng.chance(0.5)) s.wall('sacks', { variant: 0 });
  hang(s, 'clockWall', 11, 11, 0);
  hang(s, 'picture', 14, 12, 1);
  calendar(s, h);
  litter(s, 'plant', rng.int(3), 6);
};

const cafe: Furnish = (s, h) => {
  const { rng } = s;
  till(s, rng.int(3), 'teaBar');
  if (s.area > 30) s.wall('television', { variant: 0 });
  s.wall('woodStove', { variant: rng.int(3) });
  let game = h.scene === 'lastGame';
  const t = tables(s, h, Math.floor(s.area / 7), rng.chance(0.6) ? 'stool' : 'chair', () => {
    // The last game: both glasses full, nobody's turn any more.
    const v = game ? 5 : rng.pick([0, 4, 4, 0, 3]);
    game = false;
    return v + h.wood * 8;
  });
  if (h.scene === 'lastGame' && t.length > 0) tell(h);
  s.wall('vitrine', { variant: rng.int(3) });
  hang(s, 'clockWall', 11, 11, rng.int(3));
  hang(s, 'picture', 14, 12, rng.pick([1, 2]));
  hang(s, 'noticeBoard', 26, 16, rng.int(4));
  calendar(s, h);
  litter(s, 'chairFallen', h.chair * 2, 7);
};

const restaurant: Furnish = (s, h) => {
  const { rng } = s;
  till(s, 1 + 2 * rng.int(3));
  s.wall('drinksFridge', { variant: rng.int(4) });
  const cloth = rng.pick([0, 4]);
  tables(s, h, Math.floor(s.area / 12), 'chair', () => cloth + (rng.chance(0.2) ? 3 - cloth : 0), 'longTable');
  tables(s, h, Math.floor(s.area / 16), 'chair', () => rng.pick([1, 0]));
  s.wall('hutch', { variant: h.wood });
  hang(s, 'picture', 14, 12, rng.pick([1, 2]));
  hang(s, 'clockWall', 11, 11, rng.int(3));
  calendar(s, h);
  litter(s, 'plant', rng.int(3), 6);
  litter(s, 'dishes', 1, 6);
};

const greengrocer: Furnish = (s, h) => {
  const { rng } = s;
  till(s, 2 * rng.pick([1, 3]));
  line(s, 'fruitStand', Math.round(s.area / 12), () => rng.int(3));
  rows(s, 'fruitStand', Math.floor(s.area / 24), s.room.w > s.room.l ? 0 : 1, () => rng.int(3));
  s.wall('foodShelf', { variant: rng.int(3) });
  line(s, 'cartons', 2, () => rng.int(3));
  s.wall('sacks', { variant: rng.int(3) });
  hang(s, 'dryingLine', 28, 13, rng.int(3));
  calendar(s, h);
  litter(s, 'papers', 0, 7);
};

const butcher: Furnish = (s, h) => {
  const { rng } = s;
  const c = till(s, rng.int(4), 'meatCounter');
  const row = c >= 0 ? [c] : [];
  if (c >= 0) extend(s, row, 'counter', 8 + rng.int(2), false);
  if (row.length < 2) s.wall('counter', { variant: 9, gap: 1 });
  if (!s.has('counter')) s.wall('counter', { variant: 9 });
  line(
    s,
    'meatRail',
    s.area > 24 ? 2 : 1,
    () => rng.int(4),
    p => (c >= 0 && p.rot === s.w.props[c].rot ? 4 : 0),
  );
  s.wall('drinksFridge', { variant: 1 });
  s.wall('kitchenSink', { variant: 4 });
  if (s.area > 24) s.wall('foodShelf', { variant: 2 });
  hang(s, 'clockWall', 11, 11, 2);
  calendar(s, h);
  litter(s, 'bucket', 1, 5);
};

const tailor: Furnish = (s, h) => {
  const { rng } = s;
  till(s, 1 + 2 * rng.int(4));
  line(s, 'fabricShelf', Math.round(s.area / 14), () => rng.int(4));
  rows(s, 'clothRail', Math.floor(s.area / 22), s.room.w > s.room.l ? 0 : 1, () => rng.int(3));
  s.wall('sewing', { variant: rng.int(3), like: p => (p.rot === 1 || p.rot === 2 ? 1 : 0) });
  const bride = h.scene === 'wedding';
  const m = s.wall('mannequin', {
    variant: bride ? 2 : 1,
    gap: s.short > 4 ? 1 : 0,
    like: p => (p.rot === 1 || p.rot === 2 ? 2 : 0),
  });
  if (bride && m >= 0) {
    // The dress is one sleeve short; the date is on the note at its feet.
    const p = ahead(s.w.props[m], 14);
    floor(s, 'letter', p.x, p.y, s.w.props[m].rot, 0, 4);
    tell(h);
  }
  s.wall('mannequin', { variant: 0 });
  s.wall('ironing', { variant: rng.int(2) });
  hang(s, 'mirror', 10, 15, 1);
  calendar(s, h);
};

/** A chair in front of one of the two mirrors of a unit, close to it where the shop is narrow. */
function barberChair(s: Space, unit: number, variant: number): number {
  const q = s.w.props[unit];
  for (const far of s.short > 4 ? [27, 19] : [19])
    for (const aside of s.rng.shuffle([-8, 8])) {
      const p = ahead(q, far, aside);
      const at = s.tryAt('barberChair', p.x, p.y, ((q.rot + 2) % 4) as SideId, variant);
      if (at >= 0) return at;
    }
  return -1;
}

const barber: Furnish = (s, h) => {
  const { rng } = s;
  let cape = h.scene === 'shave';
  let done = 0;
  for (let k = 0; k < 3 && done < (s.area > 20 ? 2 : 1); k++) {
    const unit = s.wall('barberUnit', { variant: rng.int(4), like: p => (p.rot === 1 || p.rot === 2 ? 3 : 0) });
    if (unit < 0) break;
    const c = barberChair(s, unit, rng.pick([0, 2]) + (cape ? 1 : 0));
    if (c < 0) continue;
    done++;
    if (!cape) continue;
    const { x, y } = s.w.props[c];
    litter(s, 'shoes', 3, 5, (a, b) => 40 - Math.abs(a - x) - Math.abs(b - y));
    cape = false;
    tell(h);
  }
  if (done === 0) s.open('barberChair', 0, { variant: 0 });
  s.wall('seats', { variant: 1 });
  s.wall('chestDrawers', { variant: h.wood * 2 });
  if (s.area > 20) s.wall('sofa', { variant: h.cover });
  if (s.area > 24) s.wall('washbasin', { variant: 0 });
  hang(s, 'clockWall', 11, 11, 1);
  hang(s, 'picture', 14, 12, 2);
  calendar(s, h);
  litter(s, 'plant', rng.int(3), 6);
};

const stationer: Furnish = (s, h) => {
  const { rng } = s;
  const look = stockState(s);
  const c = till(s, 1 + 2 * rng.int(6));
  if (c >= 0) onTop(s, c, 'globe', 0, 0, 0);
  line(s, 'bookshelf', Math.max(2, Math.round(s.area / 16)), () => rng.int(4));
  line(s, 'goodsShelf', Math.round(s.area / 20), look);
  rows(s, 'goodsGondola', Math.floor(s.area / 26), s.room.w > s.room.l ? 0 : 1, look);
  hang(s, 'kidsArt', 28, 11, rng.int(4));
  calendar(s, h);
  litter(s, 'papers', rng.int(3), 7);
  litter(s, 'books', rng.int(4), 5);
};

const hunting: Furnish = (s, h) => {
  const { rng } = s;
  const c = till(s, 2 * rng.pick([0, 5]));
  line(
    s,
    'gunCabinet',
    s.area > 26 ? 2 : 1,
    () => rng.int(3),
    p => (c >= 0 && p.rot === s.w.props[c].rot ? 4 : 0),
  );
  line(s, 'goodsShelf', 2, stockState(s));
  if (s.area > 24) rows(s, 'clothRail', 1, 0, () => 2);
  s.wall('crate');
  hang(s, 'antlers', 18, 14, 0);
  hang(s, 'antlers', 18, 14, 1);
  calendar(s, h);
  if (s.area > 18) spread(s, 'runner', s.cx, s.cy, s.room.w >= s.room.l, 3);
};

const post: Furnish = (s, h) => {
  const { rng } = s;
  const c = till(s, 1);
  if (c >= 0) extend(s, [c], 'counter', 1, false);
  line(
    s,
    'pigeonHoles',
    2,
    () => rng.int(4),
    p => (c >= 0 && p.rot === s.w.props[c].rot ? 3 : 0),
  );
  s.wall('mailbags', { variant: rng.int(2) });
  line(s, 'seats', s.area > 34 ? 2 : 1, () => 1);
  s.wall('cartons', { variant: 1 });
  hang(s, 'noticeBoard', 26, 16, 1);
  hang(s, 'clockWall', 11, 11, 1);
  calendar(s, h);
  litter(s, 'papers', 2, 8);
  litter(s, 'plant', rng.int(3), 6);
};

const pharmacy: Furnish = (s, h) => {
  const { rng } = s;
  const c = till(s, 8 + rng.int(2));
  const look = stockState(s);
  line(s, 'medShelf', Math.max(2, Math.round(s.area / 12)), look, p =>
    c >= 0 && p.rot === s.w.props[c].rot ? 3 : 0,
  );
  s.wall('medCabinet', { variant: 0 });
  rows(s, 'goodsGondola', Math.floor(s.area / 34), s.room.w > s.room.l ? 0 : 1, look);
  s.wall('seats', { variant: 2 });
  hang(s, 'clockWall', 11, 11, 2);
  calendar(s, h);
  litter(s, 'plant', rng.int(3), 6);
  litter(s, 'papers', 1, 7);
};

/** Desk of the hotel: keys on the wall, armchairs for waiting. */
const reception: Furnish = (s, h) => {
  const { rng } = s;
  const c = till(s, 1 + 2 * h.wood);
  if (c >= 0) hang(s, 'keyBoard', 22, 14, rng.int(4), { side: ((s.w.props[c].rot + 3) % 4) as SideId });
  s.wall('sofa', { variant: h.cover });
  s.wall('armchair', { variant: h.cover });
  if (s.area > 16) s.wall('bookshelf', { variant: rng.int(3) });
  spread(s, 'rug', s.cx, s.cy, s.room.w >= s.room.l, h.rug);
  hang(s, 'clockWall', 11, 11, 0);
  calendar(s, h);
  hang(s, 'picture', 14, 12, 1);
  litter(s, 'suitcase', 2, 7);
  litter(s, 'plant', rng.int(3), 6);
  doorway(s, 1);
};

export const SHOPS: Record<string, Furnish> = {
  grocery,
  hardware,
  bakery,
  cafe,
  restaurant,
  greengrocer,
  butcher,
  tailor,
  barber,
  stationer,
  hunting,
  post,
  pharmacy,
  reception,
};
