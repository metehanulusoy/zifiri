import { dist, PI } from '../../core/dmath.ts';
import type { RegionKey } from '../../data/regions.ts';
import type { ContainerKind } from '../../data/loot-def.ts';
import { Edge, MAP, setEdge, Side, TILE, type Building, type SideId, type Spot } from '../grid.ts';
import { bookSpots, findProp, noteSpots } from '../rooms.ts';
import { beforeProp, insideOf, isGood, isOutside, mark, nearest, type Marks } from './marks.ts';
import { addSpot, propDef, regionId } from './site.ts';
import { STATION } from './station.ts';

/** Everything the story and the tasks look for by name. */
export function markStory(m: Marks): void {
  home(m);
  people(m);
  samples(m);
  lab(m);
  notes(m);
  books(m);
  safe(m);
}

/** A building by name. The fallback keeps a game playable that would otherwise not start. */
const must = (m: Marks, name: string): Building => m.s.named.get(name) ?? m.s.w.buildings[0];

/** Beds, tools and the first dead man of the fire station. */
function home(m: Marks): void {
  const { s } = m;
  const { w } = s;
  const b = must(m, 'station');
  const rooms = w.rooms.filter(r => r.building === b.id);
  const bay = rooms.find(r => r.kind === 'garage') ?? rooms[0];
  const bunk =
    rooms.find(r => r.kind === 'bedroom') ??
    [...rooms].filter(r => r !== bay && r.kind !== 'bathroom').sort((p, q) => q.w * q.l - p.w * p.l)[0] ??
    bay;
  const within = (id: number): number[] => insideOf(m, b).filter(i => w.room[i] === id);

  // The bed stands in a corner, the player wakes beside it, the chest is against another wall.
  const corners = (i: number): number =>
    [w.edgeN[i], w.edgeN[i + MAP], w.edgeW[i], w.edgeW[i + 1]].filter(e => e === Edge.Wall || e === Edge.Partition)
      .length;
  const quiet = within(bunk.id).sort((p, q) => corners(q) - corners(p) || p - q);
  const bed = quiet[0] ?? within(bay.id)[0];
  const gap = (p: number, q: number): number =>
    Math.abs((p % MAP) - (q % MAP)) + Math.abs(Math.floor(p / MAP) - Math.floor(q / MAP));
  const rest = quiet.filter(i => i !== bed);
  const start = [...rest].sort((p, q) => gap(p, bed) - gap(q, bed) || p - q)[0] ?? bed;
  const chest = rest
    .filter(i => i !== start && gap(i, start) > 1)
    .sort((p, q) => corners(q) - corners(p) || gap(q, bed) - gap(p, bed))[0];
  mark(m, 'bunk', bed);
  mark(m, 'start', start, { angle: PI / 2 });
  mark(m, 'chest', chest ?? within(bay.id)[0] ?? start);

  const door = innerDoor(m, bunk.id, bay.id);
  let from = start;
  if (door) {
    setEdge(w, door.x, door.y, door.side, Edge.Door);
    from = door.y * MAP + door.x;
    mark(m, 'door1', from, { n: edgeKey(door.x, door.y, door.side) });
  }
  const dark = within(bay.id).sort((p, q) => gap(q, from) - gap(p, from) || p - q)[0];
  mark(m, 'firstZombie', dark ?? start);

  addSpot(s, 'brokenWindow', b.x + b.w - 1, b.y + 5, { n: edgeKey(b.x + b.w - 1, b.y + 5, Side.E) });
  addSpot(s, 'truck', STATION.x + 6, STATION.y + 6, { angle: PI / 2 });
  mark(m, 'generator', nearest(m, 139.5, 126.5, 4, isOutsideGood), { angle: PI / 2 });
  mark(m, 'projector', nearest(m, 132.5, 132.5, 4, isOutsideGood), { angle: PI / 2 });
}

const isOutsideGood = (m: Marks, x: number, y: number): boolean => isGood(m, x, y) && isOutside(m, x, y);

/** Edge key as sim/gridmap.ts counts it: north edges first, then west edges. */
export function edgeKey(x: number, y: number, side: SideId): number {
  if (side === Side.N) return y * MAP + x;
  if (side === Side.S) return (y + 1) * MAP + x;
  return MAP * MAP + y * MAP + (side === Side.W ? x : x + 1);
}

