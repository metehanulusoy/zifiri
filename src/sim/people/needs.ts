import { MORALE, PEOPLE } from '../../data/people.ts';
import { SKILLS } from '../../data/skills.ts';
import { HEALING, HEART, LINES, WHO } from '../../data/who.ts';
import { hasSkill, inBase, makeStack } from '../bag.ts';
import { atHome } from '../economy/places.ts';
import { isWetOut } from '../fitness.ts';
import { collectLamps } from '../light.ts';
import { say } from '../say.ts';
import type { Sim } from '../sim.ts';
import { fogAmount } from '../sky.ts';
import type { GameState, Person } from '../state.ts';
import { isRed } from '../time.ts';
import { visit } from './bite.ts';
import { badDreams, goodMorning, please, scare, wishes, type Night } from './hearts.ts';
import { handsFor } from './labour.ts';
import { mindOf, type Hearth } from './mind.ts';
import {
  Bite,
  bySeniority,
  chalk,
  cheer,
  fact,
  house,
  isFit,
  isResident,
  LEAVING,
  nameKey,
  note,
} from './roster.ts';
import { fetch, ownStructure, putAway, stored } from './stores.ts';

const Dish = { None: 0, Cold: 1, Warm: 2 } as const;

/** Everybody with a plate on the table, the hungriest first. */
function eaters(s: GameState): Person[] {
  return s.people
    .filter(p => isResident(p) && p.region !== LEAVING)
    .sort((a, b) => b.hunger - a.hunger || a.id - b.id);
}

const share = (s: GameState): number => (atHome(s, 'cook') ? PEOPLE.cookShare : 1);

/** Plates and cups in the stores. A cook makes two plates out of one tin. */
export function larder(s: GameState): { food: number; water: number } {
  return {
    food: house(s, 'plates') + (stored(s, 'food') + stored(s, 'meal')) * share(s),
    water: stored(s, 'water') + stored(s, 'tea'),
  };
}

/** What is missing for tonight's supper. */
export function missing(s: GameState): { food: number; water: number } {
  const n = eaters(s).length;
  const has = larder(s);
  return {
    food: Math.max(0, Math.ceil((n * PEOPLE.food - has.food) / share(s))),
    water: Math.max(0, n * PEOPLE.water - has.water),
  };
}

/** Somebody looks into the chest at the beginning of dusk, while there is still time to fill it. */
export function lookIntoChest(sim: Sim): void {
  const { s } = sim;
  chalk(s, 'warned', s.day);
  const { food, water } = missing(s);
  if (food > 0 && water > 0) say(sim, 'people.short.both', { food, water });
  else if (food > 0) say(sim, 'people.short.food', { n: food });
  else if (water > 0) say(sim, 'people.short.water', { n: water });
}

/** The next plate. With a cook in the house every plate is a warm one. */
function serve(s: GameState, cook: boolean): number {
  const left = house(s, 'plates');
  if (left > 0) {
    chalk(s, 'plates', left - 1);
    return cook ? Dish.Warm : Dish.Cold;
  }
  // Without a cook the ready meals come first, with one they are kept for the road.
  const order = cook ? (['food', 'meal'] as const) : (['meal', 'food'] as const);
  for (const id of order) {
    if (fetch(s, id, PEOPLE.food) === 0) continue;
    chalk(s, 'plates', share(s) - 1);
    return cook || id === 'meal' ? Dish.Warm : Dish.Cold;
  }
  return Dish.None;
}

/** One cup for everybody; whoever dreams of tea gets tea, if there is any. */
function pour(sim: Sim, p: Person): boolean {
  const { s } = sim;
  if (wishes(p, 'tea') && fetch(s, 'tea', PEOPLE.water) > 0) {
    please(sim, p, 'tea');
    return true;
  }
  return fetch(s, 'water', PEOPLE.water) > 0 || fetch(s, 'tea', PEOPLE.water) > 0;
}

