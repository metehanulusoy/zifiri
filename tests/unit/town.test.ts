import { beforeAll, describe, expect, it } from 'vitest';
import { POPULATION, REGION_KEYS, REGIONS, type RegionKey } from '../../src/data/regions.ts';
import { SEARCH } from '../../src/data/loot.ts';
import { TOWN_PROPS } from '../../src/data/props-town.ts';
import { PROPS, type PropDef } from '../../src/data/props.ts';
import { BUILD } from '../../src/data/structures.ts';
import { en } from '../../src/i18n/en.ts';
import { tr } from '../../src/i18n/tr.ts';
import { FAR, FlowField } from '../../src/sim/flow.ts';
import { createGrid } from '../../src/sim/gridmap.ts';
import { Edge, EDGE_IS_DOOR, Ground, MAP, TILE } from '../../src/world/grid.ts';
import type { Building, Prop, Spot, World } from '../../src/world/grid.ts';
import { crowding, drivable, strollable, walkable } from '../../src/world/reach.ts';
import { isOpenRoom } from '../../src/world/rooms.ts';
import { generateTown } from '../../src/world/town.ts';

const SEEDS = 100;
const N = MAP * MAP;
const defs = PROPS as Record<string, PropDef>;

const regionId = (key: RegionKey): number => REGION_KEYS.indexOf(key) + 1;
const tileOf = (p: { x: number; y: number }): number => Math.floor(p.y / TILE) * MAP + Math.floor(p.x / TILE);
/** All tiles that are at most `r` steps away, the tile itself included. */
function around(i: number, r: number): number[] {
  const out: number[] = [];
  for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) out.push(i + y * MAP + x);
  return out;
}
const place = (i: number): string => `${i % MAP},${Math.floor(i / MAP)}`;
const one = (w: World, kind: string): Spot => w.spots.find(p => p.kind === kind)!;
const edgeOf = (w: World, key: number): number => (key < N ? w.edgeN[key] : w.edgeW[key - N]);

/** Keys of all outer edges of a building with the tiles inside and outside of them. */
function outline(b: Building): { key: number; inside: number; outside: number }[] {
  const out = [];
  for (let x = b.x; x < b.x + b.w; x++) {
    const n = b.y * MAP + x;
    const s = (b.y + b.l) * MAP + x;
    out.push({ key: n, inside: n, outside: n - MAP }, { key: s, inside: s - MAP, outside: s });
  }
  for (let y = b.y; y < b.y + b.l; y++) {
    const w = y * MAP + b.x;
    const e = w + b.w;
    out.push({ key: N + w, inside: w, outside: w - 1 }, { key: N + e, inside: e - 1, outside: e });
  }
  return out;
}

/** What is wrong with the maps, by topic. Every entry names the seed, so it can be looked at. */
const wrong: Record<string, string[]> = {};
const seen = new Set<string>();
// prettier-ignore
const topics = [
  'regions', 'houses', 'doors', 'rooms', 'station', 'spots', 'story', 'gifts', 'nests', 'outdoors', 'truck', 'lamps',
] as const;
type Topic = (typeof topics)[number];

function inspect(seed: number): void {
  const w = generateTown(seed);
  const bad = (topic: Topic, text: string): void => void wrong[topic].push(`seed ${seed}: ${text}`);
  const start = tileOf(one(w, 'start'));

  // The laboratory is shut until the eighth dawn; everything else is judged with its door open.
  const lab = w.buildings.find(b => b.kind === 'lab')!;
  const gate = one(w, 'labDoor');
  const early = walkable(w, start);
  if (edgeOf(w, gate.n) !== Edge.Bars) bad('regions', 'the laboratory is not locked');
  if (outline(lab).some(e => early[e.inside] > 0)) bad('regions', 'there is another way into the laboratory');
  w.edgeW[gate.n - N] = Edge.Door;
  const feet = walkable(w, start);
  const hands = strollable(w, start);

  for (const p of w.props) seen.add(p.kind);
  regions(w, feet, bad);
  houses(w, feet, hands, bad);
  station(w, bad);
  spots(w, hands, bad);
  story(w, bad);
  gifts(w, hands, bad);
  nests(w, bad);
  outdoors(w, hands, bad);
  truck(w, bad);
  lamps(w, bad);
}

type Report = (topic: Topic, text: string) => void;

