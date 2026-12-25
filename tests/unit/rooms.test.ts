import { beforeAll, describe, expect, it } from 'vitest';
import { Rng } from '../../src/core/rng.ts';
import { addBuilding, addProp, type Opening } from '../../src/world/builder.ts';
import {
  createWorld,
  Edge,
  MAP,
  Side,
  SUBS,
  type Building,
  type SideId,
  type World,
} from '../../src/world/grid.ts';
import { bookSpots, findProp, furnishBuilding, noteSpots, restHeight, storyScenes } from '../../src/world/rooms.ts';
import { programFor } from '../../src/world/rooms/programs.ts';
import { generateTown } from '../../src/world/town.ts';
import { build, sizeOf } from '../../src/world/town/shell.ts';
import { openSite } from '../../src/world/town/site.ts';
import { STYLES, type StyleId } from '../../src/world/town/styles.ts';
import { crowd, defs, eachTile, faults, lacks, SIDES } from './rooms-kit.ts';

// prettier-ignore
const KINDS = [
  'station', 'grocery', 'bakery', 'cafe', 'pharmacy', 'hardware', 'tailor', 'butcher', 'greengrocer', 'restaurant',
  'hunting', 'post', 'townhall', 'hotel', 'barber', 'stationer', 'depot', 'house', 'cabin', 'school', 'hospital',
  'teaFactory', 'workshop', 'garage', 'guardhouse', 'barracks', 'towerHut', 'lab', 'mill', 'shed', 'lighthouse',
] as const;

const DOORS = [Edge.Door, Edge.DoorOpen, Edge.DoorLocked, Edge.DoorBroken] as const;
const PANES = [Edge.Window, Edge.Window, Edge.WindowBroken, Edge.Boarded, Edge.Bars, Edge.Shop] as const;

/** Openings anywhere, as long as there is a door: the furnisher has to cope with every front. */
function holes(rng: Rng, w: number, l: number): Opening[] {
  const out: Opening[] = [];
  const free = (side: SideId, at: number): boolean => out.every(o => o.side !== side || o.at !== at);
  const some = (kinds: readonly number[], n: number): void => {
    for (let k = 0; k < n; k++) {
      const side = rng.pick(SIDES);
      const at = rng.int(side & 1 ? l : w);
      if (free(side, at)) out.push({ side, at, kind: rng.pick(kinds) });
    }
  };
  some(DOORS, rng.between(1, 3));
  some(PANES, rng.int(w + 2));
  if (rng.chance(0.3)) some([Edge.Garage], 2);
  return out;
}

/** A world full of random shells of one kind, 4 by 4 to 20 by 14 tiles. */
function estate(kind: string, seed: number, n: number): World {
  const w = createWorld(seed);
  const rng = new Rng(seed, 'estate:' + kind);
  for (let k = 0; k < n; k++) {
    const wide = rng.between(4, 20);
    const long = rng.between(4, 14);
    const x = 2 + (k % 11) * 23;
    const y = 2 + Math.floor(k / 11) * 17;
    addBuilding(w, { kind, region: 1, x, y, w: wide, l: long, wall: 'cream', openings: holes(rng, wide, long) });
  }
  for (const b of w.buildings) furnishBuilding(w, b, new Rng(seed, 'room:' + b.id));
  return w;
}

const text = (w: World): string => JSON.stringify([w.props, w.rooms, w.spots, [...w.edgeN], [...w.edgeW]]);

