import { Edge, type SideId } from '../grid.ts';
import { ahead, chairs, extend, floor, hang, litter, near, onTop, spread } from './arrange.ts';
import { calendar, tell, type Furnish } from './home.ts';
import { line, rows } from './shops.ts';
import { FACE_X, FACE_Y, type Place, type Space } from './space.ts';
import { floorChair } from './stores.ts';

const any = (s: Space, n: number) => (): number => s.rng.int(n);
const opposite = (rot: number): SideId => ((rot + 2) % 4) as SideId;

/** Desk that looks into the room, with the chair between it and the wall. */
function headDesk(s: Space, variant: number): number {
  const list = s.walls('desk', {
    gap: 1,
    like: p => Math.min(4, s.fromDoor(p.x, p.y) / 24) + (p.rot === 1 || p.rot === 2 ? 1 : 0),
  });
  for (const p of list.slice(0, 10)) {
    const at = s.tryAt('desk', p.x, p.y, opposite(p.rot), variant);
    if (at < 0) continue;
    floorChair(s, at, 2);
    return at;
  }
  const t = s.wall('desk', { variant });
  if (t >= 0) floorChair(s, t, 2);
  return t;
}

const office: Furnish = (s, h) => {
  const { rng } = s;
  const n = Math.max(1, Math.min(4, Math.round(s.area / 11)));
  for (let k = 0; k < n; k++) {
    const letter = h.scene === 'letter' && k === 0;
    const t = s.wall('desk', { variant: letter ? 4 : rng.pick([0, 1, 2, 3, 5]) + h.wood * 8 });
    if (t < 0) break;
    floorChair(s, t);
    if (letter) tell(h);
  }
  const row: number[] = [];
  extend(s, row, 'fileCabinet', rng.int(2));
  if (s.area > 12) extend(s, row, 'fileCabinet', rng.int(2));
  if (s.area > 11) s.wall('bookshelf', { variant: rng.int(4) });
  if (s.area > 20) s.wall('armchair', { variant: h.cover });
  hang(s, 'noticeBoard', 26, 16, rng.int(4));
  hang(s, 'clockWall', 11, 11, rng.int(3));
  calendar(s, h);
  litter(s, 'papers', rng.int(3), 7);
  if (rng.chance(0.6)) litter(s, 'plant', rng.int(3), 6);
};

const manager: Furnish = (s, h) => {
  const { rng } = s;
  headDesk(s, rng.pick([0, 2, 5]) + 8);
  s.wall('safe', { variant: 0, like: p => Math.min(4, s.fromDoor(p.x, p.y) / 24) });
  s.wall('bookshelf', { variant: 2 });
  if (s.area > 13) s.wall('fileCabinet', { variant: 0 });
  if (s.area > 15) s.wall('armchair', { variant: h.cover });
  if (s.area > 20) s.wall('sofa', { variant: h.cover });
  if (s.short > 3) spread(s, 'rug', s.cx, s.cy, s.room.w >= s.room.l, h.rug);
  hang(s, 'picture', 14, 12, 1);
  hang(s, 'clockWall', 11, 11, 0);
  calendar(s, h);
  litter(s, 'plant', rng.int(2), 6);
};

const council: Furnish = (s, h) => {
  const rot: SideId = s.room.w > s.room.l ? 1 : 0;
  const t = rows(s, 'longTable', s.area > 26 ? 2 : 1, rot, () => 3 + h.wood * 8, 48, 32);
  for (const i of t) chairs(s, i, { n: 6, variant: 5 });
  if (t.length > 0) onTop(s, t[0], 'papers', 1);
  if (t.length > 1) onTop(s, t[1], 'teapot', 1);
  s.wall('bookshelf', { variant: 2 });
  s.wall('vitrine', { variant: 0 });
  if (s.area > 26) s.wall('desk', { variant: 5 });
  hang(s, 'clockWall', 11, 11, 0);
  hang(s, 'picture', 14, 12, 2);
  hang(s, 'picture', 14, 12, 1);
  litter(s, 'plant', 0, 6);
  litter(s, 'plant', 1, 6);
};

const teachers: Furnish = (s, h) => {
  const t = s.open('longTable', s.room.w > s.room.l ? 1 : 0, {
    variant: 3,
    like: p => -(Math.abs(p.x - s.cx) + Math.abs(p.y - s.cy)) / 12,
  });
  if (t >= 0) {
    chairs(s, t, { n: 5, variant: 3 });
    onTop(s, t, 'teapot', 0);
    onTop(s, t, 'books', 1, s.w.props[t].rot & 1 ? 10 : 0, s.w.props[t].rot & 1 ? 0 : 10);
  }
  s.wall('lockers', { variant: s.rng.int(4) });
  s.wall('desk', { variant: 0 });
  s.wall('bookshelf', { variant: 0 });
  if (s.area > 18) s.wall('sofa', { variant: 1 });
  hang(s, 'noticeBoard', 26, 16, 0);
  hang(s, 'clockWall', 11, 11, 0);
  calendar(s, h);
};