function regions(w: World, feet: Uint16Array, bad: Report): void {
  const size = new Array(REGION_KEYS.length + 1).fill(0);
  for (let i = 0; i < N; i++) {
    if (feet[i] === 0) continue;
    size[w.region[i]]++;
    const x = i % MAP;
    const y = (i - x) / MAP;
    if (x < 3 || y < 3 || x > MAP - 4 || y > MAP - 4)
      return bad('regions', `one can walk off the map at ${x},${y}`);
  }
  for (const key of REGION_KEYS) if (size[regionId(key)] < 200) bad('regions', `${key} is out of reach`);
  if (w.areas.map(a => a.key).join() !== REGION_KEYS.join()) bad('regions', 'areas are not one per region');
}

function houses(w: World, feet: Uint16Array, hands: Uint16Array, bad: Report): void {
  if (w.buildings.length < 45 || w.buildings.length > 200) bad('houses', `${w.buildings.length} buildings`);
  w.buildings.forEach((b, k) => {
    const name = `${b.kind} ${b.id} at ${b.x},${b.y}`;
    if (b.id !== k + 1 || b.id >= 250) bad('houses', `${name} has a wrong id`);
    if (!(`bld.${b.kind}` in tr)) bad('houses', `${name} has no name`);
    const ring = outline(b);
    const exits = ring.filter(e => ![Edge.Wall, Edge.Bars].includes(edgeOf(w, e.key) as 1));
    if (exits.length < 2) bad('houses', `${name} has ${exits.length} exits`);
    if (!ring.some(e => hands[e.inside] > 0)) bad('houses', `${name} cannot be entered through a door`);
    for (const e of ring)
      if (EDGE_IS_DOOR[edgeOf(w, e.key)] && crowding(w, e.inside) + crowding(w, e.outside) > 0)
        bad('doors', `${name}: something blocks the door at ${place(e.inside)}`);
    for (const o of w.buildings)
      if (o.id > b.id && o.x <= b.x + b.w && b.x <= o.x + o.w && o.y <= b.y + b.l && b.y <= o.y + o.l)
        bad('houses', `${name} touches ${o.kind} ${o.id}`);
    const rooms = w.rooms.filter(r => r.building === b.id);
    if (rooms.length === 0) bad('rooms', `${name} has no rooms`);
    for (const r of rooms) {
      let any = 0;
      let easy = 0;
      for (let y = r.y; y < r.y + r.l; y++)
        for (let x = r.x; x < r.x + r.w; x++) {
          any += feet[y * MAP + x] > 0 ? 1 : 0;
          easy += hands[y * MAP + x] > 0 ? 1 : 0;
        }
      if (any === 0) bad('rooms', `${r.kind} of ${name} is out of reach`);
      else if (easy === 0 && isOpenRoom(w, r)) bad('rooms', `${r.kind} of ${name} needs tools`);
    }
  });
}

/** Two garage doors, front door, back door and the broken window; behind them a bay and a bedroom. */
function station(w: World, bad: Report): void {
  const b = w.buildings.find(q => q.kind === 'station')!;
  const ring = outline(b);
  const count = (kind: number): number => ring.filter(e => edgeOf(w, e.key) === kind).length;
  // A garage door is three tiles wide.
  const found = [Edge.Door, Edge.WindowBroken, Edge.Garage, Edge.Wall].map(count);
  if (found.join() !== `2,1,6,${ring.length - 9}`) bad('station', `openings ${found}`);
  if (edgeOf(w, one(w, 'brokenWindow').n) !== Edge.WindowBroken) bad('station', 'brokenWindow is somewhere else');
  if (edgeOf(w, one(w, 'door1').n) !== Edge.Door) bad('station', 'the first door is not a closed door');
  const room = (kind: string): string =>
    w.rooms.find(r => r.id === w.room[tileOf(one(w, kind))])?.kind ?? 'nowhere';
  const where = ['start', 'bunk', 'chest', 'brokenWindow', 'truck', 'firstZombie'].map(room).join();
  if (where !== 'bedroom,bedroom,bedroom,bedroom,garage,garage') bad('station', where);
  const first = one(w, 'firstZombie');
  const door = one(w, 'door1');
  if (Math.abs(first.x - door.x) + Math.abs(first.y - door.y) < 7 * TILE)
    bad('station', 'the first zombie waits at the door');
  const truck = tileOf(one(w, 'truck'));
  for (const d of [-MAP - 1, -MAP, -1, 0, MAP - 1, MAP])
    if (crowding(w, truck + d) > 0) bad('station', 'no room for the truck');
}

