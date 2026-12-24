import { SUBS, type Room, type World } from '../grid.ts';

/** How far the player reaches from the middle of a tile, a little less than in the game. */
const REACH = 26;

/** The tiles of a room without any furniture on them and what can be walked to over them. */
export class Ways {
  private readonly w: World;
  private readonly room: Room;
  /** Tiles in front of openings, where every way begins and ends. */
  private readonly keep: Uint8Array;
  private readonly seen: Uint8Array;
  private readonly queue: Int16Array;
  /** Points that have to stay in reach, containers above all. */
  private readonly goals: { x: number; y: number }[] = [];

  constructor(w: World, room: Room, keep: Uint8Array) {
    this.w = w;
    this.room = room;
    this.keep = keep;
    this.seen = new Uint8Array(keep.length);
    this.queue = new Int16Array(keep.length);
  }

  /** A tile nobody has put anything solid on. */
  private bare(tx: number, ty: number): boolean {
    const q = (this.room.y + ty) * 2 * SUBS + (this.room.x + tx) * 2;
    const { solid } = this.w;
    return solid[q] === 0 && solid[q + 1] === 0 && solid[q + SUBS] === 0 && solid[q + SUBS + 1] === 0;
  }

  /** Walks over the bare tiles from the first door. Returns how many it could not reach. */
  survey(): number {
    const { room, seen, queue, keep } = this;
    seen.fill(0);
    let from = keep.indexOf(1);
    if (from < 0 || !this.bare(from % room.w, Math.floor(from / room.w))) {
      from = -1;
      for (let i = 0; i < seen.length && from < 0; i++) if (this.bare(i % room.w, Math.floor(i / room.w))) from = i;
      if (from < 0) return seen.length;
    }
    let head = 0;
    let tail = 0;
    seen[from] = 1;
    queue[tail++] = from;
    while (head < tail) {
      const i = queue[head++];
      const x = i % room.w;
      const y = (i - x) / room.w;
      if (x > 0) tail = this.step(i - 1, x - 1, y, tail);
      if (x < room.w - 1) tail = this.step(i + 1, x + 1, y, tail);
      if (y > 0) tail = this.step(i - room.w, x, y - 1, tail);
      if (y < room.l - 1) tail = this.step(i + room.w, x, y + 1, tail);
    }
    let lost = 0;
    for (let i = 0; i < seen.length; i++)
      if (seen[i] === 0 && this.bare(i % room.w, Math.floor(i / room.w))) lost += keep[i] !== 0 ? 99 : 1;
    return lost;
  }

  private step(i: number, x: number, y: number, tail: number): number {
    if (this.seen[i] !== 0 || !this.bare(x, y)) return tail;
    this.seen[i] = 1;
    this.queue[tail] = i;
    return tail + 1;
  }

  /** Was this tile reached by the last survey? */
  reached(tx: number, ty: number): boolean {
    return this.seen[ty * this.room.w + tx] === 1;
  }

  /** After a survey: can somebody in the middle of a reached tile touch this point? */
  touched(x: number, y: number): boolean {
    const { room, seen } = this;
    for (let i = 0; i < seen.length; i++) {
      if (seen[i] === 0) continue;
      const dx = (room.x + (i % room.w)) * 16 + 8 - x;
      const dy = (room.y + Math.floor(i / room.w)) * 16 + 8 - y;
      if (dx * dx + dy * dy <= REACH * REACH) return true;
    }
    return false;
  }

  /** From now on nothing may be placed that puts this point out of reach. */
  guard(x: number, y: number): void {
    this.goals.push({ x, y });
  }

  /** After a survey: are all guarded points still in reach? */
  kept(): boolean {
    return this.goals.every(g => this.touched(g.x, g.y));
  }
}
