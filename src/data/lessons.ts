/**
 * What the goals do not say, the most urgent first. Each is told once, at the first moment in which it helps. Games
 * keep the number of the one on the screen, so a new one goes to the end.
 */
export const LESSON_IDS = [
  'roll',
  'shove',
  'run',
  'lampsOut',
  'lampsOn',
  'bite',
  'eyes',
  'ear',
  'bench',
  'engine',
  'panel',
  'map',
  'sneak',
  'turn',
] as const;
export type LessonId = (typeof LESSON_IDS)[number];

export interface LessonDef {
  /** Action whose key belongs to it, one of ACTIONS in app/settings.ts; empty when no single key does it. */
  key: string;
  /** Interrupts whatever hint is on the screen. The others wait until nothing else is said. */
  urgent: boolean;
}

const l = (key = '', urgent = false): LessonDef => ({ key, urgent });

export const LESSONS: Record<LessonId, LessonDef> = {
  roll: l('roll', true),
  shove: l('alt', true),
  run: l('run', true),
  lampsOut: l('master', true),
  lampsOn: l('master', true),
  bite: l(),
  eyes: l(),
  ear: l(),
  bench: l(),
  engine: l(),
  panel: l('switches'),
  map: l('map'),
  sneak: l('crouch', true),
  turn: l('turnRight'),
};

/** Pixels and seconds. */
export const LESSON = {
  /** Seconds each of them stays, and the silence after it. */
  shows: 9,
  pause: 15,
  /** What a fight asks for goes with its reason, but not before it could be read. */
  read: 3,
  /** Three of them nearer than this: surrounded. Two of them nearer than the other: time for a shove. */
  around: 30,
  arm: 25,
  /** Hunted out in the open by two that are this near. */
  hunted: 120,
  /** Further away than this they are out of the picture, and only their eyes are seen at its rim. */
  rim: [190, 260],
  /** So far from home the map is worth a look. */
  far: 420,
} as const;
