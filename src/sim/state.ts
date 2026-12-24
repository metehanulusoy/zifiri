import type { Difficulty, Mode } from '../data/game.ts';
import type { ItemId } from '../data/items.ts';
import type { Job, Role } from '../data/people.ts';
import type { StructureKind } from '../data/structures.ts';
import type { WeatherKind } from '../data/weather.ts';

/** Grows by one whenever saved data changes shape; core/save.ts knows how to lift older ones. */
export const SAVE_VERSION = 1;

/** A slot's content. Weapons carry their condition, loaded rounds and extras. */
export interface Stack {
  id: ItemId;
  n: number;
  q?: number;
  mag?: number;
  mods?: ItemId[];
  /** Shots the silencer survives, seconds a lit thing lasts. */
  left?: number;
}
export type Slots = (Stack | null)[];

export type PlayerMode = 'free' | 'roll' | 'vault' | 'act' | 'drive' | 'sleep' | 'dead';

/** Something that takes time while the player stands still. */
export interface Action {
  kind: string;
  id: number;
  t: number;
  total: number;
  /** Bag slot in use, for eating and bandaging. */
  slot: number;
}

/** What pressing the interact key would do right now. */
export interface Focus {
  kind: string;
  id: number;
  x: number;
  y: number;
  /** Text key, see i18n; `arg` is another key or a plain value. */
  label: string;
  arg: string;
  /** Seconds it takes; 0 is instant. */
  hold: number;
}

export interface Player {
  x: number;
  y: number;
  px: number;
  py: number;
  vx: number;
  vy: number;
  /** Where the player looks and shoots. */
  angle: number;
  mode: PlayerMode;
  crouch: boolean;
  running: boolean;
  hp: number;
  stamina: number;
  staminaWait: number;
  food: number;
  water: number;
  sleep: number;
  infection: number;
  wet: number;
  /** Seconds without light. */
  dark: number;
  bleed: number;
  /** Ticks the aim has been steady, seconds until the next blow or shot, seconds left of reloading. */
  steady: number;
  /** Direction the steady aim rests on, and seconds a click is remembered while the arms are still busy. */
  aimed: number;
  want: number;
  cool: number;
  reload: number;
  /** Progress of the current swing 0..1, then 1. */
  swing: number;
  rollT: number;
  rollX: number;
  rollY: number;
  safe: number;
  vault: { x0: number; y0: number; x1: number; y1: number; t: number } | null;
  action: Action | null;
  focus: Focus | null;
  /** Six quick slots first, then the bag. */
  slots: Slots;
  hot: number;
  gear: ItemId | null;
  bag: ItemId | null;
  /**
   * Flashlight: owned, switched on, seconds of battery, turned down (short and weak, but it wakes nobody), and the
   * seconds its button has been down, negative when it was dark before.
   */
  light: { owned: boolean; on: boolean; charge: number; dim: boolean; press: number };
  /** Seconds left on the torch in the free hand. */
  torch: number;
  carrying: number;
  vehicle: number;
  /** Open chest, trunk or trader. */
  box: { kind: 'chest' | 'vehicle' | 'prop' | 'body' | 'trade'; id: number } | null;
  xp: number;
  level: number;
  skills: string[];
  gifts: number[];
  /** Skill choices still to be made and the cards on the table. */
  picks: number;
  offer: string[];
  lastBreath: number;
  stats: Record<string, number>;
}

/** Zombies live in flat arrays; index = identity while alive[i] is 1. */
export interface ZombiePool {
  n: number;
  alive: Uint8Array;
  kind: Uint8Array;
  look: Uint8Array;
  state: Uint8Array;
  region: Uint8Array;
  flags: Uint16Array;
  x: Float32Array;
  y: Float32Array;
  px: Float32Array;
  py: Float32Array;
  vx: Float32Array;
  vy: Float32Array;
  angle: Float32Array;
  hp: Float32Array;
  /** Where it is heading when it cannot see the player. */
  tx: Float32Array;
  ty: Float32Array;
  /** Seconds in the current state, until the next blow, of being pushed, of burning, of special moves. */
  t: Float32Array;
  cool: Float32Array;
  push: Float32Array;
  burn: Float32Array;
  special: Float32Array;
  /** Seconds since it last knew where the player was. */
  lost: Float32Array;
  walked: Float32Array;
  flash: Float32Array;
  /** Point it walks to right now, a few steps along its way. */
  gx: Float32Array;
  gy: Float32Array;
  /** What it wants to break: edge key + 1, or -(structure id + 1), 0 for nothing. */
  goal: Int32Array;
  /** Whom it is after: 0 the player, n the person with id n - 1. */
  prey: Uint8Array;
  /** Plans in a row that led nowhere. */
  stuck: Uint8Array;
}

