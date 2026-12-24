import { SURFACE } from '../../data/props-room.ts';
import { PROPS, type PropDef } from '../../data/props.ts';
import { Edge, Side, SUBS, type Prop, type SideId } from '../grid.ts';
import { FACE_X, FACE_Y, type Ask, type Place, type Space } from './space.ts';

const defs = PROPS as Record<string, PropDef | undefined>;

/** Things people put together: chairs at a table, a lamp by the bed, a picture over the sofa. */

/** The next piece of a row along the same wall, right beside one that is already there. */
export function extend(s: Space, row: number[], kind: string, variant = 0, loose = true): number {
  const [, wide] = defs[kind]?.foot ?? [0, 0];
  const touches = (p: Place): number => {
    for (const i of row) {
      const q = s.w.props[i];
      if (q.rot !== p.rot) continue;
      const [, ql] = defs[q.kind]?.foot ?? [0, 0];
      const d = q.rot & 1 ? Math.abs(p.x - q.x) : Math.abs(p.y - q.y);
      if (Math.abs(d - (wide + ql) / 2) < 5) return 20;
    }
    return -100;
  };
  let at = row.length > 0 ? s.wall(kind, { variant, like: touches }) : -1;
  if (at < 0 && loose) at = s.wall(kind, { variant, like: p => (row.length ? -near(s, row[0], p) / 24 : 0) });
  if (at >= 0) row.push(at);
  return at;
}

export function near(s: Space, index: number, p: { x: number; y: number }): number {
  const q = s.w.props[index];
  const dx = q.x - p.x;
  const dy = q.y - p.y;
  return Math.sqrt(dx * dx + dy * dy);
}

/** A point in front of a piece, `ahead` pixels from its middle and `aside` to its right. */
export function ahead(q: { x: number; y: number; rot: SideId }, far: number, aside = 0): { x: number; y: number } {
  return {
    x: q.x + FACE_X[q.rot] * far - FACE_Y[q.rot] * aside,
    y: q.y + FACE_Y[q.rot] * far + FACE_X[q.rot] * aside,
  };
}

/** Is `p` in front of the piece, no further to the side than it is far? */
export function faces(q: Prop, p: { x: number; y: number }): boolean {
  const far = (p.x - q.x) * FACE_X[q.rot] + (p.y - q.y) * FACE_Y[q.rot];
  const side = Math.abs((p.x - q.x) * FACE_Y[q.rot]) + Math.abs((p.y - q.y) * FACE_X[q.rot]);
  return far > 12 && side < far * 0.8;
}

/** Something without a footprint on the floor, if nothing is in the way. */
export function floor(s: Space, kind: string, x: number, y: number, rot: SideId, variant = 0, half = 5): number {
  if (!s.clear(x - half, y - half, x + half, y + half, false)) return -1;
  s.occupy(x - half + 1, y - half + 1, x + half - 1, y + half - 1);
  return s.drop(kind, x, y, rot, variant);
}

export interface Seats {
  kind?: string;
  variant?: number;
  n?: number;
  /** One of them lies on its back. */
  fallen?: boolean;
  /** Only these quarter turns of the seat are used. */
  only?: readonly SideId[];
}

/** Chairs around a table, turned towards it. Returns their indices. */
export function chairs(s: Space, table: number, o: Seats = {}): number[] {
  const t = s.w.props[table];
  const [hx, hy] = s.half(t.kind, t.rot);
  const kind = o.kind ?? 'chair';
  const list: { x: number; y: number; rot: SideId }[] = [];
  for (const rot of o.only ?? ([0, 1, 2, 3] as const)) {
    // A chair looking east stands west of the table.
    const long = rot & 1 ? hx : hy;
    const out = (rot & 1 ? hy : hx) + 4;
    const spread = long > 15 ? [-8, 8] : [0];
    for (const d of spread) {
      const x = t.x - FACE_X[rot] * out + (rot & 1 ? d : 0);
      const y = t.y - FACE_Y[rot] * out + (rot & 1 ? 0 : d);
      list.push({ x, y, rot });
    }
  }
  const out: number[] = [];
  let spill = o.fallen ?? false;
  for (const c of s.rng.shuffle(list)) {
    if (out.length >= (o.n ?? 4)) break;
    const cx = Math.floor(c.x / 8) * 8;
    const cy = Math.floor(c.y / 8) * 8;
    if (!s.clear(cx, cy, cx + 8, cy + 8, false)) continue;
    s.occupy(c.x - 3, c.y - 3, c.x + 3, c.y + 3);
    const push = spill ? 5 : s.rng.chance(0.3) ? 2 : 0;
    const x = c.x - FACE_X[c.rot] * push;
    const y = c.y - FACE_Y[c.rot] * push;
    out.push(s.drop(spill ? 'chairFallen' : kind, x, y, c.rot, o.variant ?? 0));
    spill = false;
  }
  return out;
}

