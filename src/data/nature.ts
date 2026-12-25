import type { ItemId } from './items.ts';

/** How a vehicle handles. Speed, strength and size stand in vehicles.ts. */
export interface Handling {
  /** Radius of the tightest circle in pixels; it is only reached at walking pace. */
  radius: number;
  /** Sideways pull at which the front wheels give up. It sets the circle at high speed. */
  bite: number;
  /** Sideways pull the tyres hold on dry asphalt. Below `bite` the tail starts to slide. */
  hold: number;
  /** Seconds from wheels straight to full lock. */
  lock: number;
  /** Share of the top speed that is left when the driver points exactly sideways. */
  corner: number;
  /** Extra slowing down while rolling freely, in pixels per second squared. */
  roll: number;
  /** Share of the accelerating force that is gone at top speed. */
  fade: number;
}

export const TRUCK_FEEL: Handling = {
  radius: 34,
  bite: 330,
  hold: 420,
  lock: 0.26,
  corner: 0.46,
  roll: 14,
  fade: 0.55,
};
export const BIKE_FEEL: Handling = {
  radius: 20,
  bite: 360,
  hold: 520,
  lock: 0.12,
  corner: 0.6,
  roll: 22,
  fade: 0.5,
};

export const DRIVING = {
  /** Pointing further back than this many radians means braking and then reversing. */
  backAt: 2.15,
  /** Once it rolls backwards the driver has to point this far to the front to stop that. */
  frontAt: 1.7,
  /** Seconds of going backwards after which the driver turns round, if there is room. */
  patience: 0.9,
  /** Seconds one press of the handbrake holds, what it takes off per second, and what grip it leaves. */
  handbrake: 0.3,
  handbrakeSlow: 70,
  handbrakeHold: 0.3,
  handbrakeTurn: 1.55,
  /** Share of the swing that a slide hands back as speed ahead when the tyres bite again. */
  carry: 0.8,
  /** Share of the brakes that lifting the foot uses when a corner is coming up. */
  lift: 0.7,
  /** Sideways speed at which tyres start to squeal, and seconds between two squeals. */
  skidFrom: 34,
  skidEvery: 0.18,
  /** Seconds between two pulses of engine noise. */
  noiseEvery: 0.5,
  idleNoise: 0.6,
  idleFuel: 0.25,
  /** Standing vehicles roll out with this. */
  parked: 240,
  /** Faster than this nobody gets out; the driver brakes first. */
  getOut: 24,
  /** Seconds a vehicle backs off by itself when its nose is against a wall and the way leads sideways. */
  backOff: 0.55,
  /** Seconds it pulls ahead by itself when its tail is against a wall and the way past that leads forward. */
  pullAhead: 0.9,
  /** Seconds after touching a wall in which the wish into it is bent along it, unless that points further back than this. */
  along: 0.14,
  past: 1.75,
  bikeReverse: 26,
  bikeDrag: 0.45,
  /** Bicycle: share of the speed that survives brushing past somebody. */
  brush: 0.55,
} as const;

/** A truck that is stuck between trees or wrecks and gets nowhere, whatever the driver does. */
export const WEDGE = {
  /**
   * Play it may have there, in pixels, and seconds of pushing in different directions until it comes free.
   * Seconds in which it does not move at all count double.
   */
  play: 12,
  after: 8,
  still: 6,
  /** How far away the free place is at least, how much further each time it gets caught again, and how far it looks. */
  near: 12,
  more: 10,
  look: 60,
  /** Room the truck needs there, ahead or behind it, to get going again. */
  run: [8, 16, 24],
  /** Speed at which it slides there. */
  pace: 80,
  /** Caught again within this distance counts as the same place. */
  clear: 30,
} as const;

