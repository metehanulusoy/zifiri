/**
 * Static things that furnish the town. `foot` is the footprint in pixels when facing east,
 * `block` is 0 for walk-through, 1 for low (crawlers pass under cars, sight passes), 2 for tall.
 */
export interface PropDef {
  foot: readonly [number, number];
  block: 0 | 1 | 2;
  /** Loot table searched here, see loot.ts. */
  loot?: string;
  /** Crawlers fit underneath. */
  under?: boolean;
}

export const prop = (w: number, l: number, block: 0 | 1 | 2, loot?: string, under?: boolean): PropDef => ({
  foot: [w, l],
  block,
  ...(loot ? { loot } : {}),
  ...(under ? { under } : {}),
});
