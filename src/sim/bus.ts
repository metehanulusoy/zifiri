/**
 * Everything that happens is announced here as numbers: x, y and up to four values.
 * The simulation reacts to its own events, and the picture, the sound and the menus read the same list
 * once per frame. No strings and no objects, so a busy night creates no garbage.
 */
export const Ev = {
  // Player. a, b, c, d are explained on the right.
  Step: 1, // a = noise radius, b = Ground id, c = 1 when wet
  Swing: 2, // a = weapon index
  Shot: 3, // a = weapon index, b = angle, c = silenced
  DryFire: 4,
  ReloadStart: 5, // a = weapon index, b = seconds
  ReloadDone: 6, // a = weapon index
  Roll: 7,
  Vault: 8,
  Hurt: 9, // a = damage, b = angle it came from, c = Cause
  Bitten: 10,
  Healed: 11, // a = points
  Ate: 12, // a = 0 food, 1 drink, 2 tea, 3 medicine
  Died: 13, // a = Cause
  Woke: 14,
  LevelUp: 15, // a = level
  LightSwitch: 16, // a = on, b = 1 the great one in the hydro plant
  NoStamina: 17,
  // Bullets and blows.
  Tracer: 20, // from (x, y) to (a, b), c = weapon index
  HitZombie: 21, // a = zombie, b = damage, c = angle, d = HitKind
  HitWall: 22, // a = angle, b = material: 0 stone, 1 wood, 2 metal, 3 glass
  Killed: 23, // a = zombie, b = kind index, c = killer (0 player, 1 guard, 2 turret, 3 trap, 4 fire, 5 blast, 6 car), d = angle
  Explosion: 24, // a = radius, b = 0 bomb, 1 boomer, 2 molotov
  Landed: 25, // a = thing index
  // Zombies.
  Groan: 30, // a = zombie, b = kind index
  Noticed: 31, // a = zombie, b = kind index, c = 0 heard, 1 saw
  Lunge: 32, // a = zombie, b = kind index
  Windup: 33, // a = zombie, b = kind index: scream, charge
  Scream: 34, // a = radius
  Spit: 35, // a = zombie
  Charge: 36, // a = zombie
  Stunned: 37, // a = zombie
  // World and base.
  Noise: 40, // a = radius, b = source, c = 1 behind a wall is already counted
  Glass: 41,
  Door: 42, // a = 0 closed, 1 opened, 2 broken, 3 locked, 4 forced open
  WorldChanged: 43, // tile (x, y), a = side or -1
  StructureHit: 44, // a = id, b = strength lost
  StructureBroken: 45, // a = id, b = structure kind index
  Built: 46, // a = id, b = structure kind index
  Repaired: 47, // a = id
  Removed: 48, // a = id
  Power: 49, // a = 1 on, 0 off, 2 too little
  Generator: 50, // a = 1 started, 0 stopped
  SearchStart: 51,
  SearchDone: 52, // a = number of items
  Pickup: 53, // a = item index, b = count
  Crafted: 54, // a = item index
  Chop: 55, // a = 0 blow, 1 the tree falls, b = angle, c = prop index, d = index in CHOP_KINDS
  Repairing: 56,
  // Time, sky and waves.
  Phase: 60, // a = 0 dawn, 1 day, 2 dusk, 3 night, b = day
  Thunder: 61, // a = 0..1 strength
  WaveWarn: 62, // a = angle, b = wave number, c = wave count
  WaveStart: 63, // a = angle, b = wave number, c = wave count
  Hush: 64, // crickets go silent
  NightWon: 65, // a = night
  RedSign: 66, // a = step 1..3
  Birds: 67, // startled birds fly up: a = how many, 0 when somebody else scared them
  Bell: 68, // the Shepherd far away, a = stroke 1..3
  // People, vehicles and story.
  Joined: 70, // a = person
  Lost: 71, // a = person, b = 0 died, 1 left
  Bark: 72,
  Talk: 73, // a = person
  Engine: 74, // a = 1 on, 0 off, 2 will not start
  Crash: 75, // a = strength 0..1, b = angle
  Horn: 76, // a = 1 for the bell of the bicycle
  Skid: 77, // a = strength 0..1, b = angle, at the back axle
  Radio: 78,
  Note: 79, // a = note number
  Helicopter: 80, // a = 0 far, 1 over, 2 lands
  News: 81, // a = index in state.news
  Achievement: 82, // a = index
  Quest: 83, // a = step index
  Ending: 84, // a = ending index
} as const;
export type EvCode = (typeof Ev)[keyof typeof Ev];

export const Cause = {
  Zombie: 0,
  Hunger: 1,
  Thirst: 2,
  Infection: 3,
  Bleeding: 4,
  Fire: 5,
  Blast: 6,
  Acid: 7,
  Crash: 8,
  Trap: 9,
  Cold: 10,
} as const;
/** Cause.Zombie + CAUSE_KIND * (kind index + 1) tells which zombie did it. */
export const CAUSE_KIND = 16;

export const HitKind = { Blow: 0, Bullet: 1, Fire: 2, Blast: 3, Trap: 4, Car: 5, Arrow: 6, Nail: 7 } as const;

const FIELDS = 6;

export class Bus {
  n = 0;
  /** The simulation has answered every event before this one. */
  done = 0;
  type = new Uint8Array(512);
  private v = new Float64Array(512 * FIELDS);

  emit(type: number, x: number, y: number, a = 0, b = 0, c = 0, d = 0): void {
    if (this.n === this.type.length) this.grow();
    const i = this.n++;
    this.type[i] = type;
    const o = i * FIELDS;
    const { v } = this;
    v[o] = x;
    v[o + 1] = y;
    v[o + 2] = a;
    v[o + 3] = b;
    v[o + 4] = c;
    v[o + 5] = d;
  }

  x(i: number): number {
    return this.v[i * FIELDS];
  }
  y(i: number): number {
    return this.v[i * FIELDS + 1];
  }
  a(i: number): number {
    return this.v[i * FIELDS + 2];
  }
  b(i: number): number {
    return this.v[i * FIELDS + 3];
  }
  c(i: number): number {
    return this.v[i * FIELDS + 4];
  }
  d(i: number): number {
    return this.v[i * FIELDS + 5];
  }

  /** The reader calls this once it has seen everything. */
  clear(): void {
    this.n = 0;
    this.done = 0;
  }

  private grow(): void {
    const t = new Uint8Array(this.type.length * 2);
    t.set(this.type);
    const v = new Float64Array(this.v.length * 2);
    v.set(this.v);
    this.type = t;
    this.v = v;
  }
}
