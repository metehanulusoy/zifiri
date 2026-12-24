/** A game on its fourth afternoon, filled by hand, so that every screen has something to show. */
import { CAUSE_KIND } from '../src/sim/bus.ts';
import { makeStack } from '../src/sim/bag.ts';
import { createState, openSim } from '../src/sim/create.ts';
import type { ItemId } from '../src/data/items.ts';
import { itemIndex } from '../src/sim/economy/ids.ts';
import { postJobs } from '../src/sim/happenings/board.ts';
import { askAboutBite, askForRoom, askToCome } from '../src/sim/people/ask.ts';
import type { Sim, System } from '../src/sim/sim.ts';
import type { GameState, Person, Slots, Structure } from '../src/sim/state.ts';
import { STRUCTURES, type StructureKind } from '../src/data/structures.ts';
import type { Role } from '../src/data/people.ts';
import { addBuilding, fillGround, road } from '../src/world/builder.ts';
import { explored } from '../src/ui/explored.ts';
import { createWorld, Edge, Ground, Side, TILE, type World } from '../src/world/grid.ts';

let world: World | null = null;

/** The real town when it can be built, otherwise a few streets that are good enough for the map. */
async function makeWorld(): Promise<World> {
  try {
    const { generateTown } = await import('../src/world/town.ts');
    return generateTown(48151623);
  } catch (e) {
    console.log('no town yet, using the stand-in', e);
  }
  const w = createWorld(1);
  fillGround(w, 0, 0, 256, 256, Ground.Grass);
  fillGround(w, 0, 0, 256, 34, Ground.Forest);
  fillGround(w, 196, 30, 60, 90, Ground.Tea);
  fillGround(w, 0, 226, 256, 12, Ground.Water);
  road(w, 20, 120, 210, true);
  road(w, 120, 30, 190, false);
  road(w, 60, 70, 120, true, 3);
  road(w, 70, 70, 110, false, 3);
  road(w, 180, 60, 130, false, 3);
  let n = 0;
  for (const [x, y] of [
    [126, 108],
    [96, 108],
    [134, 128],
    [80, 128],
    [76, 78],
    [100, 78],
    [130, 60],
    [150, 74],
    [184, 100],
    [186, 130],
    [150, 160],
    [100, 160],
    [76, 160],
    [126, 180],
  ])
    addBuilding(w, {
      kind: n === 0 ? 'station' : 'house',
      region: 1 + (n++ % 11),
      x,
      y,
      w: 10,
      l: 8,
      wall: 'cream',
      openings: [{ side: Side.S, at: 3, kind: Edge.Door }],
    });
  return w;
}

export const ready = makeWorld().then(w => {
  world = w;
});

function stationOf(w: World): { x: number; y: number } {
  const b = w.buildings.find(q => q.kind === 'station') ?? w.buildings.find(q => q.region === 1) ?? w.buildings[0];
  if (!b) return { x: 128 * TILE, y: 128 * TILE };
  return { x: (b.x + b.w / 2) * TILE, y: (b.y + b.l / 2) * TILE };
}

function put(s: GameState, kind: StructureKind, dx: number, dy: number, more: Partial<Structure> = {}): Structure {
  const st: Structure = {
    id: s.structures.length,
    kind,
    x: Math.round(s.base.x / TILE) + dx,
    y: Math.round(s.base.y / TILE) + dy,
    rot: 0,
    hp: STRUCTURES[kind].hp,
    on: true,
    powered: STRUCTURES[kind].power > 0,
    angle: 0,
    fuel: 0,
    level: 1,
    uses: 0,
    t: 0,
    store: null,
    ...more,
  };
  s.structures.push(st);
  return st;
}

function person(s: GameState, role: Role, who: number, more: Partial<Person> = {}): void {
  s.people.push({
    id: s.people.length,
    role,
    who,
    x: s.base.x,
    y: s.base.y,
    px: s.base.x,
    py: s.base.y,
    angle: 0,
    hp: 80,
    state: 'base',
    job: 'guard',
    region: 0,
    morale: 60,
    hurt: false,
    bite: 0,
    biteDay: 0,
    cool: 0,
    hunger: 0,
    tx: 0,
    ty: 0,
    ...more,
  });
}