/** Puts a small thing on a table, a shelf or a bed. */
export function onTop(s: Space, index: number, kind: string, variant = 0, dx = 0, dy = 0): number {
  const q = s.w.props[index];
  const z = SURFACE[q.kind];
  if (z === undefined) return -1;
  return s.drop(kind, q.x + dx, q.y + dy, q.rot, variant, z);
}

/** Heights of the low pieces something may hang above. */
const CLEAR_ABOVE = 17;
/** From the middle of the wall to the middle of what hangs on it; any closer and the wall shows through. */
const OFF_WALL = 6;

/**
 * Hangs something on the northern or eastern outer wall: these stand upright in the usual view, the other
 * two are cut low. It stays away from openings, tall furniture and whatever already hangs there.
 */
export function hang(s: Space, kind: string, wide: number, high: number, variant = 0, ask: Ask = {}): number {
  const { room, w } = s;
  const list: Place[] = [];
  const opens = defs[kind]?.loot !== undefined;
  if (opens) s.ways.survey();
  for (const side of [Side.N, Side.E]) {
    if (!s.outer(side) || (ask.side !== undefined && ask.side !== side)) continue;
    const n = s.lengthOf(side) * 16;
    for (let at = 4; at + wide <= n - 3; at += 4) {
      let fine = true;
      let low = 0;
      for (let t = at >> 4; t <= (at + wide - 1) >> 4 && fine; t++) fine = s.edge(side, t) === Edge.Wall;
      for (let c = at >> 3; c <= (at + wide - 1) >> 3 && fine; c++) {
        const level = w.solid[cellAt(s, side, c)];
        if (level === 2 || level === 3) fine = false;
        low = Math.max(low, level);
      }
      const z = low > 0 ? CLEAR_ABOVE : 11;
      if (!fine || z + high > 29) continue;
      const mid = at + wide / 2;
      const x = side === Side.E ? (room.x + room.w) * 16 - OFF_WALL : room.x * 16 + mid;
      const y = side === Side.E ? room.y * 16 + mid : room.y * 16 + OFF_WALL;
      if (s.hung.some(h => h.side === side && Math.abs(h.at - mid) < (h.wide + wide) / 2 + 3)) continue;
      if (opens && !s.ways.touched(x, y)) continue;
      const score = s.rng.float() * 3 - Math.abs(mid - n / 2) / 60;
      list.push({ x, y, rot: ((side + 1) % 4) as SideId, side, at: mid, score });
      list[list.length - 1].score += ask.like ? ask.like(list[list.length - 1]) : 0;
    }
  }
  if (list.length === 0) return -1;
  list.sort((a, z) => z.score - a.score);
  const p = list[0];
  let z = 11;
  for (let c = (p.at - wide / 2) >> 3; c <= (p.at + wide / 2 - 1) >> 3; c++)
    if (w.solid[cellAt(s, p.side as SideId, c)] !== 0) z = CLEAR_ABOVE;
  s.hung.push({ side: p.side, at: p.at, wide });
  if (opens) s.ways.guard(p.x, p.y);
  return s.drop(kind, p.x, p.y, p.rot, variant, z);
}

/** Index of the solid cell at a wall, by side and 8 px step. */
function cellAt(s: Space, side: SideId, c: number): number {
  const { room } = s;
  const x = side === Side.W ? room.x * 2 : side === Side.E ? (room.x + room.w) * 2 - 1 : room.x * 2 + c;
  const y = side === Side.N ? room.y * 2 : side === Side.S ? (room.y + room.l) * 2 - 1 : room.y * 2 + c;
  return y * SUBS + x;
}

/** Small thing on a free bit of floor, by taste near walls and away from the doors. */
export function litter(
  s: Space,
  kind: string,
  variant = 0,
  half = 5,
  like?: (x: number, y: number) => number,
): number {
  const { room, rng } = s;
  let best = -1;
  let bx = 0;
  let by = 0;
  for (let k = 0; k < 26; k++) {
    const x = room.x * 16 + 5 + half + rng.int(Math.max(1, room.w * 16 - 10 - half * 2));
    const y = room.y * 16 + 5 + half + rng.int(Math.max(1, room.l * 16 - 10 - half * 2));
    if (!s.clear(x - half, y - half, x + half, y + half, false)) continue;
    const edge = Math.min(x - room.x * 16, y - room.y * 16, (room.x + room.w) * 16 - x, (room.y + room.l) * 16 - y);
    let score = 40 - edge + rng.float() * 12 + Math.min(30, s.fromDoor(x, y)) * 0.6;
    if (like) score += like(x, y);
    if (score > best) {
      best = score;
      bx = x;
      by = y;
    }
  }
  if (best < 0) return -1;
  s.occupy(bx - half + 1, by - half + 1, bx + half - 1, by + half - 1);
  return s.drop(kind, bx, by, rng.int(4) as SideId, variant);
}

