/** Every step of the first day and of the story, in the order in which it is offered. */
export const QUEST_IDS = [
  'move',
  'light',
  'hit',
  'door',
  'grocery',
  'sneak',
  'search',
  'pistol',
  'board',
  'power',
  'beam',
  'night',
  'battery',
  'tyre',
  'drive',
  'people',
  'radio',
  'tower',
  'operator',
  'samples',
  'lab',
  'home',
  'last',
  'onward',
] as const;
export type QuestId = (typeof QUEST_IDS)[number];

export interface QuestDef {
  /** The first day shows by doing, the story leads on without forcing anybody. */
  part: 'first' | 'story' | 'endless';
  /** Seconds the player has to find out for himself before the hint appears. */
  wait: number;
  /** Action whose key belongs to the hint, one of ACTIONS in app/settings.ts; empty when no single key does it. */
  key: string;
}

const q = (part: QuestDef['part'], wait: number, key = ''): QuestDef => ({ part, wait, key });

export const QUESTS: Record<QuestId, QuestDef> = {
  move: q('first', 3, 'up'),
  light: q('first', 3, 'light'),
  hit: q('first', 4, 'fire'),
  door: q('first', 4, 'interact'),
  grocery: q('first', 5),
  sneak: q('first', 2, 'crouch'),
  search: q('first', 4, 'interact'),
  pistol: q('first', 4, 'interact'),
  board: q('first', 5, 'build'),
  power: q('first', 5, 'interact'),
  beam: q('first', 5, 'interact'),
  night: q('first', 4),
  battery: q('story', 8),
  tyre: q('story', 8),
  drive: q('story', 8, 'interact'),
  people: q('story', 8),
  radio: q('story', 8, 'build'),
  tower: q('story', 8, 'interact'),
  operator: q('story', 8),
  samples: q('story', 8),
  lab: q('story', 8, 'interact'),
  home: q('story', 8, 'build'),
  last: q('story', 4),
  onward: q('endless', 6),
};

/** Numbers the steps are measured with. Pixels and seconds. */
export const STEP = {
  /** So far from the bed counts as having walked. */
  moved: 26,
  /** A zombie this close in the light of the lamp has been lit by the player. */
  beam: 190,
  /** A sleeper this close is one to sneak past, and so long one has to stay low. */
  sleeper: 130,
  low: 1.2,
  /** With nobody asleep within this distance there is nobody to sneak past. */
  alone: 260,
  /** Further than this from the station the lesson in its garage is over. */
  left: 300,
  /** So close to the broken window the player can use a hint about it. */
  window: 160,
  /** Seconds a hint stays; afterwards it never comes back. */
  shows: 14,
  /** Ticks between two looks at the current step. */
  every: 6,
} as const;

/** The tower has to be repaired and somebody who can use it has to live in the base. */
export const HELPERS = { base: 5, people: 6, samples: 3 } as const;

/** The way to a death, told on the leaf of the calendar. */
export const CHAIN = {
  /** Seconds that still belong to it. */
  seconds: 8,
  /** Pixels: a noise further away than this has nothing to do with the player. */
  near: 300,
  /** Nobody hears exactly: those who come walk to a point at most this far from the noise. */
  vague: 60,
  /** So many are a crowd, and so close they stand within the reach of an arm. */
  crowd: 3,
  reach: 44,
} as const;