function fillBag(slots: Slots): void {
  slots[0] = { ...makeStack('spiked'), q: 0.72 };
  slots[1] = { ...makeStack('pistol'), q: 0.34, mag: 7, mods: ['silencer'], left: 22 };
  slots[2] = { ...makeStack('shotgun'), q: 0.91, mag: 4 };
  slots[3] = { id: 'bandage', n: 3 };
  slots[4] = { id: 'molotov', n: 2 };
  slots[6] = { id: 'wood', n: 10 };
  slots[7] = { id: 'wood', n: 6 };
  slots[8] = { id: 'metal', n: 9 };
  slots[9] = { id: 'cloth', n: 4 };
  slots[10] = { id: 'parts', n: 5 };
  slots[11] = { id: 'ammo9', n: 46 };
  slots[12] = { id: 'shells', n: 11 };
  slots[14] = { id: 'food', n: 2 };
  slots[15] = { id: 'water', n: 3 };
  slots[16] = { id: 'fuel', n: 3 };
  slots[17] = { id: 'gunlight', n: 1 };
  slots[19] = { id: 'antibiotic', n: 1 };
  slots[20] = { id: 'clock', n: 1 };
  slots[22] = { id: 'medkit', n: 1 };
  slots[24] = { id: 'candle', n: 2 };
}