/** Papers lie on furniture; everything else is a free tile somebody can walk to by opening doors. */
function spots(w: World, hands: Uint16Array, bad: Report): void {
  const free = (i: number): boolean => hands[i] > 0 && crowding(w, i) === 0;
  for (const p of w.spots) {
    const i = tileOf(p);
    const text = `${p.kind} at ${place(i)}`;
    if (p.region !== w.region[i] || p.building !== w.building[i]) bad('spots', `${text} is filed wrongly`);
    if (free(i)) continue;
    const paper = p.kind === 'note' || p.kind === 'book';
    if (paper && around(i, 1).some(j => free(j) && w.room[j] === w.room[i])) continue;
    // The furnisher may leave a sleeper in a room that is still locked.
    if (p.kind === 'nest' && p.building > 0 && crowding(w, i) === 0) continue;
    bad('spots', `${text} in building ${p.building} is out of reach`);
  }
}

// prettier-ignore
const ONCE = [
  'start', 'bunk', 'chest', 'door1', 'firstZombie', 'brokenWindow', 'generator', 'projector', 'truck', 'bike', 'tower',
  'labDoor', 'lab', 'safe', 'person:cook', 'person:farmer', 'person:mechanic', 'person:doctor', 'person:marksman',
  'person:radio',
] as const;

/** Where every numbered thing lies, in the order of the numbers. */
// prettier-ignore
const NUMBERED: Record<string, readonly RegionKey[]> = {
  note: [
    'station', 'market', 'market', 'market', 'houses', 'houses', 'houses', 'houses', 'houses', 'school', 'forest', 'forest',
    'industry', 'teaFactory', 'hospital', 'checkpoint', 'tower', 'forest', 'forest', 'lab',
  ],
  sample: ['hospital', 'checkpoint', 'lab'],
  book: ['school', 'school', 'school'],
};

function story(w: World, bad: Report): void {
  for (const kind of ONCE) {
    const n = w.spots.filter(p => p.kind === kind).length;
    if (n !== 1) bad('story', `${n} x ${kind}`);
  }
  for (const [kind, places] of Object.entries(NUMBERED)) {
    const list = w.spots.filter(p => p.kind === kind).sort((p, q) => p.n - q.n);
    const found = list.map(p => `${p.n} ${REGION_KEYS[p.region - 1]}`).join();
    if (found !== places.map((key, k) => `${k + 1} ${key}`).join()) bad('story', `${kind}s: ${found}`);
    if (new Set(list.map(tileOf)).size !== list.length) bad('story', `two ${kind}s lie on top of each other`);
  }
  const plant = w.spots.filter(p => p.kind === 'note' && p.n >= 18 && p.n <= 19);
  if (plant.some(p => w.buildings[p.building - 1]?.signs[0]?.text !== 'SU SANTRALİ'))
    bad('story', 'the last diary is not in the power house');
  const safe = one(w, 'safe');
  const box = w.props[safe.n];
  if (defs[box?.kind]?.loot !== 'safe') bad('story', 'the safe is no safe');
  else if (Math.abs(box.x - safe.x) + Math.abs(box.y - safe.y) > 3 * TILE)
    bad('story', 'the safe is too far from its spot');
}

/** Item, how many in all, and the only region it may lie in. */
// prettier-ignore
const GIFTS: readonly (readonly [string, number, RegionKey, string?])[] = [
  ['pistol', 1, 'market', 'grocery'], ['shotgun', 1, 'market', 'hunting'], ['nailgun', 1, 'industry'],
  ['smg', 1, 'checkpoint'], ['vest', 1, 'checkpoint'], ['bag36', 1, 'checkpoint'], ['sniper', 1, 'tower'],
  ['bag28', 1, 'school'], ['axe', 1, 'station'], ['flare', 1, 'station'], ['machete', 1, 'teaFactory'],
  ['carBattery', 2, 'industry'], ['tyre', 2, 'industry'],
];

