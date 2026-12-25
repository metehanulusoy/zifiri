import { ITEMS } from '../../data/items.ts';
import { PEOPLE } from '../../data/people.ts';
import { HEALING, HEART } from '../../data/who.ts';
import { countIn, hasSkill, takeFrom, takeOwned } from '../bag.ts';
import { withinReach } from '../interact.ts';
import { say } from '../say.ts';
import type { Deed, Sim } from '../sim.ts';
import type { Person } from '../state.ts';
import { askForRoom, type Remedy } from './ask.ts';
import { cure } from './bite.ts';
import { isCalm } from './calm.ts';
import { dismiss } from './errand.ts';
import { setDown } from './follow.ts';
import { hearthOf, loseWay, mindOf } from './mind.ts';
import { Bite, cheer, fact, isAtHome, isFull, isResident, moveIn, nameKey, note, personById } from './roster.ts';
import { isTalkative, speak, talkTo } from './talk.ts';

/** The nearest person in reach who fits, as something to do for the player. */
function near(sim: Sim, reach: number, fits: (p: Person) => boolean): Person | null {
  const { player } = sim.s;
  let best: Person | null = null;
  let score = Infinity;
  for (const p of sim.s.people) {
    const d2 = (p.x - player.x) ** 2 + (p.y - player.y) ** 2;
    if (d2 >= score || d2 > reach * reach || !fits(p) || !withinReach(sim, p.x, p.y, reach)) continue;
    score = d2;
    best = p;
  }
  return best;
}

const bandages = (sim: Sim): number => countIn(sim.s.player.slots, 'bandage');

/** Whoever has said yes but cannot walk is picked up without another question. */
const isLoad = (sim: Sim, p: Person): boolean =>
  p.hurt &&
  sim.s.player.carrying < 0 &&
  ((p.state === 'waiting' && fact(sim.s, p, 'came') > 0) || (p.state === 'follow' && bandages(sim) === 0));

const isPatient = (sim: Sim, p: Person): boolean =>
  p.hurt && (p.state === 'follow' || p.state === 'base') && isTalkative(p) && bandages(sim) > 0;

export function lift(sim: Sim, p: Person): void {
  const { player } = sim.s;
  if (player.carrying >= 0) {
    say(sim, 'people.why.handsFull');
    return;
  }
  p.state = 'carried';
  p.region = 0;
  player.carrying = p.id;
  loseWay(mindOf(hearthOf(sim), p));
  say(sim, hasSkill(sim.s, 'strongBack') ? 'people.lifted.easy' : 'people.lifted', { name: nameKey(p) });
}

/** From now on this person belongs to the player's group. */
export function takeAlong(sim: Sim, p: Person): void {
  const { s } = sim;
  if (p.state !== 'waiting') return;
  note(s, p, 'came', 1);
  if (isAtHome(sim, p.x, p.y)) {
    moveIn(sim, p);
    return;
  }
  if (p.hurt) {
    lift(sim, p);
    return;
  }
  p.state = 'follow';
  p.region = 0;
  loseWay(mindOf(hearthOf(sim), p));
  say(sim, 'people.follows', { name: nameKey(p) });
}

const talk: Deed = {
  kind: 'talk',
  find(sim, _x, _y, reach) {
    const p = near(sim, reach, q => isTalkative(q) && !(q.state === 'waiting' && isLoad(sim, q)));
    // Nobody chats with the dead at the door, and the sign would hang in the middle of the fight.
    if (!p || (p.state !== 'waiting' && !isCalm(sim))) return null;
    // A stranger has no name yet.
    const known = p.state !== 'waiting' || fact(sim.s, p, 'met') > 0;
    const rank = p.state === 'waiting' ? 0 : p.bite === Bite.Known ? 1 : p.state === 'base' ? 3 : 5;
    const arg = known ? nameKey(p) : `@role.${p.role}`;
    return { kind: 'talk', id: p.id, x: p.x, y: p.y, label: 'people.talk', arg, hold: 0, rank };
  },
  done(sim, id) {
    const p = personById(sim.s, id);
    if (p) talkTo(sim, p);
  },
};