/** Door between two rooms, seen from the first; any other way out of the first room if they do not touch. */
function innerDoor(m: Marks, a: number, b: number): { x: number; y: number; side: SideId } | null {
  const { w } = m.s;
  let spare: { x: number; y: number; side: SideId } | null = null;
  for (let i = MAP; i < MAP * (MAP - 1); i++) {
    if (w.room[i] !== a) continue;
    const x = i % MAP;
    const y = (i - x) / MAP;
    for (const [side, j, e] of [
      [Side.N, i - MAP, w.edgeN[i]],
      [Side.S, i + MAP, w.edgeN[i + MAP]],
      [Side.W, i - 1, w.edgeW[i]],
      [Side.E, i + 1, w.edgeW[i + 1]],
    ] as const) {
      if (w.room[j] === 0 || w.room[j] === a) continue;
      if (e !== Edge.Door && e !== Edge.DoorOpen && e !== Edge.DoorLocked && e !== Edge.DoorBroken) continue;
      if (w.room[j] === b) return { x, y, side };
      spare ??= { x, y, side };
    }
  }
  return spare;
}

/** Six people hold out in the back rooms of the town. */
function people(m: Marks): void {
  for (const [role, name] of [
    ['cook', 'restaurant'],
    ['farmer', 'farm'],
    ['mechanic', 'repair'],
    ['doctor', 'hospital'],
    ['marksman', 'barracks'],
    ['radio', 'towerHut'],
  ] as const) {
    const b = must(m, name);
    const { w } = m.s;
    // Somebody who hides wants walls around, but room enough to be seen and talked to.
    const roomy = insideOf(m, b).filter(i => {
      const x = i % MAP;
      const y = (i - x) / MAP;
      let n = 0;
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ])
        if (isGood(m, x + dx, y + dy)) n++;
      return n > 1;
    });
    const at = roomy[0] ?? insideOf(m, b)[0];
    mark(m, 'person:' + role, at, { angle: PI / 2 });
    // Nobody could sleep with one of them in the room.
    const room = w.room[at];
    w.spots = w.spots.filter(p => p.kind !== 'nest' || room === 0 || w.room[tileOf(p)] !== room);
  }
}

const tileOf = (p: Spot): number => Math.floor(p.y / TILE) * MAP + Math.floor(p.x / TILE);

/** In front of the first cabinet of the wanted kinds, or in the last corner of the building. */
function before(m: Marks, b: Building, kinds: readonly ContainerKind[], skip = 0): number {
  const { w } = m.s;
  for (const kind of kinds)
    for (const k of findProp(w, b.id, kind).slice(skip)) {
      if (w.props[k].z > 0) continue;
      const at = beforeProp(m, w.props[k]);
      if (at >= 0) return at;
    }
  return insideOf(m, b)[0];
}

function samples(m: Marks): void {
  mark(m, 'sample', before(m, must(m, 'hospital'), ['labCabinet', 'hospitalCart', 'medicine']), { n: 1 });
  mark(m, 'sample', before(m, must(m, 'mess'), ['locker', 'weaponRack', 'desk']), { n: 2 });
}

/** The laboratory is still shut; its spots are measured with the door open. */
function lab(m: Marks): void {
  const { w } = m.s;
  const b = must(m, 'lab');
  const door = must(m, 'labDoor');
  const benches = findProp(w, b.id, 'labCabinet').filter(k => w.props[k].z === 0);
  const bench = benches.find(k => w.props[k].kind === 'labBench') ?? benches[0];
  const at = bench === undefined ? insideOf(m, b)[0] : beforeProp(m, w.props[bench]);
  mark(m, 'lab', at < 0 ? insideOf(m, b)[0] : at);
  const far = benches.map(k => beforeProp(m, w.props[k])).filter(i => i >= 0 && w.room[i] !== w.room[at]);
  mark(m, 'sample', far[0] ?? insideOf(m, b)[0], { n: 3 });
  w.spots.push({
    kind: 'labDoor',
    x: door.x * TILE,
    y: door.y * TILE + TILE / 2,
    region: b.region,
    building: b.id,
    n: edgeKey(door.x, door.y, Side.W),
    angle: PI,
  });
  const mast = w.props.find(p => p.kind === 'radioMast')!;
  mark(m, 'tower', nearest(m, mast.x / TILE, mast.y / TILE + 1.6, 5, isOutsideGood));
}