const library: Furnish = (s, h) => {
  const { rng } = s;
  line(s, 'bookshelf', Math.max(2, Math.round(s.area / 7)), any(s, 4));
  const t = s.open('longTable', s.room.w > s.room.l ? 1 : 0, {
    variant: 3,
    like: p => -(Math.abs(p.x - s.cx) + Math.abs(p.y - s.cy)) / 10,
  });
  if (t >= 0) {
    chairs(s, t, { n: 5, variant: 3 });
    onTop(s, t, 'books', 2, 2, 3);
    onTop(s, t, 'globe', 0, s.w.props[t].rot & 1 ? 9 : 0, s.w.props[t].rot & 1 ? 0 : 9);
  }
  const d = headDesk(s, 0);
  if (d >= 0 && s.area > 24) s.wall('armchair', { variant: 2 });
  hang(s, 'clockWall', 11, 11, 0);
  hang(s, 'kidsArt', 28, 11, rng.int(4));
  calendar(s, h);
  litter(s, 'books', rng.int(4), 5);
};

const doctor: Furnish = (s, h) => {
  const t = s.wall('desk', { variant: 1 + h.wood * 8 });
  if (t >= 0) floorChair(s, t, 0);
  const b = s.wall('examBed', { variant: s.rng.int(2) });
  if (b >= 0 && s.area > 13)
    s.wall('screen', { variant: 0, gap: s.short > 3 ? 1 : 0, like: p => -near(s, b, p) / 10 });
  s.wall('medCabinet', { variant: 0 });
  s.wall('fileCabinet', { variant: 0 });
  hang(s, 'clockWall', 11, 11, 2);
  calendar(s, h);
  litter(s, 'plant', 0, 6);
};

/** Rows of desks looking at the board, the teacher's desk beside it. */
const classroom: Furnish = (s, h) => {
  const { rng, room } = s;
  const board = s.wall('blackboard', {
    variant: rng.int(3),
    // On a far wall, facing the pupils and the camera, across the shorter side of the room.
    like: p =>
      (p.rot === 1 || p.rot === 2 ? 5 : 0) + (p.rot & 1 ? (room.l >= room.w ? 2 : 0) : room.w >= room.l ? 2 : 0),
  });
  if (board < 0) s.wall('bookshelf', { variant: 0 });
  const face = board < 0 ? 0 : s.w.props[board].rot;
  if (board >= 0) {
    const q = s.w.props[board];
    // Teacher's desk to one side of the board so that nobody has to look past it.
    for (const side of rng.shuffle([-1, 1])) {
      const p = ahead(q, 20, side * 32);
      const x = face & 1 ? Math.round(p.x / 16) * 16 : p.x;
      const y = face & 1 ? p.y : Math.round(p.y / 16) * 16;
      const t = s.tryAt('desk', x, y, opposite(face), rng.pick([0, 3]));
      if (t < 0) continue;
      if (rng.chance(0.4)) onTop(s, t, 'globe', 0, FACE_Y[face] * 11, FACE_X[face] * 11);
      break;
    }
  }
  seats(s, face, h.scene === 'bags');
  if (h.scene === 'bags') tell(h);
  s.wall('bookshelf', { variant: rng.int(3) });
  if (rng.chance(0.6)) s.wall('coatRack', { variant: rng.int(3) });
  s.wall('lockers', { variant: rng.int(4) });
  hang(s, 'kidsArt', 28, 11, rng.int(4));
  hang(s, 'clockWall', 11, 11, 2);
  calendar(s, h);
  litter(s, 'papers', rng.int(3), 7);
  litter(s, 'satchel', rng.int(4), 5);
};

