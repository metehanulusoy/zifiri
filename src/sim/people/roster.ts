import { clamp } from '../../core/dmath.ts';
import { MORALE, PEOPLE, type Job } from '../../data/people.ts';
import { SKILLS } from '../../data/skills.ts';
import { FIRST_JOB, HEART, NAMED, PACE, WHO, type Topic } from '../../data/who.ts';
import { MAP, TILE, type World } from '../../world/grid.ts';
import { hasSkill } from '../bag.ts';
import { Ev } from '../bus.ts';
import { say, tally } from '../say.ts';
import type { Sim } from '../sim.ts';
import type { GameState, Person } from '../state.ts';

/** Values of Person.bite. */
export const Bite = { None: 0, Hidden: 1, Known: 2, Shut: 3 } as const;

/** Zombies remember their prey in a byte, so the list of people must stay short. */
const MOST = 250;

/** Person.region of somebody who sits in the player's truck; the state is 'carried', so nobody hunts him there. */
export const RIDING = -1;
/** Person.region of somebody who is walking out for good. */
export const LEAVING = -2;

/** Small facts about one person. They live among the story flags, so they are saved. Days count from 1. */
export type Fact =
  | 'home' // day of moving in, 0 for somebody who never lived here
  | 'met' // how often the first question was asked
  | 'heard' // 1 after the first call through the window
  | 'came' // 1 once the player said yes
  | 'wish' // day on which the big wish came true, or the small one was mentioned
  | 'fear' // last day the fear came true
  | 'sign' // 1 after a hidden bite gave its first sign or was found
  | 'turn' // tick of the night on which a bite wins
  | 'asked' // 1 once the player was asked what to do about the bite
  | 'talks' // day * 100 + talks that day
  | 'line' // next line of the trade
  | 'hands' // health points left to put into the walls today
  | 'made' // last day something was finished at the bench
  | 'out' // last day of setting out to scavenge
  | 'back' // last day of a return from it
  | 'next' // region to go to next time, chosen while still out there
  | 'ate' // last supper as day * 10 + dish: 0 nothing, 1 cold, 2 warm
  | 'drank' // the same for water
  | 'slept' // last night as day * 10 + 1 in a bed
  | 'row' // last day of a quarrel
  | 'lies'; // day of a death, as long as the body lies there

/** Names of the flags, put together once, because some are read every tick. */
const FLAGS: Partial<Record<Fact, string[]>> = {};
const flagOf = (p: Person, what: Fact): string => ((FLAGS[what] ??= [])[p.id] ??= `p${p.id}.${what}`);

export const fact = (s: GameState, p: Person, what: Fact): number => s.story.flags[flagOf(p, what)] ?? 0;

export function note(s: GameState, p: Person, what: Fact, value: number): void {
  s.story.flags[flagOf(p, what)] = value;
}

/** The same for the whole house. */
export type HouseFact =
  | 'supper' // last day a supper was served
  | 'plates' // plates left over in the pot
  | 'warned' // last day the empty chest was mentioned
  | 'lit' // looks at the lamps tonight that found one burning
  | 'dim' // and those that found none
  | 'fog' // looks out of the window tonight that found fog
  | 'wet' // rain or snow without a fire
  | 'tune' // a radio with power
  | 'mute' // and one without
  | 'dry' // 1 when a generator went silent tonight
  | 'light' // the last night as day * 10 + 1 with light, 2 without, 0 when nobody was awake
  | 'litDay' // first day after a night with light
  | 'died' // last day of a death
  | 'news' // last day somebody moved in
  | 'hearts' // day * 10 + fears and wishes told that day
  | 'said' // day * 10 + remarks made without being asked
  | 'wave' // day * 10 + number of the last wave the radio operator has announced
  | `air.${Topic}`; // day * 10 + how often this was talked about that day

const HOUSE: Partial<Record<HouseFact, string>> = {};
const houseFlag = (what: HouseFact): string => (HOUSE[what] ??= 'home.' + what);

export const house = (s: GameState, what: HouseFact): number => s.story.flags[houseFlag(what)] ?? 0;

export function chalk(s: GameState, what: HouseFact, value: number): void {
  s.story.flags[houseFlag(what)] = value;
}

export const nameKey = (p: Person): string => `@who.${p.who}.name`;

export const personById = (s: GameState, id: number): Person | null => s.people[id] ?? null;

/** Lives in the base, on an errand or not. */
export const isResident = (p: Person): boolean => p.state === 'base' || p.state === 'away';

export const residents = (s: GameState): Person[] => s.people.filter(isResident);

/** The people of the house in the order in which they moved in. */
export function bySeniority(s: GameState): Person[] {
  return s.people
    .filter(p => isResident(p) && p.region !== LEAVING)
    .sort((a, b) => fact(s, a, 'home') - fact(s, b, 'home') || a.id - b.id);
}