/** Where each of the twenty notes lies: the numbers belong to places, the seed picks the house. */
const NOTES: readonly (readonly [number, RegionKey, string?])[] = [
  [1, 'station'],
  [2, 'market'],
  [3, 'market'],
  [4, 'market'],
  [5, 'houses'],
  [6, 'houses'],
  [7, 'houses'],
  [8, 'houses'],
  [9, 'houses'],
  [10, 'school'],
  [18, 'forest', 'hydro'],
  [19, 'forest', 'hydro'],
  [11, 'forest'],
  [12, 'forest'],
  [13, 'industry'],
  [14, 'teaFactory'],
  [15, 'hospital'],
  [16, 'checkpoint'],
  [17, 'tower'],
  [20, 'lab'],
];

function notes(m: Marks): void {
  const { w } = m.s;
  const list = noteSpots(w, m.rng);
  const used = new Set<Spot>();
  const houses = new Set<number>();
  for (const [n, key, name] of NOTES) {
    if (n === 14 && w.plan >= 2) {
      mark(m, 'note', atRollers(m), { n });
      continue;
    }
    const region = regionId(key);
    const home = name === undefined ? undefined : must(m, name).id;
    const fits = (p: Spot): boolean =>
      !used.has(p) && p.region === region && (home === undefined || p.building === home) && within(m, p);
    const p = list.find(q => fits(q) && !houses.has(q.building)) ?? list.find(fits);
    if (p) {
      used.add(p);
      houses.add(p.building);
      w.spots.push({ ...p, kind: 'note', n });
      continue;
    }
    // No table in the whole quarter: the sheet lies on the floor of some back room.
    const b = w.buildings.filter(q => (home === undefined ? q.region === region : q.id === home));
    const floor = insideOf(m, m.rng.pick(b));
    mark(m, 'note', floor[n % Math.max(1, floor.length)], { n });
  }
}

/** The board by the rollers warns of the dark room next door, so its sheet has to be found before that one. */
function atRollers(m: Marks): number {
  const { w } = m.s;
  const b = must(m, 'teaFactory');
  const rollers = findProp(w, b.id, 'machine').filter(k => w.props[k].kind === 'teaRoller');
  return rollers.map(k => beforeProp(m, w.props[k])).find(i => i >= 0) ?? insideOf(m, b)[0];
}

/** Paper on furniture counts as within reach when a free tile lies next to it. */
function within(m: Marks, p: Spot): boolean {
  const x = Math.floor(p.x / TILE);
  const y = Math.floor(p.y / TILE);
  const { w } = m.s;
  return (
    nearest(
      m,
      p.x / TILE,
      p.y / TILE,
      1,
      (_m, tx, ty) => isGood(m, tx, ty) && w.room[ty * MAP + tx] === w.room[y * MAP + x],
    ) >= 0
  );
}

function books(m: Marks): void {
  const { w } = m.s;
  const found = bookSpots(w, m.rng);
  const floor = insideOf(m, must(m, 'school'));
  for (let k = 0; k < 3; k++) {
    const p = found[k];
    if (p && within(m, p)) {
      w.spots.push({ ...p, kind: 'book', n: k + 1 });
      continue;
    }
    // Behind a desk nobody could take it, so it has slipped to the floor.
    const taken = w.spots.filter(q => q.kind === 'book').map(tileOf);
    const bare = (_m: Marks, x: number, y: number): boolean =>
      isGood(m, x, y) && w.room[y * MAP + x] === w.room[tileOf(p)] && !taken.includes(y * MAP + x);
    const i = p ? nearest(m, p.x / TILE, p.y / TILE, 4, bare) : -1;
    mark(m, 'book', i < 0 ? floor[k * 7 + 3] : i, { n: k + 1 });
  }
}

/** One of the town's safes belongs to the story. */
function safe(m: Marks): void {
  const { w } = m.s;
  const near = [regionId('market'), regionId('houses')];
  const list: number[] = [];
  const easy: number[] = [];
  w.props.forEach((p, k) => {
    if (propDef(p.kind).loot !== 'safe' || p.z > 0 || !near.includes(w.buildings[p.building - 1]?.region)) return;
    const i = beforeProp(m, p);
    if (i < 0) return;
    list.push(k);
    // Some stand behind a desk; one that can be walked up to is better.
    if (dist((i % MAP) * TILE + 8 - p.x, Math.floor(i / MAP) * TILE + 8 - p.y) < 2 * TILE) easy.push(k);
  });
  if (list.length === 0) return;
  const k = m.rng.pick(easy.length > 0 ? easy : list);
  mark(m, 'safe', beforeProp(m, w.props[k]), { n: k });
}
