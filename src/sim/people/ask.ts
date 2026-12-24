import { PEOPLE } from '../../data/people.ts';
import { ASK } from '../../data/who.ts';
import { sees } from '../../world/cast.ts';
import { owned } from '../bag.ts';
import { atHome } from '../economy/places.ts';
import type { Sim } from '../sim.ts';
import type { Person } from '../state.ts';
import { lastDay } from './bite.ts';
import { isCalm } from './calm.ts';
import { Bite, fact, nameKey, note, takesRoom } from './roster.ts';

/*
 * Questions to the player. The interface looks for its words under `people.<kind>`: `.d` is the text,
 * `.o0`, `.o1` are the answers and `.o0.d` a line below them. Everything that changes goes through `data`,
 * where a value with an @ is a text key of its own.
 */

/** Somebody the player has found: who he is, what he can do, and will he come along? */
export function askToCome(sim: Sim, p: Person): void {
  const { s } = sim;
  if (s.dialog) return;
  note(s, p, 'met', fact(s, p, 'met') + 1);
  s.dialog = {
    kind: 'meet',
    id: p.id,
    options: 2,
    data: {
      name: nameKey(p),
      fear: `@who.${p.who}.fear`,
      wish: `@who.${p.who}.wish`,
      more: p.hurt ? '@people.meet.hurt' : '',
      yes: p.hurt ? '@people.meet.carry' : '@people.meet.yes',
      gift: `@role.${p.role}.d`,
    },
  };
}

/** Six are here already. Who leaves, or does nobody? */
export function askForRoom(sim: Sim, p: Person): void {
  const { s } = sim;
  if (s.dialog) return;
  const list = s.people.filter(q => q !== p && takesRoom(q)).slice(0, PEOPLE.max);
  const data: Record<string, number | string> = { name: nameKey(p), who: p.who };
  list.forEach((q, k) => {
    data['p' + k] = q.id;
    data['o' + k] = nameKey(q);
    data['r' + k] = `@role.${q.role}`;
  });
  data['o' + list.length] = '@people.full.no';
  data['r' + list.length] = '';
  s.dialog = { kind: 'full', id: p.id, options: list.length + 1, data };
}

/** What can be done about a bite, in this order. */
export type Remedy = 'treat' | 'room' | 'send' | 'stay' | 'wait';

/** A bite is out in the open. Only what can really be done is offered. */
export function askAboutBite(sim: Sim, p: Person, hidden = false): void {
  const { s } = sim;
  if (s.dialog) return;
  note(s, p, 'asked', 1);
  const home = p.state === 'base';
  const pills = owned(s, 'antibiotic') > 0;
  const list: Remedy[] = [];
  if (pills) list.push('treat');
  if (home) list.push('room', 'send');
  else list.push('stay');
  list.push('wait');
  const data: Record<string, number | string> = {
    name: nameKey(p),
    story: hidden ? '@people.bitten.hidden' : '@people.bitten.known',
    when: s.day >= lastDay(p) ? '@people.bitten.tonight' : '@people.bitten.tomorrow',
    pills: pills ? '' : '@people.noPills',
  };
  const doctor = atHome(s, 'doctor') && p.role !== 'doctor';
  const hints: Record<Remedy, string> = {
    treat: '@people.bitten.pills',
    room: `@people.bitten.room.${doctor ? 'doctor' : 'alone'}`,
    send: '@people.bitten.send.d',
    stay: '@people.bitten.stay.d',
    wait: '',
  };
  list.forEach((what, k) => {
    data['c' + k] = what;
    data['o' + k] = `@people.bitten.${what}`;
    data['r' + k] = hints[what];
  });
  s.dialog = { kind: 'bitten', id: p.id, options: list.length, data };
}

/** Once the player stands before somebody with a known bite, the question comes up by itself. */
export function raiseBites(sim: Sim): void {
  const { s, world } = sim;
  const { player } = s;
  const p = s.people.find(
    q =>
      q.bite === Bite.Known &&
      (q.state === 'base' || q.state === 'follow') &&
      fact(s, q, 'asked') === 0 &&
      (q.x - player.x) ** 2 + (q.y - player.y) ** 2 < ASK * ASK,
  );
  if (p && isCalm(sim) && sees(world, player.x, player.y, p.x, p.y)) askAboutBite(sim, p);
}
