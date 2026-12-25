/** Speeds are pixels per second, times are seconds, cost and weight belong to the wave shop. */
export interface ZombieDef {
  hp: number;
  speed: number;
  damage: number;
  every: number;
  /** Damage to structures per blow. */
  breaks: number;
  cost: number;
  weight: number;
  firstDay: number;
  radius: number;
  mass: number;
  height: number;
}

const z = (
  hp: number,
  speed: number,
  damage: number,
  every: number,
  breaks: number,
  cost: number,
  weight: number,
  firstDay: number,
  radius = 4.5,
  mass = 1,
  height = 20,
): ZombieDef => ({ hp, speed, damage, every, breaks, cost, weight, firstDay, radius, mass, height });

export const ZOMBIE_KINDS = [
  'walker',
  'runner',
  'crawler',
  'screamer',
  'spitter',
  'boomer',
  'armored',
  'giant',
  'shade',
  'shepherd',
] as const;
export type ZombieKind = (typeof ZOMBIE_KINDS)[number];

export const ZOMBIES: Record<ZombieKind, ZombieDef> = {
  // Half the health and cost of the first draft, so a lit walker falls to one blow and crowds look like crowds.
  walker: z(30, 34, 10, 1, 4, 0.5, 100, 1),
  runner: z(45, 78, 8, 0.8, 3, 2, 16, 2),
  crawler: z(30, 26, 14, 1.2, 2, 1, 10, 2, 4.5, 0.8, 8),
  screamer: z(50, 48, 0, 1, 0, 4, 4, 3),
  spitter: z(70, 40, 12, 2, 8, 3, 9, 4),
  boomer: z(90, 30, 60, 1, 150, 3, 8, 5, 6.5, 2, 22),
  armored: z(140, 32, 12, 1, 5, 4, 8, 6, 5, 1.6),
  giant: z(600, 44, 30, 1.5, 40, 12, 4, 6, 8, 6, 33),
  shade: z(80, 90, 14, 0.9, 4, 5, 8, 7),
  shepherd: z(2500, 36, 35, 1.6, 40, 40, 0, 10, 10, 12, 44),
};

/** What light does to them. Levels run from 0 to 1. */
export const LIGHT_RULE = {
  bright: 0.5,
  dark: 0.15,
  brightSpeed: 0.65,
  brightDamage: 1.25,
  darkSpeed: 1.25,
  daySpeed: 0.85,
  daySight: 0.7,
  shadeBrightSpeed: 0.15,
  shadeBrightDamage: 2,
  shepherdBrightSpeed: 0.45,
} as const;

export const SENSES = {
  sight: 140,
  sightLit: 210,
  sightHidden: 55,
  /** Half of the 110 degree field of view, as a cosine. */
  fovCos: 0.5736,
  /** Closer than this they notice you whatever way they look. */
  touch: 26,
  loseAfter: 5,
  /** Crouching by day or in half light. */
  crouch: 0.65,
  car: 260,
  /** People of the base are noticed from here. */
  people: 90,
  /** One that sees something stirs its neighbours. */
  stir: 64,
} as const;

/** How they move and hit. */
export const GAIT = {
  wander: 0.38,
  search: 0.75,
  climb: 0.35,
  /** Every zombie is a little faster or slower than its kind. */
  variance: 0.12,
  turn: 7,
  windup: 0.35,
  /** Space between two bodies when a blow is started, and the bit more that still counts when it lands. */
  reach: 5,
  slack: 5,
  searchTime: 4,
  giveUp: 24,
} as const;

export const SPECIAL = {
  screamWindup: 1.5,
  screamRadius: 700,
  screamRest: 14,
  spitRange: 150,
  spitSpeed: 130,
  /** The gob is in the air at least this long, and a ring shows where it will come down. */
  spitFlight: 1,
  /** More than this many gobs are never on their way at once, however many spitters there are. */
  spitsAtOnce: 2,
  acidRadius: 12,
  /** The gob itself hits a little wider than the puddle it leaves. */
  acidSplash: 17,
  acidTime: 4,
  acidDamage: 8,
  /** Share of it for the player's people, who see a gob only at the last moment (PEOPLE.heed). */
  acidPeople: 0.5,
  boomRadius: 48,
  boomZombie: 60,
  boomFuse: 0.8,
  armorBlock: 0.7,
  chargeSpeed: 140,
  chargeRange: 150,
  chargeTime: 1.6,
  chargeStun: 2,
  chargeRest: 6,
  auraRadius: 160,
  auraSpeed: 1.2,
  /** The shepherd roars when his health falls past these shares, and the fuse of the base blows. */
  roarAt: [0.75, 0.5, 0.25],
  roarWindup: 2,
  /** A flare or a bomb this close to him breaks the roar while his staff is up. */
  roarBreak: 48,
  /** Seconds of a bright beam that stir and wake a sleeper. */
  beamStir: 0.6,
  beamWake: 1.5,
  legShotCrawler: 0.15,
  biteChance: 0.25,
  /** Only these have teeth that infect. */
  biters: ['walker', 'runner', 'crawler', 'armored', 'shade'],
  bleedChance: 0.3,
  /** So many seconds from the start of a new game no blow and no bite takes a beginner below this health. */
  mercyTime: 90,
  mercyHealth: 40,
  maxPerEdge: 3,
  /** So far around them they look for what has called them, and so many seconds they hold the horn against a truck. */
  sourceRange: 90,
  hornGrudge: 12,
  /** Each of those who stand on an alarm clock makes it run out this much faster. */
  clockTread: 0.33,
} as const;

/** Tempo of the days: how the director lets danger rise and fall while the player is out. */
export const DIRECTOR = {
  perDamage: 1.6,
  /** Per second for everybody who hunts within `near`, and more for those at arm's length. */
  perHunter: 1.1,
  perBrawl: 9,
  near: 260,
  brawl: 48,
  fall: 4,
  peakAt: 70,
  restAt: 22,
  peak: [3, 5],
  rest: [30, 45],
  /** Seconds between two groups while tension rises, and how long it may take before it gives up. */
  pause: [11, 19],
  patience: 80,
  group: [2, 5],
  /** Groups stay away when this many are around already, plus some per danger. */
  crowd: [8, 4],
  near0: 380,
  far0: 560,
  /** Share of rests that bring a find, and share that bring a far sound. */
  gift: 0.4,
  sound: 0.45,
  /** Seconds between the far scream and the group a hot cell calls, and how far from the cell it starts out. */
  callDelay: 8,
  callFrom: [360, 640],
  /** So many seconds longer than others they go on looking for the place, however long the way around the houses. */
  callPatience: 60,
} as const;
