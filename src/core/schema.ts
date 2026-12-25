import { ACHIEVEMENT_IDS } from '../data/achievements.ts';
import { DIFFICULTY, type Mode } from '../data/game.ts';
import { BAG, ITEMS } from '../data/items.ts';
import { JOBS, ROLES } from '../data/people.ts';
import { QUEST_IDS } from '../data/quests.ts';
import { REGION_KEYS } from '../data/regions.ts';
import { SKILL_IDS, SPARE_GIFTS } from '../data/skills.ts';
import { POWER_ORDER, STRUCTURES } from '../data/structures.ts';
import { WEATHERS } from '../data/weather.ts';
import { WHO } from '../data/who.ts';
import { ZOMBIE_KINDS } from '../data/zombies.ts';
import {
  createZombies,
  MAX_ZOMBIES,
  SAVE_VERSION,
  type Box,
  type Dialog,
  type GameState,
  type Person,
  type Player,
  type PlayerMode,
  type Shot,
  type Patch,
  type Slots,
  type Stack,
  type Structure,
  type Vehicle,
  type ZombiePool,
} from '../sim/state.ts';
import { MAP, TOWN_PLAN } from '../world/grid.ts';
import {
  bool,
  check,
  copyInto,
  demand,
  either,
  int,
  keyOf,
  list,
  mapOf,
  maybe,
  num,
  obj,
  oneOf,
  opt,
  table,
  word,
  type Read,
} from './check.ts';

// What a saved game may contain. The limits are wide on purpose: they keep out what would hurt the game, not
// what is merely unusual. The types come from sim/state.ts, so a new field there will not compile without one here.

const TILES = MAP * MAP;
const LAYER = 1 << 20;
const REGIONS = REGION_KEYS.length;

const point = num(-1e5, 1e5);
const amount = num(-1e6, 1e6);
const count = num(-1e12, 1e12);
const tick = int(0, 2 ** 40);
/** Later nights grow by the day, so the day must not be a way to ask for a billion zombies. */
const day = int(0, 999);
const place = int(-1, TILES * 2);
const numbers = list(count, 1000);

const item = keyOf(ITEMS);
const stack = obj<Stack>({
  id: item,
  n: int(0, 9999),
  q: opt(num(0, 1e4)),
  mag: opt(num(0, 1e4)),
  mods: opt(list(item, 8)),
  left: opt(amount),
});
const slots: Read<Slots> = list(maybe(stack), 120);

const player = obj<Player>({
  x: point,
  y: point,
  px: point,
  py: point,
  vx: point,
  vy: point,
  angle: amount,
  mode: keyOf<PlayerMode>({ free: 1, roll: 1, vault: 1, act: 1, drive: 1, sleep: 1, dead: 1 }),
  crouch: bool,
  running: bool,
  hp: amount,
  stamina: amount,
  staminaWait: amount,
  food: amount,
  water: amount,
  sleep: amount,
  infection: amount,
  wet: amount,
  dark: amount,
  bleed: amount,
  steady: amount,
  aimed: amount,
  want: amount,
  cool: amount,
  reload: amount,
  swing: amount,
  rollT: amount,
  rollX: point,
  rollY: point,
  safe: amount,
  vault: maybe(obj({ x0: point, y0: point, x1: point, y1: point, t: amount })),
  // The site of a building action is a place and a kind in one number, up to eight million.
  action: maybe(obj({ kind: word, id: count, t: amount, total: amount, slot: int(-1, 120) })),
  focus: maybe(obj({ kind: word, id: amount, x: point, y: point, label: word, arg: word, hold: amount })),
  slots: list(maybe(stack), 120, BAG.hot),
  hot: int(0, BAG.hot - 1),
  gear: maybe(item),
  bag: maybe(item),
  light: obj({ owned: bool, on: bool, charge: amount, dim: bool, press: amount }),
  torch: amount,
  carrying: place,
  vehicle: place,
  box: maybe(obj({ kind: keyOf({ chest: 1, vehicle: 1, prop: 1, body: 1, trade: 1 }), id: place })),
  xp: num(0, 1e6),
  level: int(0, 9999),
  skills: list(oneOf(...SKILL_IDS), 100),
  gifts: list(int(0, 99), 9),
  picks: int(0, 9999),
  offer: list(oneOf(...SKILL_IDS, ...SPARE_GIFTS), 9),
  lastBreath: amount,
  stats: table(count, 500),
});

