import type { ItemId, MaterialId } from './items.ts';
import type { RegionKey } from './regions.ts';
import type { ZombieKind } from './zombies.ts';

export const HAPPENINGS = [
  'helicopter',
  'aid',
  'trader',
  'stranger',
  'fuse',
  'fog',
  'horde',
  'call',
  'safe',
  'fire',
  'dog',
  'birds',
] as const;
export type Happening = (typeof HAPPENINGS)[number];

export interface HappeningDef {
  /** Changes the whole day; two of these never share one. */
  big: boolean;
  /** First and last day within ten days. */
  days: readonly [number, number];
  /** Seconds after dawn between which it acts: 193 is noon, 450 nightfall. */
  at: readonly [number, number];
  /** Seconds of warning, never less than eight. */
  lead: number;
  weight: number;
  /** How often it may come within ten days. */
  most: number;
  /** Stays away from red nights and the last one, which are hard enough. */
  calmOnly: boolean;
}

const h = (
  big: boolean,
  days: readonly [number, number],
  at: readonly [number, number],
  lead: number,
  weight: number,
  most: number,
  calmOnly = false,
): HappeningDef => ({ big, days, at, lead, weight, most, calmOnly });

export const HAPPENING: Record<Happening, HappeningDef> = {
  helicopter: h(true, [6, 8], [170, 230], 30, 0, 1),
  aid: h(false, [3, 10], [90, 250], 16, 8, 2),
  trader: h(false, [3, 10], [193, 193], 25, 7, 2),
  stranger: h(false, [3, 8], [100, 240], 14, 7, 2),
  fuse: h(true, [4, 8], [475, 560], 12, 7, 1, true),
  fog: h(true, [2, 8], [455, 455], 45, 6, 1, true),
  horde: h(true, [3, 9], [90, 165], 25, 7, 1),
  call: h(false, [3, 9], [80, 250], 14, 7, 2),
  safe: h(false, [1, 3], [60, 60], 12, 0, 1),
  fire: h(true, [4, 8], [470, 520], 60, 7, 1, true),
  dog: h(false, [1, 4], [185, 240], 10, 0, 1),
  birds: h(false, [2, 9], [120, 330], 60, 6, 3),
};

export const CALENDAR = {
  /** Days drawn at once. */
  block: 10,
  /** The pedlar comes once in each of these stretches. */
  trader: [
    [3, 5],
    [7, 9],
  ],
  /** Chance that a day brings a second one. */
  second: 0.55,
  /** What the last day of the story brings: help, not trouble. The pedlar has been there twice by then. */
  lastDay: 'aid',
  /** These belong to one game, not to every ten days of an endless one. */
  once: ['safe', 'dog'] as readonly Happening[],
} as const;

/** What an average player brings home in one day. The jobs on the board are measured against it. */
export const INCOME: Record<MaterialId, number> = { wood: 50, metal: 45, parts: 9, cloth: 8, fuel: 5, chem: 5 };

export const BOARD = {
  jobs: 3,
  from: 2,
  /** Reward as a share of one day's income: the safest job and the most dangerous one. */
  share: [0.8, 1.2],
  /** Highest danger on offer by day; the last value holds for later days. */
  maxDanger: [0, 2, 3, 3, 4, 4, 4, 5],
  hold: 2.2,
} as const;

/** What each region is good for. */
export const REGION_GOODS: Partial<Record<RegionKey, readonly MaterialId[]>> = {
  market: ['cloth', 'parts', 'wood'],
  houses: ['wood', 'cloth'],
  school: ['wood', 'chem'],
  forest: ['wood', 'fuel'],
  industry: ['metal', 'parts', 'fuel'],
  teaFactory: ['chem', 'metal'],
  hospital: ['chem', 'cloth'],
  checkpoint: ['metal', 'fuel'],
  tower: ['parts', 'metal'],
  lab: ['chem', 'parts'],
};

/** A group for one happening: kind, number, and the first day the kind joins in. */
export type Mix = readonly (readonly [ZombieKind, number, number])[];

export const HELICOPTER = {
  /** At most this many leave their places, whatever happens. */
  walkers: 45,
  groups: 3,
  /** Share taken from the ones already walking around near the player. */
  near: 15,
  nearRange: 900,
  /** The groups set out this far from the point it flew over. */
  from: [560, 780],
  /** Path of the machine in the sky: pixels per second and height. */
  speed: 260,
  height: 110,
} as const;

export const AID = {
  smoke: 90,
  smokeRadius: 26,
  hold: 2.6,
  lure: 420,
  from: [420, 600],
  group: [
    ['walker', 8, 1],
    ['crawler', 2, 4],
    ['runner', 3, 5],
  ] as Mix,
  goods: [
    ['food', 2],
    ['water', 2],
    ['bandage', 2],
    ['ammo9', 20],
    ['flare', 2],
    ['antibiotic', 1],
  ] as readonly (readonly [ItemId, number])[],
} as const;

export const TRADER = {
  /** Seconds he waits at the base. */
  stays: 130,
  offers: 6,
  /** He sells dearer than a thing is worth, and gives no more for what was made at home than its parts are worth. */
  margin: 1.25,
  walk: 46,
  /** Tiles he can be seen walking before he stops. */
  way: 26,
  near: 640,
} as const;