/** The game behind one lab page; `variant` picks what is on the table. Without systems nothing moves. */
export function labSim(screen: string, variant = '', systems: readonly System[] = []): Sim {
  const w = world ?? createWorld(1);
  const s = createState({ seed: 48151623, mode: 'story', difficulty: 'normal', day: 4 });
  const home = stationOf(w);
  const { player: p } = s;
  Object.assign(s.base, { x: home.x, y: home.y, level: 3, trace: 0.18, glow: 0.22 });
  Object.assign(p, { x: home.x + 60, y: home.y + 70, px: home.x + 60, py: home.y + 70 });
  Object.assign(p, { hp: 64, food: 41, water: 58, sleep: 72, infection: 18, xp: 60, level: 7, bag: 'bag28' });
  s.t = 60 * 250;
  while (p.slots.length < 34) p.slots.push(null);
  fillBag(p.slots);
  p.gear = 'coat';
  p.light = { owned: true, on: true, charge: 150, dim: false, press: 0 };
  p.skills = ['quickHands', 'packMule', 'thrifty'];
  p.stats = {
    kills: 143,
    searched: 58,
    built: 37,
    crafted: 12,
    joined: 4,
    jobs: 5,
    chopped: 9,
    damage: 247,
    deaths: 1,
  };

  s.structures.push(null);
  const gen = put(s, 'generator', 4, 3, { fuel: 2.4, powered: true });
  put(s, 'projector', -6, 6, { angle: 1.2 });
  put(s, 'projector', 6, 6, { powered: false });
  put(s, 'electricFence', 2, 8, { on: false, powered: false });
  put(s, 'turret', 0, 9, { fuel: 96 });
  put(s, 'radio', 1, 1);
  put(s, 'workbench', 2, 1, { level: 2 });
  put(s, 'infirmary', -2, 1);
  put(s, 'bed', -3, 0);
  put(s, 'garden', -8, 3, { uses: 1 });
  put(s, 'barricade', -4, 8, { hp: 120 });
  const chest = put(s, 'chest', 3, -1, { store: new Array(30).fill(null) as Slots });
  const store = chest.store!;
  store[0] = { id: 'wood', n: 10 };
  store[1] = { id: 'wood', n: 10 };
  store[2] = { id: 'metal', n: 7 };
  store[3] = { id: 'chem', n: 3 };
  store[4] = { id: 'fuel', n: 5 };
  store[5] = { ...makeStack('bow'), q: 0.55, mag: 1 };
  store[6] = { id: 'arrows', n: 14 };
  store[8] = { id: 'tea', n: 2 };
  store[9] = { id: 'carBattery', n: 1 };

  person(s, 'cook', 0, { morale: 74, job: 'rest' });
  person(s, 'farmer', 1, { morale: 52, job: 'repair' });
  person(s, 'mechanic', 2, { morale: 21, job: 'craft', hurt: true });
  person(s, 'doctor', 3, { morale: 66, state: 'away', job: 'scavenge', region: 2 });
  person(s, 'marksman', 4, { state: 'waiting', x: home.x + 900, y: home.y - 700 });

  const cell = (x: number, y: number): number => Math.floor(y / 256) * 16 + Math.floor(x / 256);
  const at = cell(home.x, home.y);
  s.heat[at] = 81;
  s.heat[at + 1] = 63;
  s.heat[at - 16] = 54;
  s.heat[at + 17] = 47;
  s.heat[at - 2] = 30;
  s.relics.push({ zombie: 4, day: 3, slots: [{ id: 'food', n: 1 }], gear: null, bag: null });
  s.zombies.x[4] = home.x - 700;
  s.zombies.y[4] = home.y + 420;
  s.zombies.alive[4] = 1;
  s.vehicles.push(
    {
      ...{ id: 0, kind: 'truck', x: home.x - 90, y: home.y + 130, px: 0, py: 0, vx: 0, vy: 0, angle: 0, speed: 0 },
      ...{ hp: 210, fuel: 3.5, battery: 0.8, hasBattery: true, hasTyre: false, engine: false, lights: false },
      ...{ bumper: true, spot: false, bed: false, store: new Array(24).fill(null) as Slots },
    } as GameState['vehicles'][number],
    {
      ...{ id: 1, kind: 'bike', x: home.x + 500, y: home.y + 260, px: 0, py: 0, vx: 0, vy: 0, angle: 0, speed: 0 },
      ...{ hp: 80, fuel: 0, battery: 0, hasBattery: false, hasTyre: true, engine: false, lights: false },
      ...{ bumper: false, spot: false, bed: false, store: new Array(4).fill(null) as Slots },
    } as GameState['vehicles'][number],
  );
  s.regions.forEach((r, i) => {
    r.cleared = i < 3 ? 1 : 0;
    r.asleep = 4 + i * 3;
    r.awake = i * 2;
  });
  s.sky.now = 'clear';
  s.sky.next = 'rain';
  s.sky.tomorrow = 'fog';
  s.story.notes = [1, 2, 5, 7, 12];
  s.story.quest = 15;
  s.story.events = [{ kind: 'aid', at: s.t - 600, state: 2, x: home.x + 760, y: home.y - 240, n: 0 }];
  s.story.flags['p4.heard'] = 1;
  s.achievements = ['firstNight', 'reader', 'dog', 'melee', 'regions'];
  s.report = [
    { day: 1, kills: 21, damage: 34, built: 9, people: 1, searched: 14 },
    { day: 2, kills: 38, damage: 72, built: 11, people: 2, searched: 22 },
    { day: 3, kills: 84, damage: 141, built: 17, people: 4, searched: 22 },
  ];
  s.base.wall = [{ who: 5, role: 'radio', day: 3 }];
  s.news = [
    { key: 'say.nightAway', args: {}, day: 3, t: 100 },
    { key: 'say.battery', args: {}, day: 4, t: 4000 },
  ];

  if (variant === 'chest') {
    // Within arm's length, or the running game closes the lid again.
    Object.assign(p, { x: (chest.x + 0.5) * TILE, y: (chest.y + 1.5) * TILE });
    p.box = { kind: 'chest', id: chest.id };
  }
  if (variant === 'trunk') p.box = { kind: 'vehicle', id: 0 };
  if (variant === 'night') s.t = 60 * 560;
  if (screen === 'notebook' && variant === 'empty') {
    s.people.length = 0;
    s.base.wall.length = 0;
    s.story.notes.length = 0;
  }
  if (screen === 'skills') Object.assign(p, { picks: 1, offer: ['wideBeam', 'softStep', 'calmVoice'] });
  if (screen === 'switches' && variant === 'fuse') {
    s.base.fuse = true;
    gen.on = false;
  }
  if (screen === 'dialog') setDialog(s, variant || 'meet');
  if (variant === 'full') {
    person(s, 'stranger', 6, { morale: 60, job: 'guard' });
    person(s, 'stranger', 7, { morale: 44, job: 'repair' });
    person(s, 'radio', 5, { morale: 71, job: 'rest' });
  }
  if (screen === 'trade') {
    p.box = { kind: 'trade', id: 0 };
    const goods: [ItemId, number][] = [
      ['food', 2],
      ['bandage', 2],
      ['shells', 6],
      ['flashcell', 2],
      ['machete', 1],
    ];
    goods.forEach(([id, n], k) => (s.story.flags['offer.' + k] = itemIndex(id) + 128 * n));
    // He has been standing here for a while; the running game sends him away after his time.
    s.story.events.push({ kind: 'trader', at: s.t - 60 * 80, state: 2, x: p.x + 26, y: p.y, n: 1 });
  }
  if (screen === 'death') {
    p.mode = 'dead';
    p.hp = 0;
    if (variant === 'final') Object.assign(s, { oneLife: true, over: 'dead' });
    else s.dialog = { kind: 'death', id: CAUSE_KIND * 4, options: 1, data: { day: 4 } };
  }
  if (screen === 'result') finish(s);
  if (screen === 'result' && variant === 'lost') {
    Object.assign(s, { mode: 'endless', oneLife: true, over: 'dead', ending: '', day: 7 });
    s.report.length = 6;
    s.dialog = { kind: 'death', id: CAUSE_KIND * 5, options: 1, data: { day: 7 } };
  }
  const sim = openSim(s, w, systems, false);
  Object.assign(sim.debug, { god: true, noWaves: true });
  postJobs(sim);
  if (screen === 'dialog') askPerson(sim, variant || 'meet');
  walk(sim, home);
  return sim;
}

