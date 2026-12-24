import type { Rng } from '../../core/rng.ts';
import type { ContainerKind } from '../../data/loot-def.ts';
import { PROPS, type PropDef } from '../../data/props.ts';
import { addProp } from '../builder.ts';
import { Edge, edgeOf, MAP, Side, SUBS, type Building, type Room, type SideId, type World } from '../grid.ts';
import { gapOf, isBarredDoor } from './shell.ts';
import { Ways } from './ways.ts';

const defs = PROPS as Record<string, PropDef | undefined>;

/** Somewhere a piece of furniture could stand. */
export interface Place {
  x: number;
  y: number;
  rot: SideId;
  /** Wall it leans on, or -1 in the open. */
  side: number;
  /** Position along that wall in 8 px steps. */
  at: number;
  score: number;
}

export interface Ask {
  variant?: number;
  /** Added to the built-in judgement of a place. */
  like?: (p: Place) => number;
  /** Only this wall. */
  side?: SideId;
  /** Stand this many tiles away from the wall, back turned to it. */
  gap?: number;
  /** Do without the check for free ways, for pieces that must be there. */
  force?: boolean;
}

/** Direction a piece faces, by quarter turn. */
export const FACE_X = [1, 0, -1, 0] as const;
export const FACE_Y = [0, 1, 0, -1] as const;
/** Turn of a piece with its back on a wall: north wall looks south and so on. */
const FROM_WALL: readonly SideId[] = [1, 2, 3, 0];

/**
 * One room while it is being furnished. Whole tiles without any furniture on them form the ways; every
 * piece is only accepted while these stay in one part and every container can be reached from them.
 */
export class Space {
  readonly w: World;
  readonly b: Building;
  readonly room: Room;
  readonly role: string;
  readonly rng: Rng;
  /** Tiles in front of doors, windows and shop panes. Nothing solid may stand there. */
  readonly keep: Uint8Array;
  /** Tiles in front of doors only. */
  readonly doors: { x: number; y: number; side: SideId; kind: number }[] = [];
  /** Cells with a chair or something else on the floor that is not solid. */
  private readonly soft: Uint8Array;
  readonly ways: Ways;
  /** Indices of everything placed, newest last. */
  readonly placed: number[] = [];
  /** What hangs on the walls: side, middle and width in pixels. */
  readonly hung: { side: number; at: number; wide: number }[] = [];

  constructor(w: World, b: Building, room: Room, role: string, rng: Rng) {
    this.w = w;
    this.b = b;
    this.room = room;
    this.role = role;
    this.rng = rng;
    const n = room.w * room.l;
    this.keep = new Uint8Array(n);
    this.soft = new Uint8Array(n * 4);
    this.ways = new Ways(w, room, this.keep);
    this.markOpenings();
  }

  private markOpenings(): void {
    const { room, keep, doors } = this;
    for (const side of [0, 1, 2, 3] as const) {
      const n = this.lengthOf(side);
      for (let i = 0; i < n; i++) {
        const kind = this.edge(side, i);
        if (kind === Edge.Wall || kind === Edge.Partition) continue;
        const x = side === Side.E ? room.w - 1 : side === Side.W ? 0 : i;
        const y = side === Side.S ? room.l - 1 : side === Side.N ? 0 : i;
        keep[y * room.w + x] = 1;
        const g = gapOf(kind);
        if (g >= 3 || this.barred(side, i)) doors.push({ x, y, side, kind });
        // Behind a garage door there is a bay; where vehicles live it takes a whole one.
        if (g === 4)
          for (let k = 1; k < (room.kind === 'garage' ? 3 : 2); k++) {
            const px = x + (side === Side.E ? -k : side === Side.W ? k : 0);
            const py = y + (side === Side.S ? -k : side === Side.N ? k : 0);
            if (px >= 0 && py >= 0 && px < room.w && py < room.l) keep[py * room.w + px] = 1;
          }
      }
    }
  }

  private barred(side: SideId, at: number): boolean {
    const { w, b, room } = this;
    return this.outer(side) && isBarredDoor(w, b, side, at + (side & 1 ? room.y - b.y : room.x - b.x));
  }

  get area(): number {
    return this.room.w * this.room.l;
  }

  get short(): number {
    return Math.min(this.room.w, this.room.l);
  }

  get long(): number {
    return Math.max(this.room.w, this.room.l);
  }

  get cx(): number {
    return (this.room.x + this.room.w / 2) * 16;
  }

  get cy(): number {
    return (this.room.y + this.room.l / 2) * 16;
  }

  lengthOf(side: number): number {
    return side === Side.N || side === Side.S ? this.room.w : this.room.l;
  }

  /** What stands on the border of the room, by side and tile offset. */
  edge(side: SideId, at: number): number {
    const { room, w } = this;
    const x = side === Side.E ? room.x + room.w - 1 : side === Side.W ? room.x : room.x + at;
    const y = side === Side.S ? room.y + room.l - 1 : side === Side.N ? room.y : room.y + at;
    return edgeOf(w, x, y, side);
  }