/** School desks in rows, two side by side and then an aisle. */
function seats(s: Space, face: number, full: boolean): void {
  const { room, rng } = s;
  const alongX = (face & 1) === 0;
  const deep = alongX ? room.w : room.l;
  const wide = alongX ? room.l : room.w;
  const first = deep > 5 ? 3 : 2;
  const at = (r: number, k: number): { x: number; y: number } => {
    const d = FACE_X[face] + FACE_Y[face] > 0 ? r : deep - 1 - r;
    return { x: (room.x + (alongX ? d : k)) * 16 + 8, y: (room.y + (alongX ? k : d)) * 16 + 8 };
  };
  const cells = (shift: number): { x: number; y: number; r: number }[] => {
    const out: { x: number; y: number; r: number }[] = [];
    for (let r = first; r < deep; r += 2)
      for (let k = 0; k < wide; k++) {
        const p = at(r, k);
        if ((k + shift) % 3 !== 2 && s.clear(p.x - 8, p.y - 8, p.x + 8, p.y + 8)) out.push({ ...p, r });
      }
    return out;
  };
  // The aisles go where the windows and the door are, so that most desks find a place.
  const best = [0, 1, 2].map(cells).sort((a, b) => b.length - a.length)[0];
  for (const p of best.slice(0, 26)) {
    if (rng.chance(0.06)) continue;
    const bag = full ? p.r === first || rng.chance(0.6) : rng.chance(0.18);
    // Pupils look at the board: the desk's front turns the other way than the board's.
    s.tryAt(bag ? 'schoolDeskBag' : 'schoolDesk', p.x, p.y, opposite(face), rng.int(4));
  }
}

const bedside = (s: Space, beds: number[], b: number, aid: string): void => {
  extend(s, [...beds, b], aid, s.rng.int(4), false);
  const p = ahead(s.w.props[b], -8, s.rng.chance(0.5) ? 12 : -12);
  if (s.rng.chance(0.6)) floor(s, 'drip', p.x, p.y, 0, s.rng.int(2), 4);
};

const infirmary: Furnish = (s, h) => {
  s.wall('medCabinet', { variant: 0 });
  const b = s.wall('examBed', { variant: 1 });
  if (s.area > 13) {
    const c = s.wall('wardBed', { variant: 3 });
    if (c >= 0) bedside(s, b < 0 ? [] : [b], c, 'nightstand');
  }
  const t = s.wall('desk', { variant: 0 });
  if (t >= 0) floorChair(s, t, 1);
  if (b >= 0 && s.area > 15) s.wall('screen', { variant: 0, gap: 1, like: p => -near(s, b, p) / 10 });
  s.wall('washbasin', { variant: 0 });
  hang(s, 'clockWall', 11, 11, 2);
  calendar(s, h);
  litter(s, 'teddy', 0, 4);
};

const patient: Furnish = (s, h) => {
  const { rng, w } = s;
  const beds: number[] = [];
  const night = h.scene === 'nightShift';
  for (let k = 0; k < Math.max(1, Math.min(4, Math.round(s.area / 8))); k++) {
    const b = s.wall('wardBed', {
      variant: rng.pick([0, 1, 1, 2, 3]),
      like: p => Math.min(3, s.fromDoor(p.x, p.y) / 24),
    });
    if (b < 0) break;
    bedside(s, beds, b, 'nightstand');
    beds.push(b);
  }
  if (night && beds.length > 0) {
    // A chair pulled close, a coat over it, a bear on the pillow.
    onTop(s, beds[0], 'teddy', 1, FACE_X[w.props[beds[0]].rot] * -4, FACE_Y[w.props[beds[0]].rot] * -4);
    const p = ahead(w.props[beds[0]], 4, 14);
    const c = floor(s, 'chair', p.x, p.y, ((w.props[beds[0]].rot + 3) % 4) as SideId, 3, 4);
    if (c >= 0) tell(h);
  }
  s.wall('medCabinet', { variant: 1 });
  if (s.area > 14) s.wall('hospitalCart', { variant: rng.int(2) });
  if (s.area > 14) s.wall('screen', { variant: rng.int(4), gap: 1 });
  if (s.area > 11) s.wall('washbasin', { variant: 0 });
  if (rng.chance(0.4)) s.wall('wheelchair', { variant: rng.int(3) });
  hang(s, 'clockWall', 11, 11, 2);
  if (rng.chance(0.4)) litter(s, 'papers', 0, 7);
};

const surgery: Furnish = s => {
  const { rng } = s;
  const t = s.open('examBed', s.room.w > s.room.l ? 0 : 1, {
    variant: 1,
    like: p => -(Math.abs(p.x - s.cx) + Math.abs(p.y - s.cy)) / 8,
  });
  if (t >= 0) {
    const p = ahead(s.w.props[t], -4, 14);
    floor(s, 'drip', p.x, p.y, 0, 1, 4);
  }
  line(s, 'hospitalCart', 2, any(s, 2));
  s.wall('medShelf', { variant: 1 });
  s.wall('labCabinet', { variant: 0 });
  s.wall('washbasin', { variant: 0 });
  if (s.area > 18) s.wall('console', { variant: 1 });
  if (rng.chance(0.5)) litter(s, 'papers', 1, 7);
  hang(s, 'clockWall', 11, 11, 2);
};