export const ZState = { Sleep: 0, Wander: 1, Investigate: 2, Chase: 3, Attack: 4, Stun: 5 } as const;

export const ZFlag = {
  /** Came with a night wave and heads for the base. */
  Wave: 1,
  /** Heading for a point that everybody was called to. */
  Lured: 2,
  Lying: 4,
  /** Carries the player's old bag. */
  Old: 8,
  Preparing: 16,
  Charging: 32,
  Climbing: 64,
  Indoors: 128,
  Migrating: 256,
  /** Light level under it: bright, dark. */
  Bright: 512,
  Dark: 1024,
  /** Standing out of the light, waiting for the wave. */
  Gathering: 2048,
  Slowed: 4096,
  Shepherded: 8192,
  /** Out in the daylight. */
  Day: 16384,
  /** Follows the player's tracks instead of the way to the base. */
  Hunter: 32768,
} as const;

export const MAX_ZOMBIES = 640;

export function createZombies(): ZombiePool {
  const f = (): Float32Array => new Float32Array(MAX_ZOMBIES);
  const b = (): Uint8Array => new Uint8Array(MAX_ZOMBIES);
  return {
    n: 0,
    alive: b(),
    kind: b(),
    look: b(),
    state: b(),
    region: b(),
    flags: new Uint16Array(MAX_ZOMBIES),
    x: f(),
    y: f(),
    px: f(),
    py: f(),
    vx: f(),
    vy: f(),
    angle: f(),
    hp: f(),
    tx: f(),
    ty: f(),
    t: f(),
    cool: f(),
    push: f(),
    burn: f(),
    special: f(),
    lost: f(),
    walked: f(),
    flash: f(),
    gx: f(),
    gy: f(),
    goal: new Int32Array(MAX_ZOMBIES),
    prey: b(),
    stuck: b(),
  };
}

/** Flying things: arrows, acid, bottles, bombs. */
export interface Shot {
  kind: 'arrow' | 'acid' | 'molotov' | 'pipebomb' | 'clock' | 'flare';
  x: number;
  y: number;
  z: number;
  px: number;
  py: number;
  vx: number;
  vy: number;
  vz: number;
  /** Seconds left, damage, 0 = the player, 1 = a zombie. */
  t: number;
  damage: number;
  from: number;
}

/** Areas that do something for a while. */
export interface Patch {
  kind: 'fire' | 'acid' | 'flare' | 'clock' | 'candle' | 'smoke' | 'bomb';
  x: number;
  y: number;
  radius: number;
  t: number;
  total: number;
}

export interface Drop {
  x: number;
  y: number;
  stack: Stack;
  t: number;
}

export interface Body {
  x: number;
  y: number;
  kind: number;
  look: number;
  angle: number;
  t: number;
  searched: boolean;
}

/** The player's old body, walking around with the bag. */
export interface Relic {
  zombie: number;
  day: number;
  slots: Slots;
  gear: ItemId | null;
  bag: ItemId | null;
}

export interface Structure {
  id: number;
  kind: StructureKind;
  /** Tile. Edge structures stand on its north edge when rot is 0, on its west edge when rot is 1. */
  x: number;
  y: number;
  rot: number;
  hp: number;
  on: boolean;
  powered: boolean;
  /** Beam or barrel direction. */
  angle: number;
  /** Generator fuel, campfire seconds, turret nails, torch seconds; how warm a floodlight is, 0..1. */
  fuel: number;
  level: number;
  /** Uses left on spikes, crops or water waiting to be collected. */
  uses: number;
  t: number;
  store: Slots | null;
}

export interface Person {
  id: number;
  role: Role;
  /** Index into the name and background lists. */
  who: number;
  x: number;
  y: number;
  px: number;
  py: number;
  angle: number;
  hp: number;
  /** waiting: still out there; follow: walks with the player; base; away: scavenging; carried. */
  state: 'waiting' | 'follow' | 'base' | 'away' | 'carried' | 'dead' | 'gone';
  job: Job;
  region: number;
  morale: number;
  hurt: boolean;
  /** 0 healthy, 1 hides a bite, 2 known, 3 in quarantine. */
  bite: number;
  biteDay: number;
  cool: number;
  hunger: number;
  tx: number;
  ty: number;
}

