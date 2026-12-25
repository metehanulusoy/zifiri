/** The game's name lives here and nowhere else. */
export const GAME = {
  title: 'ZİFİRİ',
  subtitle: { tr: 'Son Şalter', en: 'The Last Switch' },
  /** Written by hand: lower-casing the title would give i with an extra dot. */
  slug: 'zifiri',
  version: '1.0.1',
  town: 'Karasis',
  repo: 'https://github.com/metehanulusoy/zifiri',
  author: 'Metehan Ulusoy',
} as const;

export const TICKS = 60;
const sec = (s: number): number => Math.round(s * TICKS);

/** One day is twelve minutes. The clock starts at dawn. */
export const DAY = {
  dawn: sec(30),
  day: sec(360),
  dusk: sec(60),
  night: sec(270),
  total: sec(720),
  storyDays: 10,
  /** Clock hours at the borders of the four parts. */
  hours: [6, 7, 18, 20, 30],
  redNights: [3, 6, 9],
  sleepSpeed: 4,
} as const;

export const LEVELS = ['easy', 'normal', 'hard', 'nightmare'] as const;
export type Difficulty = (typeof LEVELS)[number];
export type Mode = 'story' | 'endless' | 'daily' | 'custom';

export interface DifficultyDef {
  budget: number;
  /** Damage taken by the player and his walls. */
  harm: number;
  /** Time factor while the building wheel or the bag is open. */
  buildSpeed: number;
  loot: number;
}

export const DIFFICULTY: Record<Difficulty, DifficultyDef> = {
  easy: { budget: 0.7, harm: 0.7, buildSpeed: 0.3, loot: 1.2 },
  normal: { budget: 1, harm: 1, buildSpeed: 1, loot: 1 },
  hard: { budget: 1.1, harm: 1.1, buildSpeed: 1, loot: 0.95 },
  nightmare: { budget: 1.2, harm: 1.2, buildSpeed: 1, loot: 0.9 },
};

/** Whoever wants help takes only a share of every blow, counted in tenths. */
export const HARM = { least: 0.5, parts: 10 } as const;
