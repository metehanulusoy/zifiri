import type { Rng } from '../../core/rng.ts';
import { Side } from '../grid.ts';
import { soleRoom, type Form, type Program, type Wish } from './programs.ts';
import { doorsOn, fromFront, Gap, gapsIn, type Cell, type Shell, type Slab } from './shell.ts';

/** A stretch of floor that is cut into rooms along one direction. */
interface Strip extends Slab {
  alongU: boolean;
  count: number;
}

interface Draft {
  /** Rooms that are fixed by the form: the big hall, the corridor, the lobby. */
  set: { slab: Slab; wish: Wish; open: boolean }[];
  strips: Strip[];
}

interface Room extends Slab {
  wish: Wish;
  open: boolean;
}

const TRIES = 90;
const counts = new Float64Array(5);

/** Cuts the floor into rooms: many drafts are drawn and the one that suits the openings best is kept. */
export function planRooms(s: Shell, p: Program, rng: Rng): Cell[] {
  const { b, front } = s;
  const alongX = front === Side.N || front === Side.S;
  const U = alongX ? b.w : b.l;
  const V = alongX ? b.l : b.w;
  let best: Cell[] | null = null;
  let top = -Infinity;
  if (U * V > 20 && Math.min(U, V) > 2 && !(p.rest.length === 0 && U * V < 40))
    for (let k = 0; k < TRIES || (!best && k < TRIES * 2); k++) {
      // Two rows of rooms fit into every shell; that is the way out when no other form does.
      const rooms = draw(s, p, rng, U, V, k < TRIES ? p.forms[rng.int(p.forms.length)] : 'cross');
      if (!rooms) continue;
      const cells = rooms.map(r => toCell(r, s));
      const score = judge(s, rooms, cells) + rng.float() * 3;
      if (score > top) {
        top = score;
        best = cells;
      }
    }
  if (best) return best;
  const w = soleRoom(p);
  return [{ kind: w.kind, role: w.role, x: 0, y: 0, w: b.w, l: b.l, open: false }];
}

function toCell(r: Room, s: Shell): Cell {
  return { ...fromFront(s.front, s.b.w, s.b.l, r), kind: r.wish.kind, role: r.wish.role, open: r.open };
}

function draw(s: Shell, p: Program, rng: Rng, U: number, V: number, form: Form): Room[] | null {
  const d = DRAFTS[form](s, p, rng, U, V);
  if (!d) return null;
  if (rng.chance(0.5) && form !== 'corridor')
    for (const x of [...d.set.map(a => a.slab), ...d.strips]) x.u = U - x.u - x.du;
  let need = 0;
  for (const x of d.strips) need += x.count;
  const wishes: Wish[] = [];
  const deepest = Math.max(...d.strips.map(x => (x.alongU ? x.dv : x.du)));
  const fits = (w: Wish): boolean => w.min <= deepest;
  const wanted = [p.main, ...p.rest].filter(x => fits(x) && !d.set.some(a => a.wish === x));
  const more = p.more.filter(fits);
  for (let i = 0; i < need; i++) {
    const w = wanted[i] ?? more[(i - wanted.length) % more.length];
    if (!w) return null;
    wishes.push(w);
  }
  const out: Room[] = d.set.map(a => ({ ...a.slab, wish: a.wish, open: a.open }));
  // Deal the wishes to the strips, the demanding ones first so that they find enough depth.
  const hands: Wish[][] = d.strips.map(() => []);
  const order = wishes.map((w, i) => ({ w, k: w.min * 4 - i * 0.2 + rng.float() * 3 })).sort((a, z) => z.k - a.k);
  for (const { w } of order) {
    const open = d.strips.map((x, i) => {
      const deep = x.alongU ? x.dv : x.du;
      return hands[i].length < x.count && deep >= w.min ? x.count - hands[i].length : 0;
    });
    const at = rng.weighted(open);
    if (at < 0) return null;
    hands[at].push(w);
  }
  for (let i = 0; i < d.strips.length; i++) if (!cut(d.strips[i], rng.shuffle(hands[i]), rng, out)) return null;
  return out;
}