function gifts(w: World, hands: Uint16Array, bad: Report): void {
  const all = [...w.gifts].flatMap(([k, list]) =>
    list.map(g => ({ ...g, k, home: w.buildings[w.props[k].building - 1] })),
  );
  for (const [id, n, region, kind] of GIFTS) {
    const list = all.filter(g => g.id === id);
    if (list.length !== n) bad('gifts', `${list.length} x ${id}`);
    for (const g of list)
      if (g.home?.region !== regionId(region) || (kind && g.home.kind !== kind))
        bad('gifts', `${id} in ${g.home?.kind}`);
  }
  const rounds = all.find(g => g.id === 'ammo9' && g.home?.kind === 'grocery');
  if (rounds?.n !== 24) bad('gifts', 'no 24 rounds with the pistol');
  const pills = all.filter(g => g.id === 'antibiotic').map(g => g.home?.kind);
  if (pills.sort().join() !== 'hospital,hospital,hospital,pharmacy,school') bad('gifts', `antibiotics in ${pills}`);
  for (const k of w.gifts.keys()) {
    const p = w.props[k];
    const i = tileOf(p);
    if (defs[p.kind].loot === undefined) bad('gifts', `${p.kind} cannot be searched`);
    if (!around(i, 2).some(j => hands[j] > 0 && w.room[j] === w.room[i]))
      bad('gifts', `${p.kind} at ${place(i)} is locked away`);
  }
}

function nests(w: World, bad: Report): void {
  const start = one(w, 'start');
  const all = w.spots.filter(p => p.kind === 'nest');
  const near = all.find(p => Math.hypot(p.x - start.x, p.y - start.y) < 14 * TILE);
  if (near) bad('nests', `a nest right beside the base at ${place(tileOf(near))}`);
  for (const key of REGION_KEYS) {
    const { danger } = REGIONS[key];
    const n = all.filter(p => p.region === regionId(key)).length;
    const wanted = danger === 5 ? 60 : Math.ceil(POPULATION.byDanger[danger] * 1.2);
    if (danger === 0 ? n > 0 : n < wanted) bad('nests', `${key} has ${n}`);
  }
}

// prettier-ignore
const LEAST = [
  ['aid', 6], ['trader', 2], ['well', 1], ['fish', 4], ['game', 5], ['fire', 3], ['crow', 8], ['paper', 12], ['smoke', 20],
] as const;

/** Can somebody stand close enough to look into this thing? */
function inReach(p: Prop, hands: Uint16Array): boolean {
  const { foot } = defs[p.kind];
  const [fw, fl] = p.rot & 1 ? [foot[1], foot[0]] : foot;
  return around(tileOf(p), 4).some(j => {
    const dx = Math.max(0, Math.abs(((j % MAP) + 0.5) * TILE - p.x) - fw / 2);
    const dy = Math.max(0, Math.abs((Math.floor(j / MAP) + 0.5) * TILE - p.y) - fl / 2);
    return hands[j] > 0 && dx * dx + dy * dy <= SEARCH.reach ** 2;
  });
}

function outdoors(w: World, hands: Uint16Array, bad: Report): void {
  const list = (kind: string): Spot[] => w.spots.filter(p => p.kind === kind);
  const within = (kind: string, key: RegionKey): number =>
    list(kind).filter(p => p.region === regionId(key)).length;
  for (const [kind, n] of LEAST) if (list(kind).length < n) bad('outdoors', `only ${list(kind).length} x ${kind}`);
  for (const p of ['aid', 'trader', 'well', 'fish', 'game', 'fire', 'crow', 'paper'].flatMap(list))
    if (p.building !== 0) bad('outdoors', `${p.kind} inside a house`);
  if (within('trader', 'station') < 1 || within('trader', 'market') < 1)
    bad('outdoors', 'no trader at the gate or on the square');
  if (list('fire').some(p => p.region !== regionId('houses') && p.region !== regionId('market')))
    bad('outdoors', 'a fire far from the houses');
  for (const p of w.props) {
    if (p.building !== 0 || p.z > 0 || defs[p.kind].loot === undefined) continue;
    if (!inReach(p, hands)) bad('outdoors', `${p.kind} at ${place(tileOf(p))} cannot be searched`);
  }
  for (const p of list('aid')) {
    const i = tileOf(p);
    if (around(i, 1).some(j => crowding(w, j) > 0)) bad('outdoors', `aid box at ${place(i)} is hemmed in`);
  }
  for (const p of list('fish')) {
    const water = around(tileOf(p), 3).filter(j => w.ground[j] === Ground.Water).length;
    if (water < 6) bad('outdoors', `no water to fish in at ${place(tileOf(p))}`);
  }
}

function truck(w: World, bad: Report): void {
  const wheels = drivable(w, tileOf(one(w, 'truck')));
  const size = new Array(REGION_KEYS.length + 1).fill(0);
  for (let i = 0; i < N; i++) size[w.region[i]] += wheels[i];
  for (const key of REGION_KEYS) if (size[regionId(key)] < 16) bad('truck', `${key} cannot be reached on wheels`);
}