const carry: Deed = {
  kind: 'carry',
  find(sim, _x, _y, reach) {
    const p = near(sim, reach, q => isLoad(sim, q));
    if (!p) return null;
    return { kind: 'carry', id: p.id, x: p.x, y: p.y, label: 'people.carry', arg: nameKey(p), hold: 0.6, rank: 2 };
  },
  done(sim, id) {
    const p = personById(sim.s, id);
    if (p && isLoad(sim, p)) lift(sim, p);
  },
};

const putDown: Deed = {
  kind: 'putDown',
  find(sim, x, y) {
    const p = personById(sim.s, sim.s.player.carrying);
    if (p?.state !== 'carried') return null;
    return { kind: 'putDown', id: p.id, x, y, label: 'people.putDown', arg: nameKey(p), hold: 0.3, rank: 8 };
  },
  done(sim, id) {
    const { s } = sim;
    const p = personById(s, id);
    if (!p || s.player.carrying !== id) return;
    s.player.carrying = -1;
    setDown(p, mindOf(hearthOf(sim), p));
  },
};

const patch: Deed = {
  kind: 'patch',
  find(sim, _x, _y, reach) {
    const p = near(sim, reach, q => isPatient(sim, q));
    if (!p) return null;
    const hold = ITEMS.bandage.use;
    return { kind: 'patch', id: p.id, x: p.x, y: p.y, label: 'people.patch', arg: nameKey(p), hold, rank: 2 };
  },
  done(sim, id) {
    const { s } = sim;
    const p = personById(s, id);
    if (!p || !isPatient(sim, p) || takeFrom(s.player.slots, 'bandage', 1) === 0) return;
    p.hp = Math.min(PEOPLE.hp, p.hp + ITEMS.bandage.heal!);
    mindOf(hearthOf(sim), p).hp = p.hp;
    p.hurt = p.hp < HEALING.fit;
    cheer(s, p, HEART.thanks);
    speak(sim, p, 'people.thanks.0');
  },
};

export const peopleDeeds: Deed[] = [talk, carry, putDown, patch];

function answerRoom(sim: Sim, p: Person, one: Person | null): void {
  // The last answer sends nobody away, and the traveller goes on waiting.
  if (!one) return;
  sendAway(sim, one);
  takeAlong(sim, p);
}

function answerBite(sim: Sim, p: Person, what: Remedy): void {
  const { s } = sim;
  const m = mindOf(hearthOf(sim), p);
  if (what === 'treat') {
    if (takeOwned(s, 'antibiotic', 1) === 0) {
      say(sim, 'people.noPills');
      return;
    }
    cure(s, p, m);
    cheer(s, p, HEART.thanks);
    say(sim, 'people.treated', { name: nameKey(p) });
    // Only those who hid it have something to be sorry for.
    speak(sim, p, `people.thanks.${fact(s, p, 'sign') > 0 ? 1 : 0}`);
  } else if (what === 'room') {
    p.bite = Bite.Shut;
    p.biteDay = s.day;
    m.moan = -1;
    m.moving = false;
    say(sim, 'people.locked', { name: nameKey(p) });
  } else if (what === 'send' || what === 'stay') sendAway(sim, p);
}

/** Out of the house, or left behind on the way. */
export function sendAway(sim: Sim, p: Person): void {
  const m = mindOf(hearthOf(sim), p);
  if (isResident(p)) dismiss(sim, p, m);
  else if (p.state === 'follow' || p.state === 'carried') {
    if (sim.s.player.carrying === p.id) sim.s.player.carrying = -1;
    setDown(p, m);
    say(sim, 'people.waits', { name: nameKey(p) });
  }
}

/** The player has chosen an answer to one of the questions in ask.ts. */
export function reply(sim: Sim, choice: number): void {
  const { s } = sim;
  const { dialog } = s;
  if (!dialog || (dialog.kind !== 'meet' && dialog.kind !== 'full' && dialog.kind !== 'bitten')) return;
  s.dialog = null;
  const p = personById(s, dialog.id);
  if (!p || p.state === 'dead' || p.state === 'gone') return;
  if (dialog.kind === 'full') answerRoom(sim, p, personById(s, Number(dialog.data['p' + choice] ?? -1)));
  else if (dialog.kind === 'bitten') answerBite(sim, p, dialog.data['c' + choice] as Remedy);
  else if (choice === 0 && isFull(s)) askForRoom(sim, p);
  else if (choice === 0) takeAlong(sim, p);
}