/** Shares a strip among its rooms by the floor they would like. */
function cut(x: Strip, hand: Wish[], rng: Rng, out: Room[]): boolean {
  const len = x.alongU ? x.du : x.dv;
  const deep = x.alongU ? x.dv : x.du;
  let free = len;
  let sum = 0;
  const pull: number[] = [];
  for (const w of hand) {
    free -= w.min;
    const want = Math.max(0.2, w.area / deep - w.min) * rng.range(0.7, 1.3);
    pull.push(want);
    sum += want;
  }
  if (free < 0 || hand.length === 0) return false;
  let at = 0;
  let given = 0;
  let owed = 0;
  hand.forEach((w, i) => {
    owed += (free * pull[i]) / sum;
    const extra =
      i === hand.length - 1 ? free - given : Math.min(free - given, Math.max(0, Math.round(owed - given)));
    given += extra;
    const size = w.min + extra;
    const slab = x.alongU
      ? { u: x.u + at, v: x.v, du: size, dv: x.dv }
      : { u: x.u, v: x.v + at, du: x.du, dv: size };
    out.push({ ...slab, wish: w, open: false });
    at += size;
  });
  return true;
}

function howMany(len: number, deep: number, per: number, rng: Rng): number {
  const n = Math.round((len * deep) / per + rng.range(-0.6, 0.6));
  return Math.max(1, Math.min(Math.floor(len / 2.5), n));
}

type Drafter = (s: Shell, p: Program, rng: Rng, U: number, V: number) => Draft | null;

const DRAFTS: Record<Form, Drafter> = {
  front: (_s, p, rng, U, V) => {
    if (V < 5 || U < 3) return null;
    const back = rng.between(2, Math.min(V - 3, V > 9 ? 5 : 4));
    return {
      set: [{ slab: { u: 0, v: 0, du: U, dv: V - back }, wish: p.main, open: false }],
      strips: [{ u: 0, v: V - back, du: U, dv: back, alongU: true, count: howMany(U, back, 13, rng) }],
    };
  },
  end: (_s, p, rng, U, V) => {
    if (U < 5 || V < 3) return null;
    const wide = rng.between(2, Math.min(U - 3, U > 12 ? 6 : 4));
    return {
      set: [{ slab: { u: 0, v: 0, du: U - wide, dv: V }, wish: p.main, open: false }],
      strips: [{ u: U - wide, v: 0, du: wide, dv: V, alongU: false, count: howMany(V, wide, 14, rng) }],
    };
  },
  wing: (s, p, rng, U, V) => {
    if (U < 22 || V < 11) return DRAFTS.end(s, p, rng, U, V);
    const [front, inner, outer] = p.rest;
    const end = 3;
    const wide = rng.between(8, 9);
    const deep = rng.between(4, 5);
    const part = rng.between(4, 5);
    const u = U - end - wide;
    // The back door may be behind either of the two rooms, so they change places now and then.
    const [near, far] = rng.chance(0.85) ? [inner, outer] : [outer, inner];
    return {
      set: [
        { slab: { u: 0, v: 0, du: u, dv: V }, wish: p.main, open: false },
        { slab: { u, v: 0, du: wide, dv: deep }, wish: front, open: false },
        { slab: { u, v: deep, du: part, dv: V - deep }, wish: near, open: false },
        { slab: { u: u + part, v: deep, du: wide - part, dv: V - deep }, wish: far, open: false },
      ],
      strips: [{ u: U - end, v: 0, du: end, dv: V, alongU: false, count: 3 }],
    };
  },
  cross: (_s, _p, rng, U, V) => {
    const n = Math.max(2, Math.min(8, Math.round((U * V) / 14 + rng.range(-0.8, 0.5))));
    const alongU = V < 5 ? false : U < 5 ? true : rng.chance(0.5);
    const across = alongU ? V : U;
    if (across < 5) {
      // Too narrow for two rows: rooms one behind the other.
      const count = Math.min(3, Math.max(2, Math.round((U * V) / 14)));
      return { set: [], strips: [{ u: 0, v: 0, du: U, dv: V, alongU: U >= V, count }] };
    }
    const at = Math.max(2, Math.min(across - 2, Math.round(across * rng.range(0.38, 0.66))));
    const first = n < 3 ? 1 : Math.max(1, Math.min(n - 1, Math.round(n * rng.range(0.35, 0.6))));
    const a: Slab = alongU ? { u: 0, v: 0, du: U, dv: at } : { u: 0, v: 0, du: at, dv: V };
    const b: Slab = alongU ? { u: 0, v: at, du: U, dv: V - at } : { u: at, v: 0, du: U - at, dv: V };
    return {
      set: [],
      strips: [
        { ...a, alongU, count: first },
        { ...b, alongU, count: n - first },
      ],
    };
  },
  corridor: (s, p, rng, U, V) => {
    if (U * V < 45 || U < 6 || V < 6) return DRAFTS.cross(s, p, rng, U, V);
    const doors: number[] = [];
    s.gaps[s.front].forEach((g, i) => {
      if (g === Gap.Door) doors.push(i);
    });
    if (U < 9 || (U < V && rng.chance(0.8))) return deepHall(p, rng, U, V, doors);
    return longHall(p, rng, U, V, doors);
  },
};