describe('interiors of random shells', () => {
  it.each(KINDS)('%s: 200 shells without a fault', kind => {
    const list: string[] = [];
    for (const seed of [1, 2]) {
      const w = estate(kind, seed, 100);
      for (const b of w.buildings) list.push(...faults(w, b));
    }
    expect(list).toEqual([]);
  });

  it('leaves two or three places for sleepers in larger rooms, on free floor', () => {
    let large = 0;
    let used = 0;
    for (const kind of ['house', 'grocery', 'depot', 'school'] as const) {
      const w = estate(kind, 4, 40);
      const count = new Map<number, number>();
      for (const s of w.spots) {
        const [x, y] = [Math.floor(s.x / 16), Math.floor(s.y / 16)];
        expect([s.kind, crowd(w, x, y)]).toEqual(['nest', 0]);
        const id = w.room[y * MAP + x];
        count.set(id, (count.get(id) ?? 0) + 1);
      }
      expect(Math.max(...count.values())).toBeLessThanOrEqual(3);
      for (const r of w.rooms) {
        if (r.w * r.l < 26) continue;
        large++;
        if ((count.get(r.id) ?? 0) >= 2) used++;
      }
    }
    expect(used / large).toBeGreaterThan(0.95);
  });

  it('comes out the same for the same seed and different for another', () => {
    for (const kind of KINDS) expect(text(estate(kind, 5, 12))).toBe(text(estate(kind, 5, 12)));
    expect(text(estate('house', 5, 12))).not.toBe(text(estate('house', 6, 12)));
  });
});

const needOf = (b: Building) => programFor(b, new Rng(1, 'need')).need;

/** Shells the way the town builds them, a street of one style. */
function street(style: StyleId, seed: number, n: number): World {
  const w = createWorld(seed);
  const site = openSite(w);
  const rng = new Rng(seed, 'street:' + style);
  for (let k = 0; k < n; k++) {
    const front = rng.pick(SIDES);
    const size = sizeOf(style, front, rng);
    const b = build(
      site,
      { style, region: 1, x: 4 + (k % 6) * 40, y: 4 + Math.floor(k / 6) * 40, ...size, front },
      rng,
    );
    furnishBuilding(w, b, new Rng(seed, 'room:' + b.id));
  }
  return w;
}

describe('interiors of every style the town builds', () => {
  it.each(Object.keys(STYLES) as StyleId[])('%s', style => {
    const w = street(style, 9, 12);
    expect(w.buildings.flatMap(b => [...faults(w, b), ...lacks(w, b, needOf(b))])).toEqual([]);
  });
});

describe('the checks above', () => {
  const house = (): { w: World; b: Building } => {
    const w = createWorld(3);
    const openings: Opening[] = [
      { side: Side.S, at: 3, kind: Edge.Door },
      { side: Side.N, at: 6, kind: Edge.Window },
    ];
    const b = addBuilding(w, { kind: 'house', region: 1, x: 40, y: 40, w: 11, l: 9, wall: 'cream', openings });
    furnishBuilding(w, b, new Rng(3, 'house'));
    return { w, b };
  };

  it('notice what they are there for', () => {
    expect(faults(house().w, house().b)).toEqual([]);

    const door = house();
    door.w.solid[(48 * 2 + 1) * SUBS + 43 * 2] = 1;
    expect(faults(door.w, door.b).some(f => f.includes('blocked at an opening'))).toBe(true);

    const shut = house();
    shut.w.edgeN[49 * MAP + 43] = Edge.Wall;
    expect(faults(shut.w, shut.b).some(f => f.includes('cannot be reached'))).toBe(true);

    const tight = house();
    const own = tight.w.rooms[tight.w.room[48 * MAP + 43] - 1];
    // A beam across the room that leaves a gap of one cell, enough for the player and for nobody else.
    for (let cx = own.x * 2 + 1; cx < (own.x + own.w) * 2; cx++) tight.w.solid[(own.y * 2 + 3) * SUBS + cx] = 1;
    expect(faults(tight.w, tight.b).some(f => f.includes('two free cells'))).toBe(true);

    const wall = house();
    const r = wall.w.rooms.find(q => q.x > 40)!;
    addProp(wall.w, 'longTable', r.x * 16, r.y * 16 + 24, 1);
    expect(faults(wall.w, wall.b).some(f => f.includes('stands in a wall'))).toBe(true);
  });
});

