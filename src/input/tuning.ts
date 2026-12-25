import type { ActionId } from '../app/settings.ts';

/** Numbers that fit the controls to hands and screens. The balance of the game itself lives in src/data. */

export const PAD = {
  /** Radial: below it a stick rests, above it the rest of the way counts from 0 to 1. A thumb lies on the right one. */
  deadMove: 0.24,
  deadAim: 0.27,
  /** Worn sticks never reach the rim. */
  full: 0.9,
  /** A trigger counts from here on and lets go further back, so it cannot flutter. */
  trigger: 0.35,
  release: 0.22,
  /** A push this far moves the focus in menus. */
  menu: 0.5,
  /** Movement that is certainly a hand and not a drifting stick. */
  wake: 0.4,
  /** On a pad that the browser does not know, an axis that lies out here with nobody touching it is a trigger. */
  rim: 0.9,
  /** It was a stick after all if it stays this near the middle for this many frames. */
  middle: 0.1,
  still: 60,
} as const;

/** Without the first nobody can stop the game with a pad, without the second he finds no page: both keep a button. */
export const PAD_KEEPS: readonly ActionId[] = ['pause', 'bag'];

export const STICK = {
  /** Way of the thumb to a full push at normal size, CSS pixels. */
  radius: 70,
  /** The first part is quiet: walk, or aim and light. Beyond it the feet run and the hand strikes. */
  quiet: 0.6,
  /** Coming back this far makes it quiet again; the gap keeps a trembling thumb from flickering. */
  back: 0.5,
  /** Share of the way that does nothing at all. */
  deadMove: 0.12,
  deadAim: 0.16,
  /** Full walking speed is reached here, well inside the quiet part. */
  walk: 0.45,
  /** The slowest step that still feels like walking. */
  creep: 0.35,
  /** Beyond the ring for this long, milliseconds, before it counts. */
  runAfter: 110,
  fireAfter: 70,
  /** After this way of the finger a stick that was moved inwards from the edge is fully in place. */
  settle: 24,
  /** Touches this close to a side edge belong to the gestures of the phone. */
  edge: 20,
} as const;

/** A touch this short and this still is a tap. One that rests longer only means somebody who stands under it. */
export const TAP = { ms: 200, slip: 12, rest: 800 } as const;

/** Standing up, thumbs on their way to both sticks come down so far above their strip at most, CSS pixels. */
export const ABOVE = 90;

/** Two fingers that land together and turn like a key. Angles in radians. */
export const TWIST = { together: 250, first: 0.42, next: 0.7 } as const;

/** Holding the camera button turns the other way round. */
export const HOLD_MS = 340;

/** Milliseconds in which a thumb still means the button that stood there a moment ago. */
export const SETTLE_MS = 450;

export const AIM = {
  /** Length of the aim for sticks, world pixels: how far things are thrown. */
  near: 60,
  far: 170,
  /** Looking where the feet go. */
  walk: 90,
  /** A tap says exactly where, but never closer than this. */
  tap: 24,
  /** After letting go of the stick the aim rests this long before it follows the feet, milliseconds. */
  keep: 600,
  /** Radians per step while it follows the feet. */
  turn: 0.2,
  /** A thumb trembles. The aim follows only what goes beyond this, radians. */
  slackPad: 0.018,
  slackTouch: 0.035,
} as const;

/** Largest angle the aim is bent by, radians, for off, normal and strong: 0, 12 and 18 degrees. */
export const ASSIST = [0, 0.2094, 0.3142] as const;

/** A press that no step has fetched for this long is forgotten, milliseconds. */
export const STALE = 350;

/** Windows sends a Control before AltGr. It is held back this long to see what follows, milliseconds. */
export const ALTGR_MS = 30;

export const WHEEL = {
  /** One notch, or this much of a smooth wheel, is one slot. */
  notch: 100,
  /** Never faster than this, milliseconds. */
  every: 80,
  /** After this silence the next movement is a new notch; a touch pad sends its stream much closer together. */
  idle: 50,
} as const;

/** Another device takes over at once with a press, but a mere movement has to wait this long, milliseconds. */
export const SWITCH_MS = 500;
/** Way of the mouse that is meant, CSS pixels. */
export const MOUSE_MOVE = 8;