/** Passage from the front door straight to the back, rooms left and right. */
function deepHall(p: Program, rng: Rng, U: number, V: number, doors: number[]): Draft | null {
  const at = doors.length > 0 ? rng.pick(doors) - rng.int(2) : rng.between(2, U - 4);
  const u = at < 3 ? 0 : at > U - 5 ? U - 2 : at;
  const strips: Strip[] = [];
  const side = (from: number, wide: number): void => {
    if (wide > 1) strips.push({ u: from, v: 0, du: wide, dv: V, alongU: false, count: howMany(V, wide, 20, rng) });
  };
  side(0, u);
  side(u + 2, U - u - 2);
  return strips.length ? { set: [{ slab: { u, v: 0, du: 2, dv: V }, wish: p.main, open: true }], strips } : null;
}

/** Passage along the building with a lobby at the main door. Shallow houses have rooms on one side only. */
function longHall(p: Program, rng: Rng, U: number, V: number, doors: number[]): Draft | null {
  const wide = V > 12 && rng.chance(0.5) ? 3 : 2;
  const per = U * V > 240 ? 26 : 20;
  // A room at one end may take the whole depth.
  const cap = U > 15 && rng.chance(0.5) ? rng.between(4, 7) : 0;
  const left = cap > 0 && rng.chance(0.5);
  const u0 = left ? cap : 0;
  const u1 = cap > 0 && !left ? U - cap : U;
  const clear = doors.every(d => d > u0 && d < u1 - 1);
  if (!clear && cap > 0) return null;
  const strips: Strip[] = [];
  const row = (from: number, to: number, v: number, dv: number): boolean => {
    if (to - from < 2) return to === from;
    strips.push({ u: from, v, du: to - from, dv, alongU: true, count: howMany(to - from, dv, per, rng) });
    return true;
  };
  if (cap > 0)
    strips.push({ u: left ? 0 : u1, v: 0, du: cap, dv: V, alongU: false, count: V > 9 ? rng.between(1, 2) : 1 });
  const front = V < 8 ? (rng.chance(0.5) ? 0 : V - wide) : rng.between(3, V - wide - 3);
  const hall: Slab = { u: u0, v: front, du: u1 - u0, dv: wide };
  const set = [{ slab: hall, wish: p.main, open: true }];
  if (front > 0) {
    if (doors.length > 0) {
      const d0 = doors[0];
      let d1 = d0;
      while (doors.includes(d1 + 1)) d1++;
      const room = U > 20 ? rng.between(4, 7) : rng.between(2, 4);
      const spare = Math.max(0, room - (d1 - d0 + 1));
      const a = Math.max(u0, d0 - rng.int(spare + 1));
      const b = Math.min(u1, Math.max(d1 + 1, a + room));
      set.push({
        slab: { u: a, v: 0, du: b - a, dv: front },
        wish: { ...p.main, role: 'lobby', area: 20 },
        open: true,
      });
      if (!row(u0, a, 0, front) || !row(b, u1, 0, front)) return null;
    } else row(u0, u1, 0, front);
  }
  if (front + wide < V) row(u0, u1, front + wide, V - front - wide);
  return strips.length ? { set, strips } : null;
}