/** Bumping into things. Speeds are the part of the speed that points at the obstacle. */
export const CRASH = {
  from: 45,
  /** Hit points per pixel per second above `from`. */
  harm: 0.35,
  /** A bumper takes this much of it away. */
  bumper: 0.5,
  bounceWall: 0.14,
  bounceSolid: 0.34,
  /** How much of a hit at one end turns the body, and the fastest spin it can give, in radians per second. */
  twist: 0.45,
  twistMost: 2.2,
  /** Trees and posts are round for vehicles, and at least this share of the push goes sideways. */
  post: 4.5,
  glance: 0.3,
  noise: [120, 330],
  /** Damage on doors, fences and shutters, and on the own walls, per pixel per second. */
  ram: 1.75,
  ramFrom: 26,
  ramBuilt: 0.6,
  /** Share of the speed lost per hit point of what was broken, with a floor and a ceiling. */
  loss: 1 / 520,
  lossMin: 0.05,
  lossMax: 0.6,
  /** Share of those hit points that dents the truck. */
  dent: 0.05,
  /** Bodies heavier than this stop the truck like a wall would. */
  heavy: 3,
  heavyKeep: 0.45,
  /** Push on a body that is run over: fixed part, part per speed, and how far off the line it flies. */
  throwBase: 150,
  throwSpeed: 1.25,
  throwSide: 0.75,
  /** Ticks before the same body can be hit again. */
  again: 26,
  /** Bicycle: points the fall costs, and what somebody takes who is ridden into. */
  fall: [4, 11],
  bikeHit: 14,
  /** Seconds the engine smokes after it gave up. */
  smoke: 120,
} as const;

export const MOTOR = {
  /** Condition the truck is found in, as a share. */
  foundHp: 0.55,
  /** Seconds of battery needed to turn the engine over. */
  start: 12,
  /** Battery seconds won back per second with the engine running, and at rest with the lights off. */
  charge: 5,
  recover: 0.2,
  /** Seconds left when the driver is told. */
  lowBattery: 60,
  lowFuel: 1,
  /** Below this daylight the headlights go on by themselves when somebody gets in. */
  autoLights: 0.45,
  /** Seconds of work: battery, tyre, one can of fuel, one plate of metal. */
  fitBattery: 2.2,
  fitTyre: 3,
  pour: 0.8,
  weld: 1.2,
  hornEvery: 1,
  bell: 130,
} as const;

/** The course of the weather over a day, next to the odds in weather.ts. Shares count along the daylight hours. */
export const DAY_SKY = {
  /** New weather comes up within this many seconds after dawn. */
  morning: 40,
  /** Chance that the day has a spell of other weather, when it starts and how long it lasts. */
  spell: 0.45,
  spellFrom: [0.3, 0.55],
  spellFor: [0.2, 0.35],
  /** The first evening brings rain, this many seconds after sunset begins. */
  firstRain: 14,
  /** Thunder announces a red night at this share of the day. */
  farThunder: 0.6,
  farStrength: 0.25,
  strength: [0.55, 1],
  /** Lightning: seconds from the flash to the thunder, and the single rise and fall of the light. */
  delay: 1,
  rise: 0.08,
  fade: 0.6,
  /** How much rain falls in each kind of weather, for picture and sound. */
  rain: { clear: 0, rain: 0.65, fog: 0, storm: 1, snow: 0 },
} as const;

export type ChopKind =
  'pine' | 'tree' | 'deadTree' | 'fruitTree' | 'hazel' | 'tornPine' | 'logs' | 'fallenTree' | 'woodpile' | 'lumber';

export interface ChopDef {
  blows: number;
  wood: readonly [number, number];
  /** Falls over; lying wood is only split. */
  falls: boolean;
  stump: boolean;
}