/** Two rows of beds with their heads at the long walls and screens between some of them. */
const ward: Furnish = (s, h) => {
  const { rng } = s;
  const alongX = s.room.w >= s.room.l;
  const beds: number[] = [];
  const like = (p: Place): number => {
    const long = (p.side === 0 || p.side === 2) === alongX ? 5 : -4;
    let best = beds.length === 0 ? 2 : -4;
    for (const i of beds) if (s.w.props[i].rot === p.rot && Math.abs(near(s, i, p) - 48) < 1) best = 5;
    return long + best;
  };
  for (let k = 0; k < Math.max(2, Math.min(8, Math.round(s.area / 7))); k++) {
    const b = s.wall('wardBed', { variant: rng.pick([0, 1, 1, 2, 3]) + 4 * (k & 1), like });
    if (b < 0) break;
    beds.push(b);
    if (rng.chance(0.6)) bedside(s, beds, b, 'nightstand');
  }
  line(s, 'hospitalCart', s.area > 24 ? 2 : 1, any(s, 2));
  s.wall('medCabinet', { variant: 1 });
  s.wall('washbasin', { variant: 0 });
  line(s, 'screen', 2, any(s, 4), p => (beds.some(i => near(s, i, p) < 30) ? 2 : 0));
  s.wall('wheelchair', { variant: rng.int(3) });
  hang(s, 'clockWall', 11, 11, 2);
  calendar(s, h);
};

const dispensary: Furnish = (s, h) => {
  line(s, 'medShelf', Math.max(2, Math.round(s.area / 7)), any(s, 4));
  s.wall('labCabinet', { variant: 0 });
  const c = s.wall('counter', { variant: 9, gap: s.short > 3 ? 1 : 0 });
  if (c < 0) s.wall('desk', { variant: 3 });
  s.wall('hospitalCart', { variant: 0 });
  calendar(s, h);
  litter(s, 'papers', 1, 7);
};

const lobby: Furnish = (s, h) => {
  const { rng } = s;
  const kind = h.b.kind;
  if (s.area > 11 && (kind === 'hospital' || kind === 'townhall')) {
    const c = s.wall('counter', { variant: kind === 'hospital' ? 9 : 1, gap: 1 });
    if (c < 0) s.wall('counter', { variant: 9 });
  }
  line(s, 'seats', kind === 'school' ? 1 : 2, () => (kind === 'hospital' ? 2 : 1));
  if (kind === 'school') s.wall('lockers', { variant: rng.int(4) });
  hang(s, 'noticeBoard', 26, 16, rng.int(4));
  hang(s, 'clockWall', 11, 11, 2);
  if (kind === 'school') hang(s, 'kidsArt', 28, 11, rng.int(4));
  calendar(s, h);
  litter(s, 'plant', rng.int(3), 6);
  litter(s, 'papers', rng.int(3), 7);
};

/** Passage: things stand flat along one side and leave the other to walk. */
const corridor: Furnish = (s, h) => {
  const { rng, room } = s;
  const kind = h.b.kind;
  const n = Math.floor(s.long / 7);
  const list: Record<string, string[]> = {
    school: ['lockers', 'lockers', 'seats', 'coatRack'],
    hospital: ['seats', 'hospitalCart', 'wheelchair', 'medCabinet'],
    townhall: ['seats', 'fileCabinet', 'vitrine'],
    hotel: ['chestDrawers', 'armchair', 'seats'],
    lab: ['lockers', 'labCabinet', 'seats'],
  };
  const things = list[kind] ?? ['chestDrawers', 'coatRack'];
  for (let k = 0; k < Math.max(1, n); k++) s.wall(things[k % things.length], { variant: rng.int(4) });
  if (kind === 'hotel' || kind === 'townhall')
    for (let d = 2; d + 1 < s.long; d += 4)
      spread(
        s,
        'runner',
        (room.x + (room.w >= room.l ? d + 0.5 : room.w / 2)) * 16,
        (room.y + (room.w >= room.l ? room.l / 2 : d + 0.5)) * 16,
        room.w >= room.l,
        h.rug,
      );
  hang(s, 'fireBox', 16, 17, rng.int(2));
  hang(s, 'picture', 14, 12, rng.int(4));
  hang(s, 'noticeBoard', 26, 16, rng.int(4));
  litter(s, 'plant', rng.int(3), 6);
  litter(s, 'papers', rng.int(3), 7);
  if (kind === 'hospital' && s.doors.some(d => d.kind === Edge.None)) litter(s, 'drip', 0, 5);
};

export const PUBLIC: Record<string, Furnish> = {
  office,
  manager,
  council,
  teachers,
  library,
  doctor,
  classroom,
  infirmary,
  patient,
  surgery,
  ward,
  dispensary,
  lobby,
  corridor,
};