  /** Is this side the outer wall of the house? Only that is high enough to hang things on. */
  outer(side: SideId): boolean {
    const { room, b } = this;
    if (side === Side.N) return room.y === b.y;
    if (side === Side.S) return room.y + room.l === b.y + b.l;
    if (side === Side.W) return room.x === b.x;
    return room.x + room.w === b.x + b.w;
  }

  /** Free of furniture, chairs included; the rectangle is in pixels. */
  clear(x0: number, y0: number, x1: number, y1: number, strict = true): boolean {
    const { room, w, keep, soft } = this;
    const a = Math.round(x0 / 8);
    const b = Math.round(y0 / 8);
    const c = Math.round(x1 / 8);
    const d = Math.round(y1 / 8);
    const rx = room.x * 2;
    const ry = room.y * 2;
    if (a < rx || b < ry || c > rx + room.w * 2 || d > ry + room.l * 2) return false;
    for (let j = b; j < d; j++)
      for (let i = a; i < c; i++) {
        if (w.solid[j * SUBS + i] !== 0) return false;
        if (soft[(j - ry) * room.w * 2 + i - rx] !== 0) return false;
        if (strict && keep[((j - ry) >> 1) * room.w + ((i - rx) >> 1)] !== 0) return false;
      }
    return true;
  }

  private paint(x0: number, y0: number, x1: number, y1: number, level: number): void {
    for (let j = Math.round(y0 / 8); j < Math.round(y1 / 8); j++)
      this.w.solid.fill(level, j * SUBS + Math.round(x0 / 8), j * SUBS + Math.round(x1 / 8));
  }

  /** Marks cells as taken by something that can be pushed aside. */
  occupy(x0: number, y0: number, x1: number, y1: number): void {
    const { room, soft } = this;
    const rx = room.x * 2;
    const ry = room.y * 2;
    for (let j = Math.max(ry, Math.floor(y0 / 8)); j < Math.min(ry + room.l * 2, Math.ceil(y1 / 8)); j++)
      for (let i = Math.max(rx, Math.floor(x0 / 8)); i < Math.min(rx + room.w * 2, Math.ceil(x1 / 8)); i++)
        soft[(j - ry) * room.w * 2 + i - rx] = 1;
  }

  /** Half sizes of a piece on the map after turning it. */
  half(kind: string, rot: number): [number, number] {
    const f = defs[kind]?.foot ?? [0, 0];
    return rot & 1 ? [f[1] / 2, f[0] / 2] : [f[0] / 2, f[1] / 2];
  }

  /** Tries one place. The piece stays only if everybody can still walk everywhere. */
  tryAt(kind: string, x: number, y: number, rot: SideId, variant: number, force = false): number {
    const def = defs[kind];
    if (!def) return -1;
    const [hx, hy] = this.half(kind, rot);
    if (hx === 0) return this.drop(kind, x, y, rot, variant);
    if (!this.clear(x - hx, y - hy, x + hx, y + hy)) return -1;
    const solid = def.block > 0;
    if (solid) this.paint(x - hx, y - hy, x + hx, y + hy, def.under ? 4 : def.block);
    const lost = this.ways.survey();
    if (lost >= (force ? 99 : 2) || (def.loot !== undefined && !this.ways.touched(x, y)) || !this.ways.kept()) {
      if (solid) this.paint(x - hx, y - hy, x + hx, y + hy, 0);
      return -1;
    }
    if (def.loot !== undefined) this.ways.guard(x, y);
    // One pixel of air at the wall: a back panel flush with it would vanish in every other column.
    const lean = this.leans(x - (FACE_X[rot] * def.foot[0]) / 2, y - (FACE_Y[rot] * def.foot[0]) / 2, rot) ? 1 : 0;
    return this.drop(kind, x + FACE_X[rot] * lean, y + FACE_Y[rot] * lean, rot, variant);
  }

  /** Is this point, the middle of a piece's back, on the border of the room? */
  private leans(x: number, y: number, rot: SideId): boolean {
    const { room } = this;
    return rot & 1
      ? y === room.y * 16 || y === (room.y + room.l) * 16
      : x === room.x * 16 || x === (room.x + room.w) * 16;
  }

  /** Puts something down without asking. */
  drop(kind: string, x: number, y: number, rot: SideId, variant = 0, z = 0): number {
    const i = addProp(this.w, kind, x, y, rot, variant, z);
    this.placed.push(i);
    return i;
  }