/** A few walks through the town, so that the map has something to show. */
function walk(sim: Sim, home: { x: number; y: number }): void {
  const { player: p } = sim.s;
  const { x, y } = p;
  explored.frame(sim);
  for (const [dx, dy] of [
    [0, 0],
    [200, -60],
    [420, -40],
    [650, -40],
    [860, -20],
    [640, 260],
    [-260, 60],
    [-520, 90],
    [-800, 80],
    [-560, -480],
    [-760, -760],
    [140, -420],
    [160, 640],
    [420, 820],
    [760, 900],
  ]) {
    Object.assign(p, { x: home.x + dx, y: home.y + dy });
    explored.frame(sim);
  }
  Object.assign(p, { x, y });
  explored.frame(sim);
}

/** The questions about people are asked by the game itself, with the data it fills in. */
function askPerson(sim: Sim, kind: string): void {
  const { s } = sim;
  if (kind !== 'meet' && kind !== 'bitten' && kind !== 'full') return;
  s.dialog = null;
  if (kind === 'meet') askToCome(sim, s.people[4]);
  else if (kind === 'full') askForRoom(sim, s.people[4]);
  else {
    Object.assign(s.people[2], { bite: 2, biteDay: s.day });
    askAboutBite(sim, s.people[2], true);
  }
}

function setDialog(s: GameState, kind: string): void {
  const data: Record<string, Record<string, number | string>> = {
    safe: { d0: 4, d1: -1, d2: 7 },
    note: { digit: 4 },
    ending: { o0: 'evacuation', o1: 'cure', o2: 'stay' },
    radio: { day: 4, sky: 'fog', call: '' },
  };
  const options: Record<string, number> = {
    meet: 2,
    bitten: 3,
    safe: 2,
    note: 1,
    ending: 3,
    stranger: 2,
  };
  const ids: Record<string, number> = { meet: 4, bitten: 2, note: 5 };
  s.dialog = { kind, id: ids[kind] ?? 4, options: options[kind] ?? 2, data: data[kind] ?? {} };
}

function finish(s: GameState): void {
  s.over = 'won';
  s.ending = 'stay';
  s.day = 11;
  s.report = Array.from({ length: 10 }, (_, i) => ({
    day: i + 1,
    kills: 18 + i * 13 + (i % 3 === 2 ? 60 : 0),
    damage: 30 + ((i * 37) % 90),
    built: 6 + ((i * 7) % 12),
    people: Math.min(6, Math.floor(i * 0.8)),
    searched: 10 + ((i * 11) % 17),
  }));
}
