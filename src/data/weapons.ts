export type WeaponId =
  | 'crowbar'
  | 'spiked'
  | 'spear'
  | 'machete'
  | 'axe'
  | 'bow'
  | 'nailgun'
  | 'pistol'
  | 'shotgun'
  | 'smg'
  | 'sniper'
  | 'flamer';
export type AmmoId = 'ammo9' | 'shells' | 'rifle' | 'nails' | 'arrows' | 'fuel';

export interface MeleeDef {
  type: 'melee';
  damage: number;
  rate: number;
  stamina: number;
  reach: number;
  /** Cosine of half the swing. */
  arc: number;
  push: number;
  targets: number;
  noise: number;
  wear: number;
}

export interface GunDef {
  type: 'gun';
  damage: number;
  pellets: number;
  rate: number;
  mag: number;
  reload: number;
  /** Shotgun and bow load one by one. */
  single: boolean;
  spread: number;
  range: number;
  push: number;
  pierce: number;
  noise: number;
  ammo: AmmoId;
  auto: boolean;
  wear: number;
  /** Arrows fly, bullets arrive at once. */
  flight: number;
}

export type WeaponDef = MeleeDef | GunDef;

const melee = (
  damage: number,
  rate: number,
  stamina: number,
  reach: number,
  arc: number,
  push: number,
  noise = 70,
): MeleeDef => ({
  type: 'melee',
  damage,
  rate,
  stamina,
  reach,
  arc,
  push,
  targets: 3,
  noise,
  wear: 0.0028,
});

export const WEAPONS: Record<WeaponId, WeaponDef> = {
  crowbar: melee(25, 1.6, 8, 22, 0.42, 70),
  spiked: melee(32, 1.6, 8, 22, 0.42, 74),
  spear: melee(30, 1.3, 10, 34, 0.9, 90, 60),
  machete: melee(35, 1.8, 9, 22, 0.4, 40, 60),
  axe: melee(48, 1, 12, 24, 0.4, 110, 80),
  bow: {
    type: 'gun',
    damage: 55,
    pellets: 1,
    rate: 0.9,
    mag: 1,
    reload: 1.1,
    single: true,
    spread: 0.02,
    range: 240,
    push: 40,
    pierce: 0,
    noise: 40,
    ammo: 'arrows',
    auto: false,
    wear: 0.002,
    flight: 420,
  },
  nailgun: {
    type: 'gun',
    damage: 14,
    pellets: 1,
    rate: 6,
    mag: 40,
    reload: 1.8,
    single: false,
    spread: 0.06,
    range: 160,
    push: 14,
    pierce: 0,
    noise: 160,
    ammo: 'nails',
    auto: true,
    wear: 0.0006,
    flight: 0,
  },
  pistol: {
    type: 'gun',
    damage: 28,
    pellets: 1,
    rate: 4,
    mag: 12,
    reload: 1.4,
    single: false,
    spread: 0.035,
    range: 220,
    push: 30,
    pierce: 0,
    noise: 420,
    ammo: 'ammo9',
    auto: false,
    wear: 0.0012,
    flight: 0,
  },
  shotgun: {
    type: 'gun',
    damage: 14,
    pellets: 8,
    rate: 1.1,
    mag: 6,
    reload: 0.5,
    single: true,
    spread: 0.19,
    range: 130,
    push: 150,
    pierce: 0,
    noise: 620,
    ammo: 'shells',
    auto: false,
    wear: 0.003,
    flight: 0,
  },
  smg: {
    type: 'gun',
    damage: 18,
    pellets: 1,
    rate: 11,
    mag: 30,
    reload: 2,
    single: false,
    spread: 0.075,
    range: 240,
    push: 22,
    pierce: 0,
    noise: 520,
    ammo: 'ammo9',
    auto: true,
    wear: 0.0005,
    flight: 0,
  },
  sniper: {
    type: 'gun',
    damage: 95,
    pellets: 1,
    rate: 1.2,
    mag: 5,
    reload: 2.4,
    single: false,
    spread: 0.008,
    range: 420,
    push: 90,
    pierce: 1,
    noise: 760,
    ammo: 'rifle',
    auto: false,
    wear: 0.002,
    flight: 0,
  },
  flamer: {
    type: 'gun',
    damage: 60,
    pellets: 1,
    rate: 15,
    mag: 6,
    reload: 2.2,
    single: false,
    spread: 0.22,
    range: 70,
    push: 4,
    pierce: 9,
    noise: 160,
    ammo: 'fuel',
    auto: true,
    wear: 0.0004,
    flight: 0,
  },
};

/** Events carry a weapon as its place in this list; -1 is the bare hand. */
export const WEAPON_IDS = Object.keys(WEAPONS) as WeaponId[];

export const FISTS: MeleeDef = { ...melee(9, 1.9, 5, 17, 0.5, 60, 30), targets: 1, wear: 0 };
/** Over a wall of his own the player leans, for he cannot step closer: every arm reaches this much further there. */
export const LEAN = 8;
/** Pushing the crowd away with whatever is in the hands. */
export const SHOVE = { stamina: 10, reach: 21, arc: 0.3, push: 190, stun: 0.45, rate: 1.7, targets: 4 } as const;

export const AIM = {
  /** Holding still this long makes the next shot count more. */
  steady: 0.6,
  steadySkill: 0.35,
  crit: 1.5,
  walkSpread: 1.7,
  runSpread: 2.6,
  tiredSway: 0.05,
  brokenDamage: 0.6,
  silencer: 0.45,
  silencerShots: 40,
  bigMag: 1.5,
  gunLight: 1.25,
  /** Radians the aim may drift and still count as steady. */
  drift: 0.12,
  steadySpread: 0.35,
  /** Holding the trigger of a single-shot gun fires a little slower than clicking. */
  holdPause: 0.09,
  pierceLoss: 0.75,
  coat: 0.1,
  vest: 0.25,
  /** A weapon under this much of its condition is worn. */
  worn: 0.25,
  serviceMetal: 1,
} as const;

/** Fire on the ground, per second, and on burning bodies. */
export const FIRE = { body: 14, self: 9, wood: 12, arrowBack: 0.5, bombFuse: 1.6 } as const;

export interface ThrowDef {
  radius: number;
  time: number;
  damage: number;
  noise: number;
}

export const THROWN: Record<'molotov' | 'pipebomb' | 'clock' | 'flare', ThrowDef> = {
  molotov: { radius: 40, time: 5, damage: 25, noise: 120 },
  pipebomb: { radius: 60, time: 1.6, damage: 150, noise: 900 },
  clock: { radius: 500, time: 8, damage: 0, noise: 500 },
  flare: { radius: 140, time: 30, damage: 0, noise: 60 },
};