/** Lives here or is on the way with the player. Whoever is walking out has given up his place. */
export const takesRoom = (p: Person): boolean =>
  (isResident(p) && p.region !== LEAVING) || p.state === 'follow' || p.state === 'carried';

/** Beds taken or promised. */
export function heads(s: GameState): number {
  let n = 0;
  for (const p of s.people) if (takesRoom(p)) n++;
  return n;
}

export const isFull = (s: GameState): boolean => heads(s) >= PEOPLE.max;

export function buildingAt(w: World, x: number, y: number): number {
  const tx = Math.floor(x / TILE);
  const ty = Math.floor(y / TILE);
  return tx < 0 || ty < 0 || tx >= MAP || ty >= MAP ? 0 : w.building[ty * MAP + tx];
}

/** Inside the house of the base, or close enough to its bed. */
export function isAtHome(sim: Sim, x: number, y: number): boolean {
  const { base } = sim.s;
  const home = buildingAt(sim.world, base.x, base.y);
  if (home !== 0 && buildingAt(sim.world, x, y) === home) return true;
  return (x - base.x) ** 2 + (y - base.y) ** 2 < PACE.arrive ** 2;
}

/** Changes somebody's mood. A calm voice in the house softens every loss. */
export function cheer(s: GameState, p: Person, by: number): void {
  const d = by < 0 && hasSkill(s, 'calmVoice') ? by * SKILLS.calmVoice.value : by;
  p.morale = clamp(p.morale + d, 0, HEART.most);
}

/** Can stand on his own feet and do a day's work. */
export const isFit = (p: Person): boolean => !p.hurt && p.bite !== Bite.Shut;

/** Puts somebody into the world. Returns null when the list is full. */
export function createPerson(sim: Sim, who: number, x: number, y: number, angle = 0): Person | null {
  const { people } = sim.s;
  if (people.length >= MOST) return null;
  const { role } = WHO[who];
  const p: Person = {
    id: people.length,
    role,
    who,
    x,
    y,
    px: x,
    py: y,
    angle,
    hp: PEOPLE.hp,
    state: 'waiting',
    job: FIRST_JOB[role],
    region: 0,
    morale: MORALE.start,
    hurt: false,
    bite: Bite.None,
    biteDay: 0,
    cool: 0,
    hunger: 0,
    tx: x,
    ty: y,
  };
  people.push(p);
  return p;
}

/** A traveller nobody has met yet, or -1. Whoever left without a word may come by again. */
export function freshFace(sim: Sim): number {
  const { s, rng } = sim;
  const free: number[] = [];
  for (let who = NAMED; who < WHO.length; who++)
    if (!s.people.some(p => p.who === who && (p.state !== 'gone' || fact(s, p, 'met') > 0))) free.push(who);
  return free.length === 0 ? -1 : rng.story.pick(free);
}

/** The door closes behind somebody new. */
export function moveIn(sim: Sim, p: Person): void {
  const { s } = sim;
  if (s.player.carrying === p.id) s.player.carrying = -1;
  p.state = 'base';
  p.region = 0;
  p.cool = 0;
  p.tx = p.x;
  p.ty = p.y;
  if (fact(s, p, 'home') > 0) return;
  note(s, p, 'home', s.day);
  chalk(s, 'news', s.day);
  tally(sim, 'joined');
  say(sim, 'people.joined', { name: nameKey(p) });
  sim.bus.emit(Ev.Joined, p.x, p.y, p.id);
}

/**
 * Somebody who lives in the base at once: the one who still waits in town, or somebody new. For the developer
 * address, the balance bot and the tests.
 */
export function bringHome(sim: Sim, who: number, x: number, y: number, job?: Job): Person | null {
  const p = sim.s.people.find(q => q.who === who && q.state === 'waiting') ?? createPerson(sim, who, x, y);
  if (!p) return null;
  p.x = p.px = x;
  p.y = p.py = y;
  moveIn(sim, p);
  if (job) p.job = job;
  return p;
}

/** Out there for the day, or on the way home with a full bag. */
export const isOut = (s: GameState, p: Person): boolean =>
  p.state === 'away' || (p.state === 'base' && fact(s, p, 'out') > fact(s, p, 'back'));

/** Takes a body off the map. The name stays, on the wall and in the list. */
export function bury(p: Person): void {
  p.x = p.px = p.y = p.py = -4 * TILE;
}

/** Somebody goes for good. The others hear about it through the event. */
export function moveOut(sim: Sim, p: Person): void {
  const { s } = sim;
  if (s.player.carrying === p.id) s.player.carrying = -1;
  p.state = 'gone';
  sim.bus.emit(Ev.Lost, p.x, p.y, p.id, 1);
}
