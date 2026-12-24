import type { WeaponId } from './weapons.ts';

/** Six raw materials and nothing more: every recipe is made of these. */
export const MATERIALS = ['wood', 'metal', 'parts', 'cloth', 'fuel', 'chem'] as const;
export type MaterialId = (typeof MATERIALS)[number];
export type Cost = Partial<Record<MaterialId, number>>;

export type ItemId =
  | MaterialId
  | WeaponId
  | 'ammo9'
  | 'shells'
  | 'rifle'
  | 'nails'
  | 'arrows'
  | 'bandage'
  | 'medkit'
  | 'antibiotic'
  | 'food'
  | 'meal'
  | 'water'
  | 'tea'
  | 'flashcell'
  | 'candle'
  | 'torch'
  | 'molotov'
  | 'pipebomb'
  | 'clock'
  | 'flare'
  | 'silencer'
  | 'gunlight'
  | 'bigmag'
  | 'coat'
  | 'vest'
  | 'bag28'
  | 'bag36'
  | 'carBattery'
  | 'tyre'
  | 'fuse'
  | 'book'
  | 'rod'
  | 'sample1'
  | 'sample2'
  | 'sample3'
  | 'cure';

export type ItemGroup =
  'material' | 'weapon' | 'ammo' | 'medical' | 'food' | 'light' | 'thrown' | 'mod' | 'gear' | 'quest';

export interface ItemDef {
  stack: number;
  group: ItemGroup;
  /** Seconds to use it up, 0 for instant or passive things. */
  use: number;
  heal?: number;
  food?: number;
  water?: number;
  sleep?: number;
  warmth?: number;
}

const i = (group: ItemGroup, stack: number, use = 0, more: Partial<ItemDef> = {}): ItemDef => ({
  group,
  stack,
  use,
  ...more,
});

export const ITEMS: Record<ItemId, ItemDef> = {
  wood: i('material', 10),
  metal: i('material', 10),
  parts: i('material', 10),
  cloth: i('material', 10),
  fuel: i('material', 5),
  chem: i('material', 5),
  crowbar: i('weapon', 1),
  spiked: i('weapon', 1),
  spear: i('weapon', 1),
  machete: i('weapon', 1),
  axe: i('weapon', 1),
  bow: i('weapon', 1),
  nailgun: i('weapon', 1),
  pistol: i('weapon', 1),
  shotgun: i('weapon', 1),
  smg: i('weapon', 1),
  sniper: i('weapon', 1),
  flamer: i('weapon', 1),
  ammo9: i('ammo', 60),
  shells: i('ammo', 20),
  rifle: i('ammo', 20),
  nails: i('ammo', 80),
  arrows: i('ammo', 20),
  bandage: i('medical', 5, 1.6, { heal: 25 }),
  medkit: i('medical', 2, 3, { heal: 70 }),
  antibiotic: i('medical', 5, 1.2),
  food: i('food', 3, 1.4, { food: 35 }),
  meal: i('food', 3, 1.6, { food: 60, warmth: 30 }),
  water: i('food', 3, 1, { water: 50 }),
  tea: i('food', 3, 1.4, { water: 25, sleep: 12, warmth: 45 }),
  flashcell: i('light', 5, 0.8),
  candle: i('light', 5),
  torch: i('light', 3),
  molotov: i('thrown', 3),
  pipebomb: i('thrown', 3),
  clock: i('thrown', 1),
  flare: i('thrown', 3),
  silencer: i('mod', 1),
  gunlight: i('mod', 1),
  bigmag: i('mod', 1),
  coat: i('gear', 1),
  vest: i('gear', 1),
  bag28: i('gear', 1),
  bag36: i('gear', 1),
  carBattery: i('quest', 1),
  tyre: i('quest', 1),
  fuse: i('quest', 2),
  book: i('quest', 1, 2),
  rod: i('quest', 1),
  sample1: i('quest', 1),
  sample2: i('quest', 1),
  sample3: i('quest', 1),
  cure: i('quest', 1),
};

export const BAG = {
  hot: 6,
  sizes: [20, 28, 36],
  skillSlots: 8,
  /** Past this share of used slots everything slows down. */
  heavyAt: 0.8,
  heavySpeed: 0.85,
  chest: 30,
  chestPerLevel: 10,
  truck: 24,
  truckBig: 36,
  bike: 4,
} as const;
