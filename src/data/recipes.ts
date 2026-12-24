import type { Cost, ItemId } from './items.ts';

export interface Recipe {
  id: string;
  makes: ItemId;
  n: number;
  cost: Cost;
  /** Finished item that is used up. */
  from?: ItemId;
  /** Where it can be made: 0 by hand, 1 to 3 workbench level, 4 infirmary, 5 infirmary with the doctor. */
  at: 0 | 1 | 2 | 3 | 4 | 5;
  time: number;
}

const r = (makes: ItemId, n: number, cost: Cost, at: Recipe['at'], time = 2, from?: ItemId): Recipe => ({
  id: makes,
  makes,
  n,
  cost,
  at,
  time,
  ...(from ? { from } : {}),
});

export const RECIPES: readonly Recipe[] = [
  r('bandage', 1, { cloth: 2 }, 0, 1.5),
  r('torch', 1, { wood: 2, cloth: 1 }, 0, 1.5),
  r('arrows', 5, { wood: 2, metal: 1 }, 0),
  r('molotov', 1, { fuel: 1, cloth: 1 }, 0, 1.5),
  r('rod', 1, { wood: 2, cloth: 1 }, 0),
  r('meal', 2, { wood: 1 }, 0, 3, 'food'),
  r('nails', 40, { metal: 1 }, 1),
  r('spiked', 1, { metal: 3 }, 1, 3, 'crowbar'),
  r('spear', 1, { wood: 3, metal: 2 }, 1, 3),
  r('bow', 1, { wood: 6, cloth: 2, parts: 1 }, 1, 4),
  r('clock', 1, { parts: 2 }, 1),
  r('fuse', 1, { parts: 1 }, 1),
  r('ammo9', 16, { metal: 1, chem: 1 }, 2),
  r('shells', 4, { metal: 1, chem: 1 }, 2),
  r('rifle', 5, { metal: 1, chem: 1 }, 2),
  r('silencer', 1, { metal: 3, parts: 2 }, 2, 3),
  r('gunlight', 1, { parts: 2 }, 2, 3),
  r('bigmag', 1, { metal: 3, parts: 2 }, 2, 3),
  r('pipebomb', 1, { metal: 3, chem: 2 }, 2, 3),
  r('flamer', 1, { metal: 8, parts: 6 }, 3, 5),
  r('medkit', 1, { cloth: 4, chem: 1 }, 4, 3),
  r('antibiotic', 1, { chem: 3 }, 5, 4),
];

/** Truck upgrades, made at a level 3 workbench while the truck stands in the base. */
export const TRUCK_UPGRADES = {
  bumper: { metal: 10 },
  spot: { metal: 6, parts: 2 },
  bed: { wood: 12, metal: 6 },
} as const satisfies Record<string, Cost>;
