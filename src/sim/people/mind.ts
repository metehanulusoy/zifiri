import type { Sim } from '../sim.ts';
import type { Person } from '../state.ts';

/** What somebody is busy with, for the picture. Walking shows by itself. */
export type Doing = 'stand' | 'guard' | 'hammer' | 'craft' | 'sit' | 'lie' | 'carried';

/** What one person has in mind right now. Nothing here is saved: after loading everybody thinks anew. */
export interface Mind {
  /** Turning points ahead: x, y and the kind of step. `n` of them, the next one is number `k`. */
  way: number[];
  n: number;
  k: number;
  /** Where that way leads. */
  gx: number;
  gy: number;
  /** The goal is in plain sight. */
  straight: boolean;
  /** Ticks from which to look for the goal and for a way again. */
  look: number;
  next: number;
  /** A short cut to this goal has ended at a corner: every point of the way counts now. */
  wary: boolean;
  /** The last place from where there was a way. */
  ox: number;
  oy: number;
  /** On the way through a door or over a sill, where walls do not count. */
  through: boolean;
  /** Ticks without getting on, and how often that has happened. */
  stuck: number;
  fails: number;
  /** Health when last looked at. */
  hp: number;
  doing: Doing;
  /** Seconds until the next idea, until the next look around, and spent on today's piece of work. */
  timer: number;
  scan: number;
  worked: number;
  moving: boolean;
  /** Seconds until the next shot or stroke, tick of the last one, and what it is aimed at. */
  beat: number;
  struck: number;
  target: number;
  /** Zombie to run from, or -1, the tick to look for a better refuge, and of the last blow to get free. */
  foe: number;
  hide: number;
  shoved: number;
  /** Post on guard, the tick it was chosen, and the tick until which its holder keeps back from it. */
  post: number;
  posted: number;
  back: number;
  /** Structure being mended, and one that cannot be reached. */
  job: number;
  skip: number;
  /** Out on the way to a region, or coming home from it. */
  errand: boolean;
  /** Left behind when the base moved, and not there yet. */
  behind: boolean;
  /** Number of the own bed, or -1, and whether somebody lies in it. */
  bed: number;
  asleep: boolean;
  /** Tick of the moan that announces the end of somebody bitten, -1 before. */
  moan: number;
}

/** A place to stand on guard: the inner side of an opening, and which way it looks. */
export interface Post {
  x: number;
  y: number;
  nx: number;
  ny: number;
  /** How far one sees from here, in pixels. */
  view: number;
  /** Zombies can come in here without breaking anything. */
  gap: boolean;
  /** Out in the open, and where to fall back to when they come too close. */
  out: boolean;
  bx: number;
  by: number;
}

/** Somewhere to sleep: the middle of the bed, the floor beside it, and how high one lies. */
export interface Bed {
  x: number;
  y: number;
  sx: number;
  sy: number;
  angle: number;
  lift: number;
}

/** What the house as a whole keeps in mind. */
export interface Hearth {
  minds: Mind[];
  /** World the lists below were made for: version of the grid, place of the bed, and when. */
  version: number;
  x: number;
  y: number;
  made: number;
  /** Free places to stand in the house, x and y by turns. */
  spots: number[];
  posts: Post[];
  /** Beds for the people, without the player's own; whoever moved in first has the first one. */
  beds: Bed[];
  /** Zombies that are inside right now, as places in the list of zombies. */
  raid: number[];
  /** The last places the player walked past, x and y by turns, the newest at the end. */
  trail: number[];
  /** Ticks of the last search for a way and of the last loud shot. */
  planned: number;
  loud: number;
}

const freshMind = (p: Person): Mind => ({
  way: [],
  n: 0,
  k: 0,
  gx: 0,
  gy: 0,
  straight: false,
  look: 0,
  next: 0,
  wary: false,
  ox: p.x,
  oy: p.y,
  through: false,
  stuck: 0,
  fails: 0,
  hp: p.hp,
  doing: 'stand',
  timer: 0,
  scan: 0,
  worked: 0,
  moving: false,
  beat: 0,
  struck: -999,
  target: -1,
  foe: -1,
  hide: 0,
  shoved: -999,
  post: -1,
  posted: -999,
  back: 0,
  job: -1,
  skip: -1,
  errand: false,
  behind: false,
  bed: -1,
  asleep: false,
  moan: -1,
});

const hearths = new WeakMap<Sim, Hearth>();

export function hearthOf(sim: Sim): Hearth {
  let h = hearths.get(sim);
  if (!h) {
    h = {
      minds: [],
      version: -1,
      x: 0,
      y: 0,
      made: -999,
      spots: [],
      posts: [],
      beds: [],
      raid: [],
      trail: [],
      planned: -1,
      loud: -999,
    };
    hearths.set(sim, h);
  }
  return h;
}

export function mindOf(h: Hearth, p: Person): Mind {
  return (h.minds[p.id] ??= freshMind(p));
}

/** Forgets the way, for example after being set down somewhere else. */
export function loseWay(m: Mind): void {
  m.n = 0;
  m.k = 0;
  m.look = 0;
  m.next = 0;
  m.straight = false;
  m.through = false;
  m.wary = false;
  m.stuck = 0;
  m.fails = 0;
}