  /** Places along the walls (or `gap` tiles in front of them) that a piece would fit in. */
  walls(kind: string, ask: Ask = {}): Place[] {
    const { room, rng } = this;
    const def = defs[kind];
    const out: Place[] = [];
    if (!def) return out;
    const [deep, wide] = def.foot;
    const steps = Math.max(1, Math.round(wide / 8));
    const off = (ask.gap ?? 0) * 16;
    for (const side of [0, 1, 2, 3] as const) {
      if (ask.side !== undefined && ask.side !== side) continue;
      const n = this.lengthOf(side) * 2;
      for (let at = 0; at + steps <= n; at++) {
        let plain = true;
        if (off === 0)
          for (let t = at >> 1; t <= (at + steps - 1) >> 1 && plain; t++) {
            const e = this.edge(side, t);
            plain = e === Edge.Wall || e === Edge.Partition;
          }
        if (!plain) continue;
        const along = at * 8 + wide / 2;
        const depth = off + deep / 2;
        const x =
          side === Side.W
            ? room.x * 16 + depth
            : side === Side.E
              ? (room.x + room.w) * 16 - depth
              : room.x * 16 + along;
        const y =
          side === Side.N
            ? room.y * 16 + depth
            : side === Side.S
              ? (room.y + room.l) * 16 - depth
              : room.y * 16 + along;
        const rot = FROM_WALL[side];
        const [hx, hy] = this.half(kind, rot);
        if (!this.clear(x - hx, y - hy, x + hx, y + hy)) continue;
        // Tall pieces look best on the far walls; whole tiles are kept whole.
        let score = rng.float() * 2.5;
        if (def.block === 2 && off === 0) score += side === Side.N || side === Side.E ? 3 : -2;
        if (at & 1) score -= steps & 1 ? 0.6 : 2.4;
        if (off === 0 && (at === 0 || at + steps === n)) score += 1;
        out.push({ x, y, rot, side, at, score });
      }
    }
    if (ask.like) for (const p of out) p.score += ask.like(p);
    return out.sort((a, z) => z.score - a.score);
  }

  /** Puts a piece against the best wall. Returns its prop index, or -1 when there is no room for it. */
  wall(kind: string, ask: Ask = {}): number {
    const list = this.walls(kind, ask);
    const [, wide] = defs[kind]?.foot ?? [0, 0];
    for (let i = 0; i < Math.min(list.length, 14); i++) {
      const p = list[i];
      if (p.score < -50) break;
      // The wall around the corner is three pixels thick on this side.
      const n = this.lengthOf(p.side) * 2;
      const nudge = wide < 16 || ask.gap ? 0 : p.at === 0 ? 2 : p.at * 8 + wide === n * 8 ? -2 : 0;
      const alongX = p.side === Side.N || p.side === Side.S;
      const at = this.tryAt(kind, p.x, p.y, p.rot, ask.variant ?? 0, ask.force);
      if (at < 0) continue;
      if (nudge !== 0) {
        if (alongX) this.w.props[at].x += nudge;
        else this.w.props[at].y += nudge;
      }
      return at;
    }
    return -1;
  }

  /** Puts a piece into the open, on the 8 px grid, best place first. */
  open(kind: string, rot: SideId, ask: Ask = {}): number {
    const { room, rng } = this;
    const [hx, hy] = this.half(kind, rot);
    const list: Place[] = [];
    for (let y = room.y * 16 + hy; y + hy <= (room.y + room.l) * 16; y += 8)
      for (let x = room.x * 16 + hx; x + hx <= (room.x + room.w) * 16; x += 8) {
        if (!this.clear(x - hx, y - hy, x + hx, y + hy)) continue;
        const whole = (((x - hx) / 8) & 1) + (((y - hy) / 8) & 1);
        const p: Place = { x, y, rot, side: -1, at: 0, score: rng.float() * 2 - whole * 1.5 };
        list.push(p);
      }
    if (ask.like) for (const p of list) p.score += ask.like(p);
    list.sort((a, z) => z.score - a.score);
    for (let i = 0; i < Math.min(list.length, 14); i++) {
      if (list[i].score < -50) break;
      const at = this.tryAt(kind, list[i].x, list[i].y, rot, ask.variant ?? 0, ask.force);
      if (at >= 0) return at;
    }
    return -1;
  }

  /** Distance in pixels from a point to the nearest door of the room. */
  fromDoor(x: number, y: number): number {
    let best = 999;
    for (const d of this.doors) {
      const dx = (this.room.x + d.x) * 16 + 8 - x;
      const dy = (this.room.y + d.y) * 16 + 8 - y;
      best = Math.min(best, Math.sqrt(dx * dx + dy * dy));
    }
    return best;
  }

  has(loot: ContainerKind): boolean {
    return this.placed.some(i => defs[this.w.props[i].kind]?.loot === loot);
  }
}

/** Solid 8 px cells on a map tile. */
export function crowd(w: World, tx: number, ty: number): number {
  const q = ty * 2 * SUBS + tx * 2;
  const { solid } = w;
  return (solid[q] ? 1 : 0) + (solid[q + 1] ? 1 : 0) + (solid[q + SUBS] ? 1 : 0) + (solid[q + SUBS + 1] ? 1 : 0);
}

export function roomAt(w: World, x: number, y: number): Room | undefined {
  const id = w.room[(y >> 4) * MAP + (x >> 4)];
  return id === 0 ? undefined : w.rooms[id - 1];
}