function lamps(w: World, bad: Report): void {
  const g = one(w, 'generator');
  if (w.lamps.some(l => w.props[l.prop]?.kind !== 'lampPost')) bad('lamps', 'a lamp without a post');
  const near = w.lamps.filter(l => Math.hypot(l.x - g.x, l.y - g.y) <= BUILD.streetRange).length;
  if (near < BUILD.streetLamps) bad('lamps', `only ${near} lamps near the generator`);
}

/** Short fingerprint of everything that is generated. */
function digest(w: World): number {
  let h = 2166136261;
  const eat = (v: number): void => {
    h = Math.imul(h ^ (v & 0xffff), 16777619);
    h = Math.imul(h ^ (v >>> 16), 16777619);
  };
  for (const list of [w.ground, w.edgeN, w.edgeW, w.solid, w.building, w.room, w.region, w.mark])
    for (const v of list) eat(v);
  const text = JSON.stringify([w.buildings, w.props, w.rooms, w.spots, w.lamps, w.areas, [...w.gifts]]);
  for (let i = 0; i < text.length; i++) eat(text.charCodeAt(i));
  return h >>> 0;
}

describe(`${SEEDS} towns`, () => {
  beforeAll(() => {
    for (const t of topics) wrong[t] = [];
    for (let seed = 1; seed <= SEEDS; seed++) inspect(seed);
  }, 120_000);

  const none = (topic: Topic): void => expect(wrong[topic].slice(0, 12)).toEqual([]);
  it('every region can be reached, and nobody leaves the valley', () => none('regions'));
  it('has more than 45 houses, each with two exits and a door that can be reached', () => none('houses'));
  it('nothing blocks a door', () => none('doors'));
  it('every room can be entered', () => none('rooms'));
  it('the station has its five openings, a bedroom and a bay', () => none('station'));
  it('every spot is a free place that can be reached', () => none('spots'));
  it('people, notes, books and samples are there exactly once and in the right place', () => none('story'));
  it('hides every fixed find in the right house', () => none('gifts'));
  it('has more nests than the regions have zombies, and none near the base', () => none('nests'));
  it('has open places for aid boxes, traders, anglers and hunters', () => none('outdoors'));
  it('the truck finds a way from the garage to every region', () => none('truck'));
  it('has street lamps the generator can feed', () => none('lamps'));
  it('finds a place for everything that was made for it', () => {
    expect(Object.keys(TOWN_PROPS).filter(kind => !seen.has(kind))).toEqual([]);
  });
});

describe('town generator', () => {
  it('gives the same map for the same seed and another one for the next', () => {
    const a = digest(generateTown(7));
    expect(digest(generateTown(7))).toBe(a);
    expect(digest(generateTown(8))).not.toBe(a);
  });

  it('keeps the regions in place but changes houses, colours and props', () => {
    const [a, b] = [generateTown(21), generateTown(22)];
    expect(a.areas).toEqual(b.areas);
    const face = (w: World): string[] =>
      w.buildings.map(q => [q.kind, q.w, q.l, q.wall, q.roof, q.roofColor].join());
    const same = face(a).filter((f, k) => f === face(b)[k]).length;
    expect(same).toBeLessThan(a.buildings.length / 4);
  });

  it('takes less than a quarter of a second', () => {
    const times: number[] = [];
    for (let k = 0; k < 7; k++) {
      const t = performance.now();
      generateTown(300 + k);
      times.push(performance.now() - t);
    }
    // The best of seven: whatever else the computer is busy with only makes the others slower. The machines that
    // publish the game are slow and shared; there this only finds a generator that has gone wild.
    expect(Math.min(...times)).toBeLessThan(process.env.CI ? 1000 : 250);
  });

  it('reach follows the same rules as the flow fields of the horde', () => {
    const w = generateTown(5);
    const from = tileOf(one(w, 'start'));
    const field = new FlowField(MAP, MAP);
    field.start({ world: w, grid: createGrid(), structures: [] }, 0, 0, [from]);
    while (!field.run(100_000));
    const feet = walkable(w, from);
    let differ = 0;
    for (let i = 0; i < N; i++) if (field.at(i % MAP, Math.floor(i / MAP)) < FAR !== feet[i] > 0) differ++;
    expect(differ).toBe(0);
  });

  it('names every region in both languages', () => {
    for (const key of REGION_KEYS)
      for (const text of [tr, en] as Record<string, string>[]) {
        expect(text[`region.${key}`], key).toBeTruthy();
        expect(text[`region.${key}.d`], key).toMatch(/[.]$/);
      }
  });
});