type Limits = { readonly [K in Exclude<keyof ZombiePool, 'n'>]: readonly [number, number] };
const FAR = [-1e5, 1e5] as const;
const ANY = [-1e6, 1e6] as const;
const BYTE = [0, 255] as const;
const LIMITS: Limits = {
  alive: [0, 1],
  kind: [0, ZOMBIE_KINDS.length - 1],
  look: BYTE,
  state: [0, 5],
  // Beyond the quarters of the town this also carries marks such as the one of a passing herd.
  region: BYTE,
  flags: [0, 65535],
  x: FAR,
  y: FAR,
  px: FAR,
  py: FAR,
  vx: FAR,
  vy: FAR,
  angle: ANY,
  hp: ANY,
  tx: FAR,
  ty: FAR,
  t: ANY,
  cool: ANY,
  push: ANY,
  burn: ANY,
  special: ANY,
  lost: ANY,
  walked: ANY,
  flash: ANY,
  gx: FAR,
  gy: FAR,
  goal: [-65536, TILES * 2],
  prey: BYTE,
  stuck: BYTE,
};
export const POOL = Object.keys(LIMITS) as (keyof Limits)[];

/** Only the used part of the pool is kept; the rest comes back empty. */
const zombies: Read<ZombiePool> = v => {
  const from = (v ?? {}) as Record<string, unknown>;
  const pool = createZombies();
  pool.n = int(0, MAX_ZOMBIES)(from.n);
  for (const k of POOL) copyInto(pool[k], from[k], pool.n, ...LIMITS[k]);
  return pool;
};

const structure = obj<Structure>({
  id: int(0, 65533),
  kind: keyOf(STRUCTURES),
  x: int(0, MAP - 1),
  y: int(0, MAP - 1),
  rot: int(0, 3),
  // A wall with less than nothing would be a way that pays for itself, and the search for ways never ends.
  hp: num(0, 1e6),
  on: bool,
  powered: bool,
  angle: amount,
  fuel: amount,
  level: int(0, 9),
  uses: amount,
  t: amount,
  store: maybe(slots),
});

const who = int(0, WHO.length - 1);
const role = oneOf(...ROLES);
const person = obj<Person>({
  id: int(0, 254),
  role,
  who,
  x: point,
  y: point,
  px: point,
  py: point,
  angle: amount,
  hp: amount,
  state: keyOf<Person['state']>({ waiting: 1, follow: 1, base: 1, away: 1, carried: 1, dead: 1, gone: 1 }),
  job: oneOf(...JOBS),
  region: int(-9, REGIONS),
  morale: amount,
  hurt: bool,
  bite: int(0, 9),
  biteDay: count,
  cool: amount,
  hunger: amount,
  tx: point,
  ty: point,
});

const vehicle = obj<Vehicle>({
  id: int(0, 99),
  kind: keyOf<Vehicle['kind']>({ truck: 1, bike: 1 }),
  x: point,
  y: point,
  px: point,
  py: point,
  vx: point,
  vy: point,
  angle: amount,
  speed: point,
  hp: amount,
  fuel: amount,
  battery: amount,
  hasBattery: bool,
  hasTyre: bool,
  engine: bool,
  lights: bool,
  bumper: bool,
  spot: bool,
  bed: bool,
  store: slots,
});

const shot = obj<Shot>({
  kind: keyOf<Shot['kind']>({ arrow: 1, acid: 1, molotov: 1, pipebomb: 1, clock: 1, flare: 1 }),
  x: point,
  y: point,
  z: point,
  px: point,
  py: point,
  vx: point,
  vy: point,
  vz: point,
  t: amount,
  damage: amount,
  from: int(-1, 9),
});

const patch = obj<Patch>({
  kind: keyOf<Patch['kind']>({ fire: 1, acid: 1, flare: 1, clock: 1, candle: 1, smoke: 1, bomb: 1 }),
  x: point,
  y: point,
  radius: num(0, 1e4),
  t: amount,
  total: amount,
});

const weather = oneOf(...WEATHERS);
const value = either<string, number>(v => typeof v === 'string', word, count);
const dialog = obj<Dialog>({ kind: word, id: amount, options: int(0, 99), data: table(value, 50) });

const heat: Read<Float32Array> = v => {
  const out = new Float32Array(256);
  copyInto(out, v, out.length, ...ANY);
  return out;
};

