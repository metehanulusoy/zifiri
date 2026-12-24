import { WALL_PROPS } from '../data/props-room.ts';
import { Edge, EDGE_IS_WALL, MAP, TILE, type Building, type SideId, type World } from '../world/grid.ts';
import { glyphOf } from './font.ts';
import { PROP_MODELS } from './models/props.ts';

/** The upper end of both lines, in pixels above the floor. */
const TOPS = [28, 17];
/** Shorter stretches of bare wall are not worth writing on, longer ones are not filled. */
const FEWEST = 2;
const MOST = 7;
const APART = 8;
const EDGE_ROOM = 2;
/** Things up to this height leave the writing free. */
const LOW = 14;

/** A tile of wall with writing on it. */
interface Plank {
  north: boolean;
  tile: number;
  /** Seen from the room or from the street. */
  inside: boolean;
  /** First column of the writing on it. */
  from: number;
  /** Bit z of a column is set where the chalk has been. */
  marks: readonly number[];
}

/**
 * What is written with chalk on the walls of one house: the names of its dead. They stand beside the door, where
 * everybody passes, and once more in the rooms, on two walls that face each other, so that one of them can be seen
 * whichever way the picture is turned. Outside and inside are never in the picture together.
 */
export class Chalk {
  private readonly planks = new Map<number, Plank>();

  /** Writes the names anew. Returns the middles of all tiles of wall that look different now. */
  write(w: World, b: Building | null, names: readonly string[]): [number, number][] {
    const before = [...this.planks.values()];
    this.planks.clear();
    if (b && names.length > 0) {
      const wall = (side: SideId, inside: boolean): Plank[] => bare(w, b, side, inside);
      const [n, e, s, o] = ([0, 1, 2, 3] as const).map(side => wall(side, true));
      const worth = (p: Plank[], q: Plank[]): number => Math.min(p.length, q.length) * 8 + p.length + q.length;
      const rooms = worth(n, s) >= worth(o, e) ? [n, s] : [o, e];
      const street = ([2, 3, 1, 0] as const)
        .map(side => ({ wall: wall(side, false), rank: front(w, b, side) }))
        .sort((p, q) => q.rank + q.wall.length - p.rank - p.wall.length)
        .find(q => width(names[names.length - 1]) + EDGE_ROOM <= q.wall.length * TILE);
      for (const list of [...rooms, street?.wall ?? []]) {
        const marks = lettering(names, list.length * TILE);
        for (const p of list)
          if (p.from < marks.length) this.planks.set(key(p.north, p.tile, p.inside), { ...p, marks });
      }
    }
    return [...before, ...this.planks.values()].map(p => {
      const x = (p.tile % MAP) * TILE;
      const y = Math.floor(p.tile / MAP) * TILE;
      return p.north ? [x + TILE / 2, y] : [x, y + TILE / 2];
    });
  }

  /** The writing on one face of a tile of wall, null where there is none. `s` runs from left to right, `z` upwards. */
  on(north: boolean, tile: number, inside: boolean): ((s: number, z: number) => boolean) | null {
    const p = this.planks.get(key(north, tile, inside));
    if (!p) return null;
    return (s, z) => s >= 0 && s < TILE && (((p.marks[p.from + Math.floor(s)] ?? 0) >> z) & 1) === 1;
  }
}

const key = (north: boolean, tile: number, inside: boolean): number =>
  tile * 4 + (north ? 2 : 0) + (inside ? 1 : 0);

/** Tiles of the edges on one side of a house from north to south or west to east, and of the floor beside them. */
function along(b: Building, side: SideId, inside: boolean): { edge: number; floor: number }[] {
  const flat = side === 0 || side === 2;
  const far = side === 1 || side === 2;
  // The edge belongs to the tile south or east of it: outside of the house on its far sides.
  const step = far === inside ? -1 : 0;
  return Array.from({ length: flat ? b.w : b.l }, (_, k) => {
    const x = flat ? b.x + k : b.x + (far ? b.w : 0);
    const y = flat ? b.y + (far ? b.l : 0) : b.y + k;
    const there = far || inside ? step : -1;
    return { edge: y * MAP + x, floor: flat ? (y + there) * MAP + x : y * MAP + x + there };
  });
}

