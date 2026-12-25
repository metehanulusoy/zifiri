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
