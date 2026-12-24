import { ITEMS, type ItemId } from '../../data/items.ts';
import { WEAPONS, type GunDef, type WeaponId } from '../../data/weapons.ts';

/** Events carry an item as its place in this list. */
export const ITEM_IDS = Object.keys(ITEMS) as ItemId[];

const PLACE = new Map(ITEM_IDS.map((id, i) => [id, i]));

export function itemIndex(id: ItemId): number {
  return PLACE.get(id) ?? -1;
}

/** Things of which one is enough: they do not come in heaps and a second one is rarely found. */
export function isUnique(id: ItemId): boolean {
  const { group } = ITEMS[id];
  return group === 'weapon' || group === 'gear' || group === 'mod';
}

export function gunDef(id: ItemId): GunDef | null {
  const def = ITEMS[id].group === 'weapon' ? WEAPONS[id as WeaponId] : null;
  return def?.type === 'gun' ? def : null;
}