/** Supper: one plate and one cup for each. Whoever goes without loses heart. */
export function supper(sim: Sim): void {
  const { s } = sim;
  chalk(s, 'supper', s.day);
  const cook = atHome(s, 'cook');
  const table = eaters(s);
  let hungry = 0;
  let thirsty = 0;
  let warm = false;
  for (const p of table) {
    // Fever takes the appetite away: the first sign of a hidden bite.
    if (p.bite === Bite.Hidden) {
      note(s, p, 'ate', s.day * 10 + Dish.Cold);
      note(s, p, 'drank', s.day * 10 + 1);
      say(sim, 'people.noAppetite', { name: nameKey(p) });
      continue;
    }
    const dish = serve(s, cook);
    const cup = pour(sim, p);
    note(s, p, 'ate', s.day * 10 + dish);
    note(s, p, 'drank', s.day * 10 + (cup ? 1 : 0));
    p.hunger = dish === Dish.None ? p.hunger + 1 : 0;
    if (dish === Dish.None) hungry++;
    if (dish === Dish.Warm) warm = true;
    if (!cup) thirsty++;
    cheer(s, p, (dish === Dish.None ? MORALE.hungry : 0) + (cup ? 0 : MORALE.thirsty));
    if (dish === Dish.Warm) cheer(s, p, MORALE.meal);
  }
  if (table.length === 0) return;
  if (hungry > 0) say(sim, 'people.noFood', { n: hungry });
  if (thirsty > 0) say(sim, 'people.noWater', { n: thirsty });
  if (hungry + thirsty === 0) say(sim, warm ? 'people.supper.warm' : 'people.supper');
  if (larder(s).food < 1) for (const p of table) scare(sim, p, 'emptyPot');
}

const NIGHTLY = ['lit', 'dim', 'fog', 'wet', 'tune', 'mute', 'dry'] as const;

/** A new night has its own tally. */
export function lightsOut(s: GameState): void {
  for (const what of NIGHTLY) chalk(s, what, 0);
}

/** Is a lamp, a fire or at least a candle burning at home? */
function isLit(sim: Sim): boolean {
  const { list, n } = collectLamps(sim);
  for (let k = 0; k < n; k++) {
    const l = list[k];
    if ((l.id >= 0 || l.kind === 'candle') && inBase(sim.s, l.x, l.y)) return true;
  }
  return false;
}

/** Once a second at night: how is it at home? The answers are added up and judged in the morning. */
export function keepWatch(sim: Sim): void {
  const { s } = sim;
  const more = (what: (typeof NIGHTLY)[number]): void => chalk(s, what, house(s, what) + 1);
  more(isLit(sim) ? 'lit' : 'dim');
  if (fogAmount(s) > 0.5) more('fog');
  if (isWetOut(s) && !(ownStructure(s, 'campfire')?.fuel ?? 0)) more('wet');
  const radio = ownStructure(s, 'radio');
  if (radio) more(radio.powered ? 'tune' : 'mute');
}

/** Sums up the night that has just ended. Whoever slept through a death skips it: no answers, no judgement. */
function readNight(s: GameState): Night {
  const lit = house(s, 'lit');
  const dim = house(s, 'dim');
  const most = (what: 'fog' | 'wet' | 'tune' | 'mute'): boolean => house(s, what) * 2 > lit + dim;
  return {
    lit: lit > dim,
    dark: dim > lit,
    fog: most('fog'),
    wet: most('wet'),
    music: most('tune'),
    mute: most('mute'),
    dry: house(s, 'dry') > 0,
    red: isRed(s.day - 1),
  };
}

/** How the night changed somebody's mood. */
function judge(sim: Sim, p: Person, night: Night, bed: boolean): void {
  const { s } = sim;
  let up = MORALE.base * (s.base.level - 1);
  let down = 0;
  if (night.lit) up += MORALE.light;
  // Whoever is afraid of the dark takes it twice as hard.
  if (night.dark) down += MORALE.dark * (WHO[p.who].fear === 'dark' ? 2 : 1);
  if (bed) up += MORALE.bed;
  else down += MORALE.noBed;
  if (night.music) up += MORALE.music;
  if (p.job === 'rest') up += HEART.small;
  if (p.hurt) down += MORALE.hurt;
  cheer(s, p, down);
  cheer(s, p, up);
  if (night.dark) scare(sim, p, 'dark', 0);
  badDreams(sim, p, night, bed);
}