/** What an axe can do something with. The place in this list goes out with Ev.Chop, see `CHOP_KINDS`. */
// prettier-ignore
export const CHOPS: Record<ChopKind, ChopDef> = {
  pine:       { blows: 5, wood: [7, 9], falls: true,  stump: true },
  tree:       { blows: 6, wood: [6, 9], falls: true,  stump: true },
  deadTree:   { blows: 4, wood: [6, 7], falls: true,  stump: true },
  fruitTree:  { blows: 4, wood: [4, 6], falls: true,  stump: true },
  hazel:      { blows: 2, wood: [2, 3], falls: true,  stump: false },
  tornPine:   { blows: 4, wood: [6, 8], falls: false, stump: false },
  // These are searched by hand first; the axe gets the rest out of them.
  logs:       { blows: 3, wood: [3, 5], falls: false, stump: false },
  fallenTree: { blows: 4, wood: [4, 6], falls: false, stump: false },
  woodpile:   { blows: 2, wood: [2, 3], falls: false, stump: false },
  lumber:     { blows: 3, wood: [3, 5], falls: false, stump: false },
};
export const CHOP_KINDS = Object.keys(CHOPS) as ChopKind[];

export const CHOP = {
  /** Seconds per blow, and the share of it after which the blow lands. */
  blow: 0.62,
  lands: 0.3,
  /** Share of the axe's breath one blow costs. */
  breath: 0.6,
  /** Distance from which a trunk is hit. */
  near: 26,
  /** A falling tree: seconds until it lies, how far it reaches, how wide it is, how loud, and what it does to bodies. */
  fall: 0.9,
  reach: 40,
  wide: 9,
  noise: 170,
  damage: 95,
  /** The wood lies in this many heaps along the trunk, the first one this far from the stump. */
  heaps: 3,
  first: 13,
} as const;

/** Late shoots on the terraces. Most leaves are too old in October. */
export const TEA = { time: 1.8, chance: 0.4, near: 20, rest: 3, perDay: 4 } as const;

export const WATER = {
  time: 1.2,
  /** Bottles a day from one well, one spring, and from all open banks together. */
  well: 2,
  spring: 4,
  shore: 3,
  /** Distance from which a hand reaches the water. */
  reach: 22,
} as const;

export type Catch = 'fish' | 'big' | 'none' | 'boot' | 'metal' | 'bottle' | 'tackle';
export const FISHING = {
  time: 10,
  perDay: 3,
  /** The float lies this far out, nearer where the water is narrow, and dips for the last seconds. */
  cast: 50,
  castLeast: 14,
  bite: 1.1,
  /** Somebody without a rod is told once what the place is good for, from this distance. */
  hint: 40,
  // prettier-ignore
  table: [
    { what: 'fish',   weight: 66, item: 'food',  n: 1 },
    { what: 'big',    weight:  9, item: 'food',  n: 2 },
    { what: 'none',   weight:  7, item: null,    n: 0 },
    { what: 'boot',   weight:  5, item: 'cloth', n: 1 },
    { what: 'metal',  weight:  5, item: 'metal', n: 2 },
    { what: 'bottle', weight:  4, item: 'flare', n: 1 },
    { what: 'tackle', weight:  4, item: 'parts', n: 1 },
  ] as readonly { what: Catch; weight: number; item: ItemId | null; n: number }[],
} as const;

export type ForageKind = 'tree' | 'fruitTree' | 'kale' | 'corn' | 'pumpkins' | 'beanPoles';

/**
 * Small finds: chestnuts under broad trees and what the gardens still hold in October. A plant has
 * something on a day or it does not. No wild mushrooms: nobody should get ideas.
 */
export const FORAGE = {
  time: 1,
  near: 24,
  perDay: 3,
  /** Chestnuts lie this far from the trunk. */
  aside: 10,
  // prettier-ignore
  chance: { tree: 0.05, fruitTree: 0.3, kale: 0.12, corn: 0.05, pumpkins: 0.09, beanPoles: 0.08 } as Record<ForageKind, number>,
} as const;

export type AnimalKind = 'rabbit' | 'deer' | 'crow' | 'gull' | 'cat';

export interface AnimalDef {
  walk: number;
  run: number;
  radius: number;
  hp: number;
  /** Notices a person from this far, and a crouching one from this share of it. */
  sight: number;
  crouch: number;
  /** Walks this far from home. */
  roam: number;
  /** Seconds of rest between two short walks, and seconds a flight lasts. */
  rest: readonly [number, number];
  flee: readonly [number, number];
  food: readonly [number, number];
  /** Pixels between two pictures of the legs, and how high it leaps, walking and running. */
  stride: number;
  leap: readonly [number, number];
}