/** Worth of one piece in points; one day's income of any material is about fifty. */
// prettier-ignore
export const WORTH: Partial<Record<ItemId, number>> = {
  wood: 1, metal: 1, parts: 5, cloth: 6, fuel: 10, chem: 10,
  ammo9: 1, shells: 4, rifle: 4, nails: 0.25, arrows: 2,
  bandage: 12, medkit: 38, antibiotic: 36, food: 14, meal: 20, water: 10, tea: 12,
  flashcell: 14, candle: 4, torch: 6, molotov: 16, pipebomb: 24, clock: 10, flare: 18,
  silencer: 20, gunlight: 12, bigmag: 20, coat: 36, vest: 60, bag28: 60, bag36: 130,
  crowbar: 6, spiked: 12, spear: 12, machete: 24, axe: 26, bow: 22, nailgun: 40,
  pistol: 36, shotgun: 70, smg: 95, sniper: 110, flamer: 90,
  fuse: 6, rod: 6,
};

export interface Ware {
  id: ItemId;
  n: number;
  weight: number;
  /** First day he carries it. */
  day: number;
}

const w = (id: ItemId, n: number, weight: number, day = 1): Ware => ({ id, n, weight, day });

/** The peddler's cart. He never has weapons that would make searching pointless. */
export const WARES: readonly Ware[] = [
  w('food', 2, 10),
  w('water', 3, 8),
  w('tea', 2, 6),
  w('bandage', 2, 10),
  w('antibiotic', 1, 9),
  w('flashcell', 2, 9),
  w('ammo9', 24, 10),
  w('shells', 6, 8, 3),
  w('rifle', 6, 5, 6),
  w('flare', 2, 6),
  w('clock', 1, 6),
  w('fuel', 3, 9),
  w('chem', 3, 8),
  w('parts', 5, 9),
  w('cloth', 5, 7),
  w('coat', 1, 4),
  w('machete', 1, 4),
  w('bag28', 1, 4, 3),
  w('silencer', 1, 3, 5),
  w('gunlight', 1, 4),
  w('vest', 1, 2, 6),
];

export const STRANGER = { bite: 0.3 } as const;

export const HORDE = {
  size: 60,
  /** With fewer than this it would not be a herd. */
  least: 12,
  /** Room left in the crowd limit for everybody else. */
  spare: 20,
  points: 5,
  /** Tiles between the starting points along the way. */
  spacing: 5,
  /** The way keeps this far from the base and tries to pass the player at this distance. */
  baseGap: 410,
  playerGap: 330,
  tries: 8,
  budget: 7000,
  /** Tiles they look ahead. The zombies stop marching this close to their point, so it has to stay further away. */
  ahead: 9,
  arrive: 60,
  lane: 15,
  /** Looks (two a second) without having moved this many pixels before one counts as wedged. */
  patience: 10,
  idle: 5,
  /** Seconds a noise can hold them before the herd pulls again. */
  lured: 22,
  mix: [
    ['walker', 50, 1],
    ['crawler', 6, 2],
    ['runner', 4, 5],
  ] as Mix,
} as const;

export const CALL = {
  true: 0.6,
  /** Close enough to hear that nobody is there. */
  near: 110,
  group: [
    ['walker', 8, 1],
    ['runner', 2, 4],
    ['spitter', 1, 6],
  ] as Mix,
  from: [380, 520],
  /** Leftovers of the person who lived there, for looking behind the door anyway. */
  thanks: [
    ['food', 1],
    ['water', 1],
    ['flashcell', 1],
  ] as readonly (readonly [ItemId, number])[],
} as const;

export const SAFE = {
  digits: 3,
  /** The notes that hold them, first digit first. */
  notes: [5, 6, 7],
  hold: 1,
  noise: 150,
  goods: [
    ['shells', 12],
    ['parts', 6],
    ['flashcell', 3],
    ['bigmag', 1],
    ['silencer', 1],
    ['antibiotic', 1],
  ] as readonly (readonly [ItemId, number])[],
} as const;

export const FIRE = {
  spots: [6, 10],
  spread: 90,
  radius: [15, 24],
  /** Seconds it burns; longer than the worst part of the night. */
  lasts: 200,
  heat: 0.7,
  /** Its light must not count as a lamp of the base. */
  baseGap: 760,
  /** Share of the quarter's zombies that do not come back from it. */
  burns: 0.5,
  smoke: 70,
} as const;

export const DOG = {
  hears: 200,
  /** Seconds between barks. */
  every: 1.3,
  run: 84,
  /** Shy until fed: keeps this distance. */
  shy: 46,
  reach: 40,
} as const;

export const BIRDS = {
  from: [400, 520],
  group: [
    ['walker', 6, 1],
    ['crawler', 2, 3],
    ['runner', 2, 4],
    ['boomer', 1, 6],
  ] as Mix,
} as const;

export const TOWER = { cost: { metal: 20, parts: 8 }, hold: 6, noise: 150 } as const;
export const LAB = { hold: 8, sampleHold: 2.2, noise: 60 } as const;
