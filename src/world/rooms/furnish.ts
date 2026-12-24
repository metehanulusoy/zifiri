import type { ContainerKind } from '../../data/loot-def.ts';
import { FIREHOUSE } from './firehouse.ts';
import { cabin, bath, bedroom, guest, kids, kitchen, living, loft, type Furnish, type Home } from './home.ts';
import { PUBLIC } from './public.ts';
import { SHOPS } from './shops.ts';
import type { Space } from './space.ts';
import { STORES } from './stores.ts';
import { TRADE_ROOMS } from './trades.ts';
import { WORKS } from './works.ts';
import { litter } from './arrange.ts';

/** How to furnish a room, by its role. */
const BY_ROLE: Record<string, Furnish> = {
  living,
  kitchen,
  bedroom,
  kids,
  guest,
  loft,
  cabin,
  bath,
  ...SHOPS,
  ...STORES,
  ...WORKS,
  ...PUBLIC,
  ...FIREHOUSE,
  ...TRADE_ROOMS,
};

export function furnishRoom(s: Space, h: Home): void {
  (BY_ROLE[s.role] ?? STORES.stock)(s, h);
}

export const ROLES: readonly string[] = Object.keys(BY_ROLE);

/** Pieces that hold a kind of container, the roomy one first. */
const HOLDER: Partial<Record<ContainerKind, readonly string[]>> = {
  cupboard: ['kitchenUnit', 'pantryShelf'],
  drawer: ['kitchenDrawers', 'nightstand'],
  fridge: ['fridge'],
  wardrobe: ['wardrobe', 'coatRack'],
  shelfFood: ['foodShelf', 'sacks'],
  shelfGoods: ['goodsShelf', 'rack'],
  counter: ['counter'],
  medicine: ['medCabinet', 'washbasin'],
  desk: ['desk', 'fileCabinet'],
  locker: ['lockers', 'footlocker'],
  toolbox: ['toolChest'],
  machine: ['drill', 'lathe'],
  bookshelf: ['bookshelf'],
  teaSacks: ['teaSacks'],
  mailbag: ['mailbags'],
  safe: ['safe'],
  weaponRack: ['weaponRack'],
  fuelTank: ['fuelTank'],
  labCabinet: ['labCabinet'],
  hospitalCart: ['hospitalCart'],
  hunting: ['gunCabinet'],
  clothRack: ['sewing', 'fabricShelf'],
  crate: ['cartons', 'crate'],
  logs: ['firewood'],
  stall: ['fruitStand'],
};

/** Finds a place for a container that has to be in the building. */
export function supply(spaces: readonly Space[], loot: ContainerKind): boolean {
  const order = [...spaces].sort((a, b) => b.area - a.area);
  for (const kind of HOLDER[loot] ?? [])
    for (const s of order) if (s.wall(kind) >= 0 || s.open(kind, 0) >= 0) return true;
  if (loot !== 'backpack') return false;
  // A bag on the floor fits everywhere.
  for (const s of order) if (litter(s, 'satchel', s.rng.int(4), 4) >= 0) return true;
  const s = order[0];
  return s !== undefined && s.drop('satchel', s.cx, s.cy, 0, 0) >= 0;
}