const state = obj<GameState>({
  version: int(SAVE_VERSION, SAVE_VERSION),
  seed: int(0, 0xffffffff),
  town: int(1, TOWN_PLAN),
  mode: keyOf<Mode>({ story: 1, endless: 1, daily: 1, custom: 1 }),
  difficulty: keyOf(DIFFICULTY),
  oneLife: bool,
  custom: obj({ count: num(0.05, 10), speed: num(0.05, 5), loot: num(0, 20), night: num(0.1, 10) }),
  harm: num(0.5, 1),
  cap: int(1, MAX_ZOMBIES),
  tick,
  day: int(1, 999),
  t: int(0, 1e6),
  over: keyOf<GameState['over']>({ '': 1, dead: 1, won: 1 }),
  ending: word,
  rng: table(list(int(-(2 ** 31), 2 ** 32), 4, 4), 16),
  player,
  zombies,
  shots: list(shot, 2000),
  patches: list(patch, 2000),
  drops: list(obj({ x: point, y: point, stack, t: amount }), 5000),
  bodies: list(
    obj({
      x: point,
      y: point,
      kind: int(0, ZOMBIE_KINDS.length - 1),
      look: int(...BYTE),
      angle: amount,
      t: amount,
      searched: bool,
    }),
    2000,
  ),
  relics: list(obj({ zombie: int(0, MAX_ZOMBIES - 1), day, slots, gear: maybe(item), bag: maybe(item) }), 20),
  structures: list(maybe(structure), 20000),
  people: list(person, 255),
  vehicles: list(vehicle, 100),
  edits: mapOf(int(0, LAYER * 8 - 1), int(-1, 65535), 100_000),
  edgeHp: mapOf(int(0, TILES * 2 - 1), num(0, 1e6), 50_000),
  boxes: mapOf(int(0, 1e6), obj<Box>({ items: slots, day }), 20_000),
  heat,
  base: obj<GameState['base']>({
    x: point,
    y: point,
    bed: place,
    level: int(0, 9),
    moved: count,
    glow: amount,
    trace: amount,
    traceT: amount,
    order: list(oneOf(...POWER_ORDER), 20),
    street: bool,
    fuse: bool,
    resting: list(place, 20000),
    wall: list(obj({ who, role, day }), 1000),
  }),
  sky: obj<GameState['sky']>({
    now: weather,
    next: weather,
    blend: amount,
    tomorrow: weather,
    thunder: amount,
    flash: amount,
    cover: amount,
    plan: list(obj({ at: amount, kind: weather }), 100),
  }),
  director: obj<GameState['director']>({
    tension: amount,
    phase: oneOf(0, 1, 2, 3),
    t: amount,
    quiet: amount,
    call: maybe(obj({ x: point, y: point, t: amount, n: int(0, 1000) })),
  }),
  night: obj<GameState['night']>({
    waves: list(obj({ at: amount, budget: amount, ways: list(num(-100, 100), 32, 1), state: oneOf(0, 1, 2) }), 50),
    queue: list(int(0, 1e4), 50_000),
    warned: int(0, 50),
    killed: count,
    spawned: count,
    left: count,
    hurt: count,
    carry: amount,
    home: amount,
    calm: bool,
    trail: obj({ x: point, y: point }),
  }),
  regions: list(obj({ asleep: amount, awake: amount, live: bool, cleared: count }), REGIONS + 1, REGIONS + 1),
  story: obj<GameState['story']>({
    notes: numbers,
    flags: table(count, 20_000),
    events: list(obj({ kind: word, at: count, state: int(-1, 99), x: point, y: point, n: count }), 200),
    seen: list(word, 1000),
    quest: int(0, QUEST_IDS.length - 1),
  }),
  dialog: maybe(dialog),
  news: list(obj({ key: word, args: table(value, 20), day, t: amount }), 200),
  report: list(obj({ day, kills: count, damage: count, built: count, people: count, searched: count }), 1000),
  achievements: list(oneOf(...ACHIEVEMENT_IDS), 100),
});

/** What one part says about another. */
function agree(s: GameState): void {
  const { player: p, night } = s;
  const numbered = (all: readonly ({ id: number } | null)[]): boolean => all.every((o, i) => !o || o.id === i);
  demand(numbered(s.structures) && numbered(s.people) && numbered(s.vehicles), 'numbers and places differ');
  demand(p.vehicle < s.vehicles.length && (p.mode !== 'drive' || p.vehicle >= 0), 'no such vehicle');
  demand(p.carrying < s.people.length, 'nobody to carry');
  demand(s.base.bed < s.structures.length, 'no such bed');
  demand(night.warned <= night.waves.length && (night.queue.length === 0 || night.warned > 0), 'no such wave');
  demand(Math.max(0, ...s.zombies.prey) <= s.people.length, 'nobody to hunt');
}

/** Returns a clean copy of a state or throws. Whatever passes can be played. */
export function validate(v: unknown): GameState {
  const s = check(state, v);
  agree(s);
  return s;
}