/** The longest stretch of wall with nothing in it, on it or in front of it, from left to right as it is seen. */
function bare(w: World, b: Building, side: SideId, inside: boolean): Plank[] {
  const north = side === 0 || side === 2;
  const list = north ? w.edgeN : w.edgeW;
  const taken = covered(w, b);
  const tiles = along(b, side, inside);
  // From the street left and right change places.
  if ((side === 2 || side === 3) === inside) tiles.reverse();
  let best: number[] = [];
  let run: number[] = [];
  tiles.forEach(({ edge, floor }, k) => {
    const free = list[edge] === Edge.Wall && !taken.has(floor);
    if (!free || (k > 0 && parted(w, floor, tiles[k - 1].floor))) run = [];
    if (!free) return;
    run.push(edge);
    if (run.length > best.length && run.length <= MOST) best = [...run];
  });
  return best.length < FEWEST ? [] : best.map((tile, i) => ({ north, tile, inside, from: i * TILE, marks: [] }));
}

/** People come and go where the sign hangs and where there is a door. */
function front(w: World, b: Building, side: SideId): number {
  const list = side === 0 || side === 2 ? w.edgeN : w.edgeW;
  const door = along(b, side, true).some(({ edge }) => DOORS.has(list[edge]));
  return (door ? 10 : 0) + (b.signs.some(q => q.side === side) ? 20 : 0);
}
const DOORS: ReadonlySet<number> = new Set([Edge.Door, Edge.DoorOpen, Edge.DoorLocked, Edge.DoorBroken]);

/** Tiles in and around a house where something hangs on the wall, or stands there and is too high to read over. */
function covered(w: World, b: Building): Set<number> {
  const out = new Set<number>();
  for (const p of w.props) {
    const [x, y] = [p.x / TILE, p.y / TILE];
    if (x < b.x - 2 || y < b.y - 2 || x > b.x + b.w + 2 || y > b.y + b.l + 2 || p.z >= b.height) continue;
    const vox = PROP_MODELS[p.kind]?.(p.variant);
    if (!vox || (vox.h <= LOW && !WALL_PROPS.has(p.kind))) continue;
    const [rx, ry] = p.rot % 2 === 0 ? [vox.w / 2, vox.l / 2] : [vox.l / 2, vox.w / 2];
    for (let ty = Math.floor((p.y - ry + 1) / TILE); ty <= Math.floor((p.y + ry - 1) / TILE); ty++)
      for (let tx = Math.floor((p.x - rx + 1) / TILE); tx <= Math.floor((p.x + rx - 1) / TILE); tx++)
        out.add(ty * MAP + tx);
  }
  return out;
}

/** Is there a wall between two tiles that lie side by side? */
function parted(w: World, a: number, b: number): boolean {
  const list = Math.abs(a - b) === 1 ? w.edgeW : w.edgeN;
  return EDGE_IS_WALL[list[Math.max(a, b)]] === 1;
}

const width = (name: string): number => [...name].reduce((a, ch) => a + glyphOf(ch).w + 1, 0);

/** Two lines of names, the latest ones when there is no room for all. */
function lettering(names: readonly string[], room: number): number[] {
  const out: number[] = [];
  const ends = [EDGE_ROOM, EDGE_ROOM];
  const fits: [string, number, number][] = [];
  for (const name of [...names].reverse()) {
    const wide = width(name);
    const line = ends[0] <= ends[1] ? 0 : 1;
    if (ends[line] + wide > room) continue;
    fits.push([name, line, ends[line]]);
    ends[line] += wide + APART;
  }
  for (const [name, line, x] of fits) {
    let at = x;
    for (const ch of name) {
      const g = glyphOf(ch);
      for (let c = 0; c < g.w; c++) {
        let bits = 0;
        for (let r = 0; r < g.rows.length; r++) if ((g.rows[r] >> c) & 1) bits |= 1 << (TOPS[line] - r);
        out[at + c] = (out[at + c] ?? 0) | bits;
      }
      at += g.w + 1;
    }
  }
  return Array.from(out, v => v ?? 0);
}