// prettier-ignore
export const ANIMALS: Record<AnimalKind, AnimalDef> = {
  rabbit: { walk: 34, run: 138, radius: 3, hp: 10, sight: 78,  crouch: 0.5,  roam: 46, rest: [1.2, 5], flee: [1.4, 2.6], food: [1, 1], stride: 7, leap: [2, 5] },
  deer:   { walk: 24, run: 158, radius: 6, hp: 55, sight: 135, crouch: 0.55, roam: 90, rest: [2.5, 8], flee: [2.2, 3.8], food: [2, 3], stride: 9, leap: [0, 6] },
  crow:   { walk: 18, run: 120, radius: 2, hp: 5,  sight: 62,  crouch: 0.6,  roam: 26, rest: [0.6, 3], flee: [3.4, 4.6], food: [0, 0], stride: 5, leap: [2, 0] },
  gull:   { walk: 15, run: 112, radius: 2, hp: 5,  sight: 54,  crouch: 0.6,  roam: 30, rest: [0.8, 4], flee: [3.6, 5],   food: [0, 0], stride: 5, leap: [0, 0] },
  cat:    { walk: 30, run: 122, radius: 3, hp: 30, sight: 44,  crouch: 0,    roam: 70, rest: [2, 9],   flee: [1, 1.8],   food: [0, 0], stride: 6, leap: [0, 2] },
};

export const HERDS = {
  /** Heads per marked place. */
  rabbits: [2, 3],
  deer: [1, 2],
  /** Share of the clearings that belong to deer. */
  deerShare: 0.45,
  crows: [3, 6],
  gulls: [2, 4],
  /** Stray cats in the whole town; the first one lives at the station. */
  cats: 6,
  catsLive: ['station', 'market', 'houses', 'houses', 'school', 'market'],
  /** Distance of the members of a group from its middle. */
  spread: 34,
  /** Only animals this close to the player move, and only out of this distance they change with the day. */
  live: 620,
  unseen: 460,
  /** Days until a hunted animal is replaced by another one. */
  back: 2,
  /** They look around this often, in ticks, and turn this fast, in radians per second. */
  look: 9,
  turn: 9,
  /** Zombies are noticed from this share of the sight, a car from this multiple of it. */
  fearOfZombies: 0.6,
  fearOfCars: 1.7,
  /** From this multiple of the sight they raise the head and watch. */
  watch: 1.5,
  /** A noise scares animals within this share of its radius, cats only when it is louder than this. */
  ears: 0.55,
  catNerves: 105,
  /** Wounded animals keep this share of their speed. */
  limp: 0.55,
  /** Seconds a hunted animal lies there. */
  lies: 45,
  /** A car faster than this kills what does not get away. */
  carKills: 60,
} as const;

export const BIRDS = {
  /** One bird that flies up takes the others within this distance with it. */
  flock: 90,
  /** What a startled flock gives away. */
  noise: 150,
  /** Climbing speed, height of flight, and seconds until the birds come back. */
  rise: 46,
  height: 74,
  away: [28, 55],
  /** They come in from this far and touch down when nobody is within this multiple of their sight. */
  from: 330,
  safe: 1.6,
  /** Beats of the wings per second, climbing and gliding. */
  beat: 9,
  /** Below this daylight they are at their roost. */
  dark: 0.3,
  /** Heads in a flock that something else startles. */
  strangers: [4, 7],
} as const;

export const CAT = {
  /** Seconds it takes to stroke a cat. */
  pet: 1.4,
  /** Comes over to somebody who stands still within this distance, this often, and stops this close. */
  curious: 95,
  trust: 0.55,
  close: 13,
  /** Lines it can bring to the player's lips. */
  lines: 4,
} as const;
