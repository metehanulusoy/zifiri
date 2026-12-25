export const REGION_KEYS = [
  'station',
  'market',
  'houses',
  'school',
  'forest',
  'industry',
  'teaFactory',
  'hospital',
  'checkpoint',
  'tower',
  'lab',
] as const;
export type RegionKey = (typeof REGION_KEYS)[number];

export interface RegionDef {
  danger: 0 | 1 | 2 | 3 | 4 | 5;
}

/** The id stored in World.region is the index in REGION_KEYS plus one; 0 is open country. */
export const REGIONS: Record<RegionKey, RegionDef> = {
  station: { danger: 0 },
  market: { danger: 1 },
  houses: { danger: 1 },
  school: { danger: 2 },
  forest: { danger: 2 },
  industry: { danger: 3 },
  teaFactory: { danger: 3 },
  hospital: { danger: 4 },
  checkpoint: { danger: 4 },
  tower: { danger: 5 },
  lab: { danger: 5 },
};

export const POPULATION = {
  /** Zombies in a region by its danger. */
  byDanger: [0, 12, 20, 30, 42, 55],
  asleep: 2 / 3,
  /** Share of the missing ones that wander back every dawn. */
  refill: 0.6,
  /** Regions further than this from the player only exist as numbers. */
  liveRange: 900,
  /** Share of the places on the stage that all regions in reach may fill together; the rest is left for a wave. */
  most: 0.75,
  /**
   * Whoever belongs to no quarter and has not seen the player for so many seconds joins one. Newcomers begin at 99,
   * so a group that was sent somewhere has time to get there and to wait a while.
   */
  forgotten: 240,
  labOpens: 8,
} as const;
