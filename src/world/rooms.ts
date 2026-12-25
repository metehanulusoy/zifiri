import type { Rng } from '../core/rng.ts';
import type { ContainerKind } from '../data/loot-def.ts';
import { PROPS, type PropDef } from '../data/props.ts';
import { Ground, MAP, type Building, type Room, type World } from './grid.ts';
import { connect, type Links } from './rooms/doors.ts';
import { firehouse } from './rooms/firehouse.ts';
import { furnishRoom, supply } from './rooms/furnish.ts';
import { household, type Home } from './rooms/home.ts';
import { planRooms } from './rooms/plan.ts';
import { programFor, type Program } from './rooms/programs.ts';
import { behindLock, finishScene, pickScene, remember } from './rooms/scenes.ts';
import { openShell, type Cell, type Shell } from './rooms/shell.ts';
import { Space } from './rooms/space.ts';

export { storyScenes } from './rooms/scenes.ts';
export { bookSpots, findProp, isOpenRoom, lootOf, noteSpots, restHeight } from './rooms/spots.ts';

const defs = PROPS as Record<string, PropDef | undefined>;

/**
 * Splits a finished shell into rooms and furnishes them: inner walls, doors, floors, furniture, small
 * scenes and the places where the dead may stand. The outer walls are left as they are.
 */
export function furnishBuilding(w: World, b: Building, rng: Rng): void {
  const shell = openShell(w, b);
  const program = programFor(b, rng, w.plan);
  const { cells, links } = firehouse(shell) ?? divide(shell, program, rng);
  const h = household(b, rng);
  h.scene = pickScene(w, b, rng);
  const rooms = cells.map(c => addRoom(w, b, c, h));
  const spaces = rooms.map((r, i) => new Space(w, b, r, cells[i].role, rng));

  spaces.forEach((s, i) => {
    furnishRoom(s, h);
    if (i === links.locked) behindLock(h, s, links, i);
  });
  finishScene(h, spaces);
  if (h.told !== '') remember(w, b, h.told);

  const open = spaces.filter((_, i) => i !== links.locked);
  for (const kind of program.need) if (!holds(w, open, kind)) supply(open, kind);
  if (!open.some(s => s.placed.some(i => defs[w.props[i].kind]?.loot !== undefined))) supply(open, 'backpack');
  if (links.locked >= 0) supply([spaces[links.locked]], 'crate');
  if (b.kind !== 'station') for (const s of spaces) nests(s);
}

function divide(shell: Shell, program: Program, rng: Rng): { cells: Cell[]; links: Links } {
  const cells = planRooms(shell, program, rng);
  return { cells, links: connect(shell, cells, rng, shell.b.kind !== 'station') };
}

function holds(w: World, spaces: readonly Space[], loot: ContainerKind): boolean {
  return spaces.some(s => s.placed.some(i => defs[w.props[i].kind]?.loot === loot && w.props[i].z === 0));
}

function addRoom(w: World, b: Building, c: Cell, h: Home): Room {
  const r: Room = {
    id: w.rooms.length + 1,
    building: b.id,
    kind: c.kind,
    x: b.x + c.x,
    y: b.y + c.y,
    w: c.w,
    l: c.l,
  };
  w.rooms.push(r);
  const ground = floorFor(w.ground[r.y * MAP + r.x], c, h);
  for (let y = r.y; y < r.y + r.l; y++)
    for (let x = r.x; x < r.x + r.w; x++) {
      const i = y * MAP + x;
      w.room[i] = r.id;
      w.ground[i] = ground;
    }
  return r;
}

/** Floor of a room. The big room at the street keeps what the builder laid. */
function floorFor(base: number, c: Cell, h: Home): number {
  const home = h.b.kind === 'house' || h.b.kind === 'cabin' || h.b.kind === 'hotel';
  switch (c.kind) {
    case 'bathroom':
      return Ground.Tiles;
    case 'kitchen':
      return home && h.rustic ? Ground.Plank : Ground.Tiles;
    case 'bedroom':
      if (c.role === 'bunks') return base;
      return home && !h.rustic && h.rug > 1 ? Ground.Carpet : h.rustic ? Ground.Plank : Ground.Wood;
    case 'living':
      return h.rustic ? Ground.Plank : Ground.Wood;
    case 'storage':
      return c.role === 'shed' ? base : home || c.role === 'archive' ? Ground.Plank : Ground.Concrete;
    case 'classroom':
      return Ground.Plank;
    case 'office':
      return c.role === 'manager' ? Ground.Carpet : c.role === 'doctor' ? Ground.Lino : Ground.Wood;
    case 'patient':
    case 'ward':
    case 'pharmacy':
      return base === Ground.Tiles ? base : Ground.Lino;
    case 'workshop':
      return c.role === 'sewing'
        ? Ground.Wood
        : c.role === 'mill'
          ? Ground.Plank
          : c.role === 'lab' || c.role === 'control' || c.role === 'teaLab'
            ? Ground.Tiles
            : Ground.Concrete;
    case 'garage':
      return Ground.Concrete;
    default:
      return base;
  }
}

/** Free places where somebody may stand or sleep: two or three in a larger room. */
function nests(s: Space): void {
  const { room, rng, w, b } = s;
  const n = s.area >= 26 ? 3 : s.area >= 12 ? 2 : s.area >= 8 && rng.chance(0.4) ? 1 : 0;
  if (n === 0) return;
  s.ways.survey();
  const list: { x: number; y: number; score: number }[] = [];
  for (let ty = 0; ty < room.l; ty++)
    for (let tx = 0; tx < room.w; tx++) {
      if (!s.ways.reached(tx, ty) || s.keep[ty * room.w + tx] !== 0) continue;
      const x = (room.x + tx) * 16 + 8;
      const y = (room.y + ty) * 16 + 8;
      list.push({ x, y, score: Math.min(60, s.fromDoor(x, y)) + rng.float() * 40 });
    }
  list.sort((p, q) => q.score - p.score);
  const taken: { x: number; y: number }[] = [];
  for (const p of list) {
    if (taken.length === n) return;
    if (taken.some(q => Math.abs(p.x - q.x) + Math.abs(p.y - q.y) < 40)) continue;
    taken.push(p);
    w.spots.push({
      kind: 'nest',
      x: p.x,
      y: p.y,
      region: b.region,
      building: b.id,
      n: 0,
      angle: rng.int(8) * 0.785,
    });
  }
}