/** Flat rug, kept inside the walls. */
export function spread(
  s: Space,
  kind: 'rug' | 'runner',
  x: number,
  y: number,
  along: boolean,
  variant: number,
): number {
  const { room } = s;
  const [w, l] = kind === 'rug' ? [44, 28] : [40, 14];
  const hx = (along ? w : l) / 2 + 4;
  const hy = (along ? l : w) / 2 + 4;
  if (hx * 2 > room.w * 16 || hy * 2 > room.l * 16) return -1;
  const px = Math.max(room.x * 16 + hx, Math.min((room.x + room.w) * 16 - hx, x));
  const py = Math.max(room.y * 16 + hy, Math.min((room.y + room.l) * 16 - hy, y));
  // Sofas and tables stand on a rug, but nothing stands on a runner.
  const [rx, ry] = [hx - 8, hy - 8];
  if (kind === 'runner' && !s.clear(px - rx, py - ry, px + rx, py + ry, false)) return -1;
  return s.drop(kind, px, py, along ? 0 : 1, variant);
}

/**
 * Puts big things into the emptiest parts of a hall until nothing lies further than `apart` pixels from
 * the next piece. Bays and doors stay free by themselves.
 */
export function fill(
  s: Space,
  things: readonly (readonly [kind: string, variant: number])[],
  apart: number,
  most: number,
): number {
  const { room, w, rng } = s;
  // Middles of all tiles that are not at the wall, with the squared distance to the closest piece.
  const cols = room.w - 2;
  const rows = room.l - 2;
  if (cols < 1 || rows < 1) return 0;
  const far = new Float64Array(cols * rows).fill(1e9);
  const near = (px: number, py: number): void => {
    for (let i = 0; i < far.length; i++) {
      const dx = (room.x + 1 + (i % cols)) * 16 + 8 - px;
      const dy = (room.y + 1 + Math.floor(i / cols)) * 16 + 8 - py;
      far[i] = Math.min(far[i], dx * dx + dy * dy);
    }
  };
  for (let y = room.y * 2; y < (room.y + room.l) * 2; y++)
    for (let x = room.x * 2; x < (room.x + room.w) * 2; x++)
      if (w.solid[y * SUBS + x] !== 0) near(x * 8 + 4, y * 8 + 4);
  let done = 0;
  for (let k = 0; k < most; k++) {
    const list: { x: number; y: number; far: number }[] = [];
    for (let i = 0; i < far.length; i++)
      if (far[i] > apart * apart)
        list.push({
          x: (room.x + 1 + (i % cols)) * 16 + 8,
          y: (room.y + 1 + Math.floor(i / cols)) * 16 + 8,
          far: Math.min(far[i], 70 * 70) + rng.float() * 500,
        });
    list.sort((a, z) => z.far - a.far);
    const [kind, variant] = things[k % things.length];
    let put = false;
    for (const p of list.slice(0, 6)) {
      const rot = rng.int(2) as SideId;
      const [hx, hy] = s.half(kind, rot);
      const x = room.x * 16 + Math.round((p.x - hx - room.x * 16) / 16) * 16 + hx;
      const y = room.y * 16 + Math.round((p.y - hy - room.y * 16) / 16) * 16 + hy;
      if (s.tryAt(kind, x, y, rot, variant) < 0) continue;
      for (let q = -1; q < 2; q++) near(x + (rot === 0 ? q * hx * 0.7 : 0), y + (rot === 0 ? 0 : q * hy * 0.7));
      put = true;
      done++;
      break;
    }
    if (!put && list.length === 0) break;
  }
  return done;
}

/** Things at the outer door: coats, a rack, the shoes that were taken off. */
export function doorway(s: Space, variant: number): void {
  const door = s.doors.find(d => s.outer(d.side));
  if (!door) return;
  const px = (s.room.x + door.x) * 16 + 8;
  const py = (s.room.y + door.y) * 16 + 8;
  const close = (p: Place): number => -Math.abs(p.x - px) / 12 - Math.abs(p.y - py) / 12;
  if (s.area > 8) s.wall('coatRack', { variant, like: close });
  if (s.area > 15 && s.rng.chance(0.7)) s.wall('shoeRack', { variant, like: close });
  const out = door.side;
  const dx = out === Side.E ? 3 : out === Side.W ? -3 : 0;
  const dy = out === Side.S ? 3 : out === Side.N ? -3 : 0;
  // Beside the way in, not on it.
  const turn = ((out + 1) % 4) as SideId;
  for (const k of s.rng.shuffle([-1, 1])) {
    const x = px + dx + (dy !== 0 ? k * 13 : 0);
    const y = py + dy + (dx !== 0 ? k * 13 : 0);
    if (floor(s, 'shoes', x, y, turn, variant, 4) >= 0) return;
  }
}
