/** Half of them are about skill, half about being curious. The order is the index in Ev.Achievement. */
export const ACHIEVEMENT_IDS = [
  'firstNight',
  'redNight',
  'tenth',
  'oneLife',
  'untouched',
  'darkNight',
  'litKills',
  'melee',
  'roadkill',
  'bigBang',
  'shepherd',
  'fortress',
  'reader',
  'safe',
  'dog',
  'regions',
  'books',
  'thunder',
  'trade',
  'hush',
  'tower',
  'full',
  'bike',
  'cure',
] as const;
export type AchievementId = (typeof ACHIEVEMENT_IDS)[number];

export interface AchievementDef {
  kind: 'skill' | 'curiosity';
  /** How much of it is needed; 1 where it either happened or did not. */
  goal: number;
  /** Counter in player.stats that leads to it; the menu shows how far it has come. */
  stat?: string;
}

const a = (kind: AchievementDef['kind'], goal = 1, stat?: string): AchievementDef => ({ kind, goal, stat });

export const ACHIEVEMENTS: Record<AchievementId, AchievementDef> = {
  firstNight: a('skill'),
  redNight: a('skill'),
  tenth: a('skill'),
  oneLife: a('skill'),
  untouched: a('skill'),
  darkNight: a('skill'),
  litKills: a('skill', 100, 'litKills'),
  melee: a('skill', 75, 'quietKills'),
  roadkill: a('skill', 40, 'roadkill'),
  bigBang: a('skill', 8),
  shepherd: a('skill'),
  fortress: a('skill', 5),
  reader: a('curiosity', 20, 'notes'),
  safe: a('curiosity'),
  dog: a('curiosity'),
  regions: a('curiosity', 11, 'regions'),
  books: a('curiosity', 3, 'books'),
  thunder: a('curiosity', 5, 'thunderShots'),
  trade: a('curiosity', 3, 'trades'),
  hush: a('curiosity'),
  tower: a('curiosity'),
  full: a('curiosity', 6),
  /** Metres on two wheels: four minutes on the road, five across the meadows. */
  bike: a('curiosity', 2000, 'bikeMetres'),
  cure: a('curiosity'),
};

/** How the counters are taken. */
export const COUNTING = {
  /** Pixels in one metre, the same as in the distance to the goal at the edge of the screen. */
  metre: 16,
  /** Ticks within which kills belong to the same explosion. */
  blast: 3,
  /** The herd passed close when it came within this many pixels. */
  hush: 360,
  /** A gun this loud needs the thunder to hide it. */
  loud: 400,
  /** Seconds between two announcements. */
  pause: 2.5,
} as const;
