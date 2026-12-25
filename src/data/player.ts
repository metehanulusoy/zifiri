export const PLAYER = {
  walk: 62,
  run: 100,
  crouch: 34,
  accel: 720,
  friction: 900,
  radius: 4.5,
  hp: 100,
  stamina: 100,
  runCost: 12,
  rollCost: 25,
  staminaBack: 14,
  staminaWait: 1,
  rollTime: 0.32,
  rollSpeed: 190,
  rollSafe: 0.2,
  reach: 28,
  /** So many pixels further away counts what lies beside the player, and twice as many what lies behind him. */
  turn: 12,
  vaultTime: 0.55,
  /** Working with the hands, wading through wire. */
  busySpeed: 0.4,
  wireSpeed: 0.6,
  /** Pixels between two footfalls. */
  stride: 21,
  bleedPerSecond: 1,
  bleedStops: 30,
  carrySpeed: 0.6,
} as const;

export const NEEDS = {
  foodPerDay: 33,
  waterPerDay: 50,
  sleepPerDay: 40,
  /** Seconds between lost health points at zero. */
  starveEvery: 5,
  thirstEvery: 4,
  sleepGain: 0.67,
  warnAt: 40,
  badAt: 20,
  fitAt: 60,
  fitBonus: 1.1,
  biteInfection: 8,
  infectionRunsAt: 25,
  infectionUp: 1 / 60,
  infectionDown: 0.5 / 60,
  antibiotic: 40,
  wetPerSecond: 2.2,
  dryPerSecond: 0.6,
  dryAtFire: 9,
  coldAt: 55,
  coldStamina: 0.5,
  fearAfter: 20,
  fearNoise: 40,
  darkBelow: 0.15,
} as const;

export const WAKE = {
  hp: 60,
  needs: 40,
  infection: 20,
  /** Dying by day costs two hours. */
  daySkip: 65,
  /**
   * Every point of budget left when somebody dies at night costs the weakest walls this much. A night that was held to
   * its end costs them 10 to 28 per point and the ammunition on top, so to die in it is never the cheaper way.
   */
  nightHarm: 30,
  /** Nobody stands closer to the bed than this when the player wakes; how far they have wandered off at most. */
  clear: 200,
  yard: 420,
  bodies: 3,
  hurtChance: 0.2,
} as const;

export const NOISE = {
  crouch: 14,
  bow: 40,
  walk: 45,
  crowbar: 70,
  run: 110,
  nailgun: 160,
  generator: 200,
  doorBreak: 200,
  glass: 240,
  engine: 380,
  search: 45,
  build: 120,
  repair: 90,
  vault: 60,
  horn: 800,
  scream: 700,
  acid: 60,
  chop: 110,
  bike: 60,
  talk: 40,
  boom: 300,
  siren: 900,
  door: 60,
  garage: 200,
  miss: 24,
  behindWall: 0.6,
  rain: 0.7,
  thunder: 0.4,
  thunderTime: 2,
} as const;

export const HEAT = {
  cell: 256,
  cells: 16,
  perNoise: 1 / 150,
  maxPerSecond: 3,
  /** Every second a cell loses this share of what it holds, so each source has its own ceiling. */
  fade: 1 / 200,
  calls: 50,
  full: 100,
  group: [4, 2],
  /** Seconds a cell stays numb after it called a group. */
  numb: 150,
  generator: 0.15,
  engine: 0.6,
} as const;

/** Glare: lights that burn over an empty yard in the dark make the next wave bigger. */
export const GLARE = {
  radius: 640,
  points: {
    candle: 0.2,
    flashlight: 0.3,
    torch: 0.3,
    campfire: 0.7,
    flare: 2,
    projector: 1,
    headlight: 1,
    street: 2,
  },
  indoors: 0.2,
  /** So much light goes unnoticed: a candle, a torch, half a floodlight. */
  free: 0.5,
  /** Growth of the next wave for one point that burns for one second. */
  share: 0.012,
  cap: 1.5,
  /** Somebody of the horde closer to the bed than this: the yard is not empty. */
  near: 330,
  /** Seconds to reach the switch after the last one has fallen. */
  grace: 5,
} as const;

export interface LightDef {
  range: number;
  /** Full cone in degrees, 360 for a round glow. */
  cone: number;
  heat: number;
  /** Seconds it lasts, 0 when it runs on power. */
  life: number;
  /** Light level right at the source; fire is weaker than electricity. */
  peak: number;
  color: readonly [number, number, number];
}

export const LIGHTS = {
  candle: { range: 36, cone: 360, heat: 0.05, life: 300, peak: 0.4, color: [255, 190, 110] },
  flashlight: { range: 170, cone: 45, heat: 0.1, life: 240, peak: 0.95, color: [255, 236, 196] },
  torch: { range: 70, cone: 360, heat: 0.1, life: 300, peak: 0.45, color: [255, 160, 74] },
  campfire: { range: 90, cone: 360, heat: 0.2, life: 45, peak: 0.45, color: [255, 142, 60] },
  flare: { range: 140, cone: 360, heat: 15, life: 30, peak: 1, color: [255, 84, 66] },
  projector: { range: 240, cone: 50, heat: 0.3, life: 0, peak: 1, color: [255, 244, 214] },
  headlight: { range: 220, cone: 55, heat: 0.3, life: 360, peak: 1, color: [255, 240, 200] },
  street: { range: 110, cone: 360, heat: 0.4, life: 0, peak: 0.75, color: [255, 206, 130] },
} as const satisfies Record<string, LightDef>;
export type LightKind = keyof typeof LIGHTS;

/**
 * However many fires burn together, they never count as bright: fire takes from the dead the speed that the dark gives
 * them, and only electricity slows them down.
 */
export const FIRELIGHT = { kinds: ['candle', 'torch', 'campfire'] as readonly LightKind[], most: 0.45 } as const;

/** The automatic hand on the master switch, seconds after the horn and after the yard has become empty. */
export const AUTO_SWITCH = { on: 3, off: 4 } as const;

/** The flashlight turned down by holding its button: too weak to wake a sleeper, and easy on the battery. */
export const DIMMED = { hold: 0.35, range: 85, peak: 0.45, drain: 0.5 } as const;

/** `lesson`: the twelve small steps of the first day together are worth one level, a step of the story alone is one. */
export const XP = {
  perCost: 5,
  search: 2,
  night: 50,
  rescue: 60,
  base: 80,
  step: 80,
  lesson: 10,
  pickEvery: 1,
} as const;