export interface Vehicle {
  id: number;
  kind: 'truck' | 'bike';
  x: number;
  y: number;
  px: number;
  py: number;
  vx: number;
  vy: number;
  angle: number;
  speed: number;
  hp: number;
  fuel: number;
  battery: number;
  hasBattery: boolean;
  hasTyre: boolean;
  engine: boolean;
  lights: boolean;
  bumper: boolean;
  spot: boolean;
  bed: boolean;
  store: Slots;
}

export interface Box {
  items: Slots;
  /** Day it was searched, for refilling in endless mode. */
  day: number;
}

export interface Wave {
  /** Seconds after nightfall. */
  at: number;
  budget: number;
  ways: number[];
  state: 0 | 1 | 2;
}

export interface Night {
  waves: Wave[];
  /** Who still has to appear: kind index + way * number of kinds. */
  queue: number[];
  warned: number;
  killed: number;
  spawned: number;
  left: number;
  hurt: number;
  /** Budget the last wave could not spend. */
  carry: number;
  /** Seconds the player spent near the base tonight. */
  home: number;
  /** The last wave is dead and nobody is near: time may run faster. */
  calm: boolean;
}

export function createNight(): Night {
  return {
    waves: [],
    queue: [],
    warned: 0,
    killed: 0,
    spawned: 0,
    left: 0,
    hurt: 0,
    carry: 0,
    home: 0,
    calm: false,
  };
}

export interface Dialog {
  kind: string;
  /** Person, note or structure it is about. */
  id: number;
  options: number;
  data: Record<string, number | string>;
}

export interface CustomRules {
  count: number;
  speed: number;
  loot: number;
  night: number;
}

export interface GameState {
  version: number;
  seed: number;
  mode: Mode;
  difficulty: Difficulty;
  oneLife: boolean;
  custom: CustomRules;
  /** Phones run with fewer active zombies. */
  cap: number;
  tick: number;
  /** Day number from 1, ticks since dawn. */
  day: number;
  t: number;
  over: '' | 'dead' | 'won';
  ending: string;
  rng: Record<string, number[]>;
  player: Player;
  zombies: ZombiePool;
  shots: Shot[];
  patches: Patch[];
  drops: Drop[];
  bodies: Body[];
  relics: Relic[];
  structures: (Structure | null)[];
  people: Person[];
  vehicles: Vehicle[];
  /** Changes to the generated world: layer * 2^20 + index -> value. */
  edits: Map<number, number>;
  /** Damage on doors, windows and fences, by the same key. */
  edgeHp: Map<number, number>;
  /** Searched furniture by prop index. */
  boxes: Map<number, Box>;
  heat: Float32Array;
  base: {
    x: number;
    y: number;
    bed: number;
    level: number;
    moved: number;
    /** Points of the lights burning now, what they have wasted since the last wave, seconds the yard has been empty. */
    glow: number;
    trace: number;
    traceT: number;
    order: string[];
    street: boolean;
    fuse: boolean;
    /** Lamps the master switch has put out, -1 for the street line. */
    resting: number[];
    /** Names of the dead on the wall. */
    wall: { who: number; role: Role; day: number }[];
  };
  sky: {
    now: WeatherKind;
    next: WeatherKind;
    /** 0..1 progress from now to next. */
    blend: number;
    tomorrow: WeatherKind;
    thunder: number;
    flash: number;
    /** Seconds that noise stays drowned. */
    cover: number;
    plan: { at: number; kind: WeatherKind }[];
  };
  director: {
    tension: number;
    /** 0 rising, 1 peak, 2 fading, 3 rest. */
    phase: 0 | 1 | 2 | 3;
    t: number;
    quiet: number;
    /** A horde called by heat: it arrives `t` seconds after the far scream. */
    call: { x: number; y: number; t: number; n: number } | null;
  };
  night: Night;
  /** Zombies counted in regions that are too far away to live. */
  regions: { asleep: number; awake: number; live: boolean; cleared: number }[];
  story: {
    notes: number[];
    flags: Record<string, number>;
    /** Planned happenings of the day: what, tick of the day, state. */
    events: { kind: string; at: number; state: number; x: number; y: number; n: number }[];
    seen: string[];
    quest: number;
  };
  dialog: Dialog | null;
  /** Lines for the message list: text key and values. */
  news: { key: string; args: Record<string, string | number>; day: number; t: number }[];
  /** One row per finished day for the final report. */
  report: { day: number; kills: number; damage: number; built: number; people: number; searched: number }[];
  achievements: string[];
}
