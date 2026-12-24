import { Edge, Side, type SideId } from '../grid.ts';
import { chairs, floor, hang, litter } from './arrange.ts';
import { join, type Link, type Links } from './doors.ts';
import type { Furnish } from './home.ts';
import { Gap, type Cell, type Shell } from './shell.ts';
import type { Space } from './space.ts';

/**
 * The fire station is where every game begins: the player wakes in the crew room, opens one door, and
 * somebody is standing at the dark end of the bay. The plan is read from the shell. The crew sleeps at
 * the end of the house that has a window and no door, and every way out leads through the bay.
 */
export function firehouse(shell: Shell): { cells: Cell[]; links: Links } | null {
  const { b, gaps } = shell;
  if (b.kind !== 'station' || b.l < 8 || b.l > 11) return null;
  let first = b.w;
  let last = -1;
  for (const side of [Side.N, Side.S])
    for (let i = 0; i < b.w; i++) {
      if (gaps[side][i] < Gap.Door) continue;
      first = Math.min(first, i);
      last = Math.max(last, i);
    }
  const east = b.w - 1 - last >= first;
  const wide = east ? b.w - 1 - last : first;
  const pane = gaps[east ? Side.E : Side.W];
  // The kitchen takes the four rows in the north, so the window has to be further down.
  if (wide < 4 || wide > 6 || b.w - wide < 8 || pane.some((g, i) => g >= Gap.Door || (g > 0 && i < 4))) return null;

  const x = east ? b.w - wide : 0;
  const cells: Cell[] = [
    { kind: 'bedroom', role: 'crewRoom', x, y: 4, w: wide, l: b.l - 4, open: false },
    { kind: 'kitchen', role: 'crewKitchen', x, y: 0, w: wide, l: 4, open: false },
    { kind: 'garage', role: 'engineBay', x: east ? 0 : wide, y: 0, w: b.w - wide, l: b.l, open: false },
  ];
  // Both inner doors meet in the corner of the crew room, half way between the two ways out.
  const inner = east ? x : wide - 1;
  const list: Link[] = [
    { a: 0, b: 2, x: inner, y: 4, side: east ? Side.W : Side.E, kind: Edge.Door },
    { a: 0, b: 1, x: inner + (east ? 1 : -1), y: 4, side: Side.N, kind: Edge.DoorOpen },
  ];
  join(shell, cells, list);
  return { cells, links: { list, locked: -1 } };
}

const isWest = (s: Space): boolean => s.room.x === s.b.x;
/** The end wall of the house, and the wall between the bay and the crew. */
const endWall = (s: Space): SideId => (isWest(s) ? Side.W : Side.E);
const midWall = (s: Space): SideId => (isWest(s) ? Side.E : Side.W);

/** Point of the room, in tiles from its northern corner at the end wall. */
function spot(s: Space, u: number, v: number): { x: number; y: number } {
  const { room } = s;
  return { x: (isWest(s) ? room.x + u : room.x + room.w - u) * 16, y: (room.y + v) * 16 };
}

/** Pulls whatever has a free choice towards such a point. */
function pull(s: Space, u: number, v: number): (p: { x: number; y: number }) => number {
  const t = spot(s, u, v);
  return p => -(Math.abs(p.x - t.x) + Math.abs(p.y - t.y)) / 2;
}

/** Two bunks and a locker. The bed of the player fits beside the door, clear of all walls but one. */
const crewRoom: Furnish = s => {
  const { l, w } = s.room;
  s.wall('bunk', { side: endWall(s), variant: 1, like: pull(s, 1, l - 0.5) });
  s.wall('bunk', { side: endWall(s), variant: 2, like: pull(s, 1, 0.5) });
  s.wall('nightstand', { side: midWall(s), variant: 1, like: pull(s, w - 0.5, 1.25) });
  s.wall('footlocker', { side: midWall(s), like: pull(s, w - 0.25, l - 0.5) });
  // Jackets fill what is left of the kitchen wall between the door and the bunk.
  for (let k = 4; k < w; k++) s.wall('coatRack', { side: Side.N, variant: 1, like: pull(s, k - 1.5, 0.25) });
  const mat = spot(s, 1.55, 2.6);
  s.drop('runner', mat.x, mat.y, 0, 0);
  const boots = spot(s, 1.5, 3.7);
  floor(s, 'shoes', boots.x, boots.y, 1, 2, 4);
  hang(s, 'calendar', 11, 14, 1, { like: pull(s, 0, 2.5) });
  hang(s, 'picture', 14, 12, 1, { like: pull(s, 0, 3.5) });
};

/** The table was laid for four when the siren went. One chair still lies where it fell. */
const crewKitchen: Furnish = s => {
  ['fridge', 'kitchenSink', 'stove', 'kitchenUnit'].forEach((kind, i) =>
    s.wall(kind, { side: endWall(s), variant: i & 1, like: pull(s, 0.5, i + 0.5) }),
  );
  const t = s.open('longTable', 0, { variant: 1, like: pull(s, s.room.w - 1.5, 1.25) });
  if (t >= 0) chairs(s, t, { variant: 2, fallen: true, only: [0, 2] });
  hang(s, 'noticeBoard', 26, 16, 1, { like: pull(s, s.room.w - 1, 0) });
  hang(s, 'clockWall', 11, 11, 2, { like: pull(s, 1.5, 0) });
  litter(s, 'bucket', 0, 5);
};

/** Tools and gear along the walls, both lanes free: one of them belongs to the pick-up. */
const engineBay: Furnish = s => {
  const row: [string, number, number][] = [
    ['toolBench', 2, 0],
    ['toolChest', 3.5, 0],
    ['gearRack', 5, 1],
    ['rack', 7, 2],
  ];
  for (const [kind, u, variant] of row) s.wall(kind, { side: Side.N, variant, like: pull(s, u, 0.5) });
  const side: [string, number, number][] = [
    ['cartons', 2.5, 1],
    ['gasBottles', 3.5, 0],
    ['tyres', 4.5, 0],
    ['barrel', 5.25, 0],
  ];
  for (const [kind, v, variant] of side) s.wall(kind, { side: endWall(s), variant, like: pull(s, 0.5, v) });
  const u = s.room.w - 0.5;
  s.wall('hoses', { side: midWall(s), variant: 0, like: pull(s, u, 1.5) });
  s.wall('hoses', { side: midWall(s), variant: 2, like: pull(s, u, 2.5) });
  s.wall('shoeRack', { side: midWall(s), variant: 0, like: pull(s, u, 5.5) });
  const hose = spot(s, 2.6, 5);
  s.drop('hoseLine', hose.x, hose.y, 1, 0);
  hang(s, 'fireBox', 16, 17, 0, { like: pull(s, 8.8, 0) });
  hang(s, 'clockWall', 11, 11, 2, { like: pull(s, 3.5, 0) });
  for (const [kind, a, b, rot, variant, half] of [
    ['bucket', 6.4, 1.6, 0, 1, 5],
    ['hammer', 2.2, 1.7, 1, 0, 6],
    ['papers', 4.4, 3, 0, 0, 7],
  ] as const) {
    const p = spot(s, a, b);
    floor(s, kind, p.x, p.y, rot, variant, half);
  }
};

export const FIREHOUSE: Record<string, Furnish> = { crewRoom, crewKitchen, engineBay };