describe('the furnished town', () => {
  let towns: World[] = [];
  beforeAll(() => {
    towns = [1, 2, 3].map(seed => generateTown(seed));
  });

  it('has no fault in any building', () => {
    expect(towns.flatMap(w => w.buildings.flatMap(b => faults(w, b)))).toEqual([]);
  });

  it('holds in every building what its kind is searched for, in an open room', () => {
    expect(towns.flatMap(w => w.buildings.flatMap(b => lacks(w, b, needOf(b))))).toEqual([]);
  });

  it('finds only the asked container of the asked building', () => {
    const w = towns[0];
    const b = w.buildings.find(q => q.kind === 'grocery')!;
    const list = findProp(w, b.id, 'shelfFood');
    expect(list.length).toBeGreaterThan(1);
    for (const i of list) expect([w.props[i].building, defs[w.props[i].kind]?.loot]).toEqual([b.id, 'shelfFood']);
    expect(findProp(w, b.id, 'fireEngine')).toEqual([]);
  });

  it('tells at least eight different stories, the big ones once', () => {
    for (const w of towns) {
      const told = [...storyScenes(w).values()];
      expect(new Set(told).size).toBeGreaterThanOrEqual(8);
      for (const name of ['laidTable', 'birthday', 'wedding', 'nightShift'])
        expect(told.filter(t => t === name).length).toBeLessThanOrEqual(1);
    }
    const [a, b] = towns.map(w => [...storyScenes(w)].join());
    expect(a).not.toBe(b);
  });

  it('offers dry places for twenty notes and three books', () => {
    for (const w of towns) {
      const notes = noteSpots(w, new Rng(w.seed, 'notes'));
      expect(new Set(notes.slice(0, 20).map(n => n.building)).size).toBe(20);
      for (const n of notes) expect(restHeight(w, n.x, n.y)).toBeGreaterThan(3);
      const books = bookSpots(w, new Rng(w.seed, 'books'));
      expect(books.map(k => k.n)).toEqual([1, 2, 3]);
      for (const k of books) expect(w.buildings[k.building - 1].kind).toBe('school');
    }
  });

  it('keeps the laboratory door free, though it is still barred', () => {
    for (const w of towns) {
      const s = w.spots.find(q => q.kind === 'labDoor')!;
      const b = w.buildings.find(q => q.kind === 'lab')!;
      const x = Math.max(b.x, Math.min(b.x + b.w - 1, Math.floor(s.x / 16)));
      const y = Math.max(b.y, Math.min(b.y + b.l - 1, Math.floor(s.y / 16)));
      expect(crowd(w, x, y)).toBe(0);
      expect(w.rooms[w.room[y * MAP + x] - 1].kind).toBe('hall');
    }
  });
});

describe('the fire station', () => {
  // Doors of both long walls by their place; the crew sleeps where the window is.
  it.each([
    [8, 8, 13],
    [9, 8, 13],
    [4, 5, 0],
  ])('doors at %i and %i: every way out leads through the bay', (south, north, pane) => {
    const w = createWorld(1);
    const gates = pane > 0 ? [1, 2, 3, 5, 6, 7] : [6, 7, 8, 10, 11, 12];
    const openings: Opening[] = gates.map(at => ({ side: Side.S, at, kind: Edge.Garage }));
    openings.push({ side: Side.S, at: south, kind: Edge.Door }, { side: Side.N, at: north, kind: Edge.Door });
    openings.push({ side: pane > 0 ? Side.E : Side.W, at: 5, kind: Edge.WindowBroken });
    const b = addBuilding(w, { kind: 'station', region: 1, x: 100, y: 100, w: 14, l: 9, wall: 'brick', openings });
    furnishBuilding(w, b, new Rng(7, 'station'));
    expect(faults(w, b)).toEqual([]);

    const at = (x: number, y: number) => w.rooms[w.room[(100 + y) * MAP + 100 + x] - 1];
    const crew = at(pane, 5);
    for (const [x, y] of [...gates.map(g => [g, 8]), [south, 8], [north, 0]]) expect(at(x, y).kind).toBe('garage');
    expect([crew.kind, w.rooms.map(r => r.kind).sort()]).toEqual(['bedroom', ['bedroom', 'garage', 'kitchen']]);
    // The lane of the pick-up and a place for bed, chest and sleeper.
    for (let y = 4; y < 9; y++) for (const x of gates.slice(3)) expect(crowd(w, 100 + x, 100 + y)).toBe(0);
    let free = 0;
    eachTile({ ...b, ...crew } as Building, (x, y) => (free += crowd(w, x, y) === 0 ? 1 : 0));
    expect(free).toBeGreaterThan(9);
    expect(w.spots.filter(s => s.kind === 'nest')).toEqual([]);
  });
});
