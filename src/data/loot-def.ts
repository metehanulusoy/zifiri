import type { ItemId } from './items.ts';

/** Every kind of place that can be searched. Props name one of these in their `loot` field. */
export const CONTAINERS = [
  'trunk',
  'logs',
  'fireEngine',
  'tackle',
  'crate',
  'bin',
  'barrel',
  'stall',
  'container',
  'granary',
  'cupboard',
  'drawer',
  'fridge',
  'wardrobe',
  'shelfFood',
  'shelfGoods',
  'counter',
  'medicine',
  'desk',
  'locker',
  'toolbox',
  'machine',
  'backpack',
  'bookshelf',
  'teaSacks',
  'mailbag',
  'safe',
  'weaponRack',
  'fuelTank',
  'labCabinet',
  'hospitalCart',
  'hunting',
  'clothRack',
  'body',
] as const;
export type ContainerKind = (typeof CONTAINERS)[number];

export interface LootEntry {
  id: ItemId;
  /** Smallest and largest number found at once. */
  n: readonly [number, number];
  weight: number;
}

export interface LootTable {
  /** Seconds of searching. */
  time: number;
  /** How many different things turn up, at least and at most. */
  rolls: readonly [number, number];
  entries: readonly LootEntry[];
}