const GATED = ['garage', 'workshop', 'storage'];

/** How well a plan suits its walls. Bigger is better. */
function judge(s: Shell, rooms: Room[], cells: Cell[]): number {
  let score = 0;
  let dark = 0;
  let plain = 0;
  let welcome = false;
  for (let i = 0; i < cells.length; i++) {
    const c = cells[i];
    const w = rooms[i].wish;
    const short = Math.min(c.w, c.l);
    const long = Math.max(c.w, c.l);
    const size = c.w * c.l;
    if (short < 2) return -Infinity;
    if (!c.open) {
      if (long / short > 2.3) score -= (long / short - 2.3) * 7;
      const r = size / w.area;
      if (r > 2) score -= (r - 2) * 3;
      if (r < 0.6) score -= (0.6 - r) * 24;
      if (short < w.min) score -= 12;
    }
    gapsIn(s, c, counts);
    const [, panes, shows, doors, gates] = counts;
    score += w.light > 0 ? w.light * Math.min(3, panes) : w.light * panes;
    if (w.light > 1 && panes + shows === 0) score -= 5;
    score += shows * (c.kind === 'shop' || c.kind === 'pharmacy' ? 3 : c.open ? 0 : -5);
    // The street door counts in full; a back door may lead into a store as well.
    const street = doorsOn(s, c, s.front);
    if (street > 0 && w.entry > 4) welcome = true;
    score += street * w.entry * 1.4 + (doors - street) * (w.entry > 0 ? w.entry * 0.2 : w.entry * 0.6);
    score += gates * (GATED.includes(c.kind) && w.entry > 4 ? 5 : -11);
    // Nothing may stand in front of an opening, so a small room full of them stays empty.
    const kept = (panes + shows + doors + gates * 3) / size;
    if (kept > 0.4) score -= (kept - 0.4) * 30;
    if (!c.open) {
      plain++;
      if (panes + shows === 0) dark++;
    }
  }
  if (!welcome && s.gaps[s.front].includes(Gap.Door)) score -= 30;
  if (plain > 2) score += dark === 0 ? -4 : dark / plain > 0.45 ? -3 : 3;
  return score - torn(s, cells) * 10;
}

/** Double doors, shop fronts and garage doors that a room wall would cut in two. */
function torn(s: Shell, cells: Cell[]): number {
  const { b, gaps } = s;
  const at = (x: number, y: number): Cell | undefined =>
    cells.find(c => x >= c.x && y >= c.y && x < c.x + c.w && y < c.y + c.l);
  let n = 0;
  for (const side of [0, 1, 2, 3] as const) {
    const list = gaps[side];
    for (let i = 0; i + 1 < list.length; i++) {
      if (list[i] < Gap.Show || list[i] !== list[i + 1]) continue;
      const alongX = side === Side.N || side === Side.S;
      const x = side === Side.E ? b.w - 1 : 0;
      const y = side === Side.S ? b.l - 1 : 0;
      const a = alongX ? at(i, y) : at(x, i);
      const z = alongX ? at(i + 1, y) : at(x, i + 1);
      if (a !== z && !(a?.open && z?.open)) n++;
    }
  }
  return n;
}