/** Sleep closes wounds, a bed and an infirmary help, an empty stomach does not. */
function mend(sim: Sim, p: Person, bed: boolean): void {
  const { s } = sim;
  if (p.hp >= PEOPLE.hp || p.bite === Bite.Shut) return;
  let gain = HEALING.night + (bed ? HEALING.bed : 0);
  if (ownStructure(s, 'infirmary')) gain += HEALING.infirmary;
  if (p.job === 'rest') gain += HEALING.rest;
  if (p.hunger > 0) gain /= 2;
  p.hp = Math.min(PEOPLE.hp, p.hp + gain);
  if (!p.hurt || p.hp < HEALING.fit) return;
  p.hurt = false;
  say(sim, 'people.well', { name: nameKey(p) });
}

/** The doctor puts one wounded person a day back on his feet. */
function round(sim: Sim, home: readonly Person[]): void {
  const doctor = home.find(p => p.role === 'doctor' && p.state === 'base' && p.bite !== Bite.Shut);
  if (!doctor) return;
  let worst: Person | null = null;
  for (const p of home) if (p.hurt && p.bite !== Bite.Shut && (!worst || p.hp < worst.hp)) worst = p;
  if (!worst) return;
  worst.hp = PEOPLE.hp;
  worst.hurt = false;
  say(sim, 'people.healed', { name: nameKey(worst) });
}

/** With the skill for it everybody rolls a bandage before breakfast. */
function rollBandages(sim: Sim, home: readonly Person[]): void {
  const { s } = sim;
  if (!hasSkill(s, 'fieldMedics')) return;
  const room = HEALING.medicStock - stored(s, 'bandage');
  const hands = home.filter(isFit).length * SKILLS.fieldMedics.value;
  const n = Math.min(room, hands, Math.floor(stored(s, 'cloth') / HEALING.cloth));
  if (n <= 0) return;
  fetch(s, 'cloth', n * HEALING.cloth);
  putAway(sim, makeStack('bandage', n), s.base.x, s.base.y);
  say(sim, 'people.rolled', { n });
}

/** Those below the limit make a scene first. If the next day is no better, they go. */
function lowSpirits(sim: Sim, home: readonly Person[], go: (p: Person) => void): void {
  const { s } = sim;
  for (const p of home) {
    if (p.state !== 'base' || p.morale >= MORALE.leaveBelow || p.bite === Bite.Shut) continue;
    if (fact(s, p, 'row') === s.day - 1 && !p.hurt) {
      say(sim, 'people.leaves', { name: nameKey(p), line: `@people.bye.${p.who % LINES.bye}` });
      go(p);
      continue;
    }
    note(s, p, 'row', s.day);
    for (const q of home) if (q !== p) cheer(s, q, MORALE.quarrel);
    say(sim, 'people.quarrel', { name: nameKey(p) });
    say(sim, 'people.warn', { name: nameKey(p) });
  }
}

/** The morning after: beds, light and weather are weighed, wounds looked at, and some make up their minds. */
export function morning(sim: Sim, h: Hearth, go: (p: Person) => void): void {
  const { s } = sim;
  const night = readNight(s);
  chalk(s, 'light', (s.day - 1) * 10 + (night.lit ? 1 : night.dark ? 2 : 0));
  if (night.lit && house(s, 'litDay') === 0) chalk(s, 'litDay', s.day);
  // Whoever came first has a bed first.
  const home = bySeniority(s);
  let soup = false;
  home.forEach((p, k) => {
    const bed = k < h.beds.length;
    note(s, p, 'slept', (s.day - 1) * 10 + (bed ? 1 : 0));
    judge(sim, p, night, bed);
    if (goodMorning(sim, p, night, bed)) soup = true;
    mend(sim, p, bed);
    note(s, p, 'hands', handsFor(s));
  });
  if (soup) for (const p of home) cheer(s, p, HEART.small);
  round(sim, home);
  for (const p of home) visit(sim, p, mindOf(h, p));
  const alive = home.filter(isResident);
  rollBandages(sim, alive);
  lowSpirits(sim, alive, go);
}
