import { HEART, WHO, type Fear, type Wish } from '../../data/who.ts';
import { isHome } from '../economy/places.ts';
import { say } from '../say.ts';
import type { Sim } from '../sim.ts';
import type { GameState, Person } from '../state.ts';
import { chalk, cheer, fact, house, nameKey, note } from './roster.ts';
import { fetch, ownStructure, stored } from './stores.ts';

/** Wishes that come true once and for all. The others make a good evening, again and again. */
const BIG = new Set<Wish>(['soup', 'garden', 'turbine', 'samples', 'targets', 'voice', 'walls']);

export const fears = (p: Person, fear: Fear): boolean => WHO[p.who].fear === fear;
export const wishes = (p: Person, wish: Wish): boolean => WHO[p.who].wish === wish;

/** A few of these a day are a story, a dozen are noise. */
function tell(sim: Sim, key: string, p: Person): void {
  const { s } = sim;
  const seen = house(s, 'hearts');
  const n = Math.floor(seen / 10) === s.day ? seen % 10 : 0;
  if (n >= HEART.told) return;
  chalk(s, 'hearts', s.day * 10 + n + 1);
  say(sim, key, { name: nameKey(p) });
}

/** What somebody is afraid of has happened. Counts once a day. */
export function scare(sim: Sim, p: Person, fear: Fear, by: number = HEART.fear): void {
  const { s } = sim;
  if (!fears(p, fear) || fact(s, p, 'fear') === s.day) return;
  note(s, p, 'fear', s.day);
  cheer(s, p, by);
  tell(sim, `people.fear.${fear}`, p);
}

/** What somebody hoped for has come true. Returns true when it was a big moment. */
export function please(sim: Sim, p: Person, wish: Wish): boolean {
  const { s } = sim;
  if (!wishes(p, wish)) return false;
  const first = fact(s, p, 'wish') === 0;
  if (BIG.has(wish)) {
    if (!first) return false;
    note(s, p, 'wish', s.day);
    cheer(s, p, HEART.wish);
    say(sim, `people.wish.${wish}`, { name: nameKey(p) });
    return true;
  }
  cheer(s, p, HEART.small);
  if (first) {
    note(s, p, 'wish', s.day);
    tell(sim, `people.wish.${wish}`, p);
  }
  return false;
}

/** How the last night was, as far as people care. */
export interface Night {
  lit: boolean;
  dark: boolean;
  fog: boolean;
  wet: boolean;
  music: boolean;
  mute: boolean;
  /** A generator fell silent. */
  dry: boolean;
  red: boolean;
}

/** The fears of the night, one after the other; darkness itself is counted with the morale. */
export function badDreams(sim: Sim, p: Person, night: Night, bed: boolean): void {
  if (night.red) scare(sim, p, 'red');
  if (night.fog) scare(sim, p, 'fog');
  if (night.dry) scare(sim, p, 'silence');
  if (night.mute) scare(sim, p, 'noAnswer');
  if (night.wet || !bed) scare(sim, p, 'cold');
}

const gardens = (s: GameState): number => s.structures.filter(st => st?.kind === 'garden' && isHome(s, st)).length;

const SAMPLES = ['sample1', 'sample2', 'sample3'] as const;

/** Do we have all three samples, or what was made of them? */
function hasSamples(s: GameState): boolean {
  const own = (id: (typeof SAMPLES)[number]): boolean =>
    stored(s, id) > 0 || s.player.slots.some(q => q?.id === id);
  return (s.story.flags.antidote ?? 0) > 0 || SAMPLES.every(own);
}

/** Is the radio tower on the air again? The story keeps that under this name. */
const hasTower = (s: GameState): boolean => (s.story.flags.tower ?? 0) > 0;

/** The wishes a morning can fulfil. Returns true when there is soup for everybody. */
export function goodMorning(sim: Sim, p: Person, night: Night, bed: boolean): boolean {
  const { s } = sim;
  switch (WHO[p.who].wish) {
    case 'soup': {
      const pot = stored(s, 'food') + stored(s, 'meal') >= HEART.soup && stored(s, 'water') >= HEART.soup;
      return pot && !p.hurt && please(sim, p, 'soup');
    }
    case 'garden':
      if (gardens(s) >= HEART.gardens) please(sim, p, 'garden');
      break;
    case 'turbine':
      if (!night.dry && ownStructure(s, 'generator')?.powered) please(sim, p, 'turbine');
      break;
    case 'samples':
      if (hasSamples(s)) please(sim, p, 'samples');
      break;
    case 'targets': {
      const { wood, cloth } = HEART.board;
      if (p.job !== 'rest' || fact(s, p, 'wish') > 0) break;
      if (stored(s, 'wood') < wood || stored(s, 'cloth') < cloth) break;
      fetch(s, 'wood', wood);
      fetch(s, 'cloth', cloth);
      please(sim, p, 'targets');
      break;
    }
    case 'voice':
      if (hasTower(s)) please(sim, p, 'voice');
      break;
    case 'walls':
      if (s.base.level >= HEART.walls) please(sim, p, 'walls');
      break;
    case 'bed':
      if (bed) please(sim, p, 'bed');
      break;
    case 'book':
      if (stored(s, 'book') > 0) please(sim, p, 'book');
      break;
    case 'song':
      if (night.music) please(sim, p, 'song');
      break;
    case 'light':
      if (night.lit) please(sim, p, 'light');
      break;
    default:
      // Tea is served in the evening, see needs.ts.
      break;
  }
  return false;
}
