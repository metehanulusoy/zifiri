import { TICKS } from '../../data/game.ts';
import { PEOPLE } from '../../data/people.ts';
import { BITE } from '../../data/who.ts';
import { SPECIAL, ZOMBIE_KINDS } from '../../data/zombies.ts';
import { Ev } from '../bus.ts';
import { atHome } from '../economy/places.ts';
import { say } from '../say.ts';
import type { Sim } from '../sim.ts';
import { spawnZombie } from '../spawn.ts';
import { ZState, type GameState, type Person } from '../state.ts';
import { NIGHT_START, nightLength } from '../time.ts';
import type { Mind } from './mind.ts';
import { Bite, bury, fact, nameKey, note } from './roster.ts';

const TEETH = ZOMBIE_KINDS.map(k => (SPECIAL.biters as readonly string[]).includes(k));
const WALKER = ZOMBIE_KINDS.indexOf('walker');
/** People with less health than this cannot do their work, as sim/hurt.ts has it. */
const WOUNDED = 40;

/** Day whose night somebody with a bite does not survive. */
export const lastDay = (p: Person): number => p.biteDay + PEOPLE.turnAfterDays;

/** Is there a bite that nobody has done anything about? */
export const isFeverish = (p: Person): boolean => p.bite === Bite.Hidden || p.bite === Bite.Known;

/** Teeth went through the skin. Most people say so, some are ashamed or afraid of being sent away. */
export function infect(sim: Sim, p: Person, hides = sim.rng.story.chance(PEOPLE.hideBite)): void {
  const { s } = sim;
  if (p.bite !== Bite.None) return;
  p.bite = hides ? Bite.Hidden : Bite.Known;
  p.biteDay = s.day;
  note(s, p, 'turn', 0);
  note(s, p, 'sign', 0);
  note(s, p, 'asked', 0);
  if (p.state !== 'away') tellBite(sim, p);
}

/** The bad news, when it is out. Whoever was bitten far from home brings it along. */
export function tellBite(sim: Sim, p: Person): void {
  if (p.bite === Bite.Known) say(sim, 'people.bite', { name: nameKey(p) });
}

/** The bite is gone, one way or the other. */
export function cure(s: GameState, p: Person, m: Mind): void {
  p.bite = Bite.None;
  m.moan = -1;
  note(s, p, 'asked', 0);
}

/** Was it a zombie with teeth that has just struck this person? */
function isBitten(sim: Sim, p: Person): boolean {
  const { zombies: z } = sim.s;
  for (let i = 0; i < z.n; i++) {
    if (z.alive[i] === 0 || z.state[i] !== ZState.Attack || z.prey[i] !== p.id + 1 || !TEETH[z.kind[i]]) continue;
    if ((z.x[i] - p.x) ** 2 + (z.y[i] - p.y) ** 2 < BITE.near ** 2) return sim.rng.ai.chance(SPECIAL.biteChance);
  }
  return false;
}

/** Notices fresh wounds and what made them. */
export function feelWounds(sim: Sim, p: Person, m: Mind): void {
  if (p.hp < m.hp - 0.5) {
    if (p.hp < WOUNDED && m.hp >= WOUNDED) say(sim, 'people.wounded', { name: nameKey(p) });
    if (isBitten(sim, p)) infect(sim, p);
  }
  m.hp = p.hp;
}

/** The hour of the night at which a bite wins. Drawn late, because travellers can be bitten before we meet them. */
function hourOf(sim: Sim, p: Person): number {
  const { s, rng } = sim;
  if (fact(s, p, 'turn') === 0) {
    const share = rng.story.range(BITE.turns[0], BITE.turns[1]);
    note(s, p, 'turn', NIGHT_START + Math.round(nightLength(s) * share));
  }
  return fact(s, p, 'turn');
}

/** The night after the bite: first a moan that can be heard through the wall, then it is too late. */
export function fever(sim: Sim, p: Person, m: Mind): void {
  const { s, bus } = sim;
  if (!isFeverish(p) || s.day < lastDay(p)) return;
  const wait = BITE.warning * TICKS;
  if (s.day === lastDay(p) && s.t < hourOf(sim, p) - wait) return;
  if (m.moan < 0) {
    m.moan = s.tick;
    bus.emit(Ev.Groan, p.x, p.y, -1, WALKER);
    if (p.state === 'base') say(sim, 'people.moan');
    else if (p.state !== 'waiting') say(sim, 'people.moan.near', { name: nameKey(p) });
  } else if (s.tick - m.moan >= wait) turn(sim, p);
}

/** Nobody lies there afterwards: the body gets up and goes for the others. */
function turn(sim: Sim, p: Person): void {
  const { s, bus } = sim;
  const { x, y } = p;
  const home = p.state === 'base';
  if (home) say(sim, 'people.turned', { name: nameKey(p) });
  else if (p.state !== 'waiting') say(sim, 'people.turned.near', { name: nameKey(p) });
  end(s, p);
  bus.emit(Ev.Lost, x, y, p.id, 0);
  const i = spawnZombie(sim, x, y, 'walker', ZState.Investigate);
  if (i < 0) return;
  s.zombies.tx[i] = home ? s.base.x : s.player.x;
  s.zombies.ty[i] = home ? s.base.y : s.player.y;
}

/** A death without a body in the house. */
function end(s: GameState, p: Person): void {
  if (s.player.carrying === p.id) s.player.carrying = -1;
  p.state = 'dead';
  p.bite = Bite.None;
  note(s, p, 'lies', -1);
  bury(p);
}

/** At dawn the door of the back room is opened, and the doctor looks under every bandage. */
export function visit(sim: Sim, p: Person, m: Mind): void {
  const { s, rng, bus } = sim;
  const doctor = atHome(s, 'doctor');
  if (p.bite === Bite.Hidden && doctor && p.role !== 'doctor') {
    p.bite = Bite.Known;
    note(s, p, 'sign', 1);
    say(sim, 'people.found', { name: nameKey(p) });
    return;
  }
  if (p.bite !== Bite.Shut || s.day - p.biteDay < BITE.days) return;
  if (rng.story.chance(doctor && p.role !== 'doctor' ? BITE.recoverDoctor : BITE.recover)) {
    cure(s, p, m);
    say(sim, 'people.recovered', { name: nameKey(p) });
    return;
  }
  const { x, y } = p;
  end(s, p);
  say(sim, 'people.fadedAway', { name: nameKey(p) });
  bus.emit(Ev.Lost, x, y, p.id, 0);
}
