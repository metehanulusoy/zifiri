import { MORALE, PEOPLE } from '../../data/people.ts';
import { HEART, LINES, PACE, TOPICS, type Topic } from '../../data/who.ts';
import { sees } from '../../world/cast.ts';
import { Ev } from '../bus.ts';
import { isSnowing, isWetOut } from '../fitness.ts';
import { say } from '../say.ts';
import type { Sim } from '../sim.ts';
import { fogAmount } from '../sky.ts';
import type { GameState, Person } from '../state.ts';
import { isFinal, isNight, isRed, Part, partOf } from '../time.ts';
import { askAboutBite, askToCome } from './ask.ts';
import { isCalm } from './calm.ts';
import { Bite, chalk, cheer, fact, house, LEAVING, nameKey, note, residents } from './roster.ts';

/** Is this true right now? Yesterday's evening and night still count today. */
function applies(s: GameState, p: Person, topic: Topic): boolean {
  const day = s.day - 1;
  /** Last value of something that is noted as day * 10 + value, or -1 when it is older than last night. */
  const last = (what: 'ate' | 'drank' | 'slept'): number => {
    const v = fact(s, p, what);
    return v >= day * 10 && v > 0 ? v % 10 : -1;
  };
  const here = fact(s, p, 'home');
  switch (topic) {
    case 'wounded':
      return s.player.bleed > 0 || s.player.hp < 35;
    case 'hurt':
      return p.hurt;
    case 'last':
      return isFinal(s);
    case 'red':
      return isRed(s.day);
    case 'died':
      return house(s, 'died') > 0 && house(s, 'died') >= day;
    case 'hungry':
      return last('ate') === 0;
    case 'thirsty':
      return last('drank') === 0;
    case 'quarrel':
      return fact(s, p, 'row') === s.day;
    case 'low':
      return p.morale < MORALE.leaveBelow + 10;
    case 'firstNight':
      return s.day === 2 && here === 1;
    case 'survived':
      return s.day > 1 && isRed(day) && here < s.day;
    case 'lit':
      return house(s, 'litDay') === s.day;
    case 'dark':
      return house(s, 'light') === day * 10 + 2;
    case 'back':
      return fact(s, p, 'back') === s.day;
    case 'new':
      return house(s, 'news') === s.day && here < s.day;
    case 'noBed':
      return last('slept') === 0;
    case 'night':
      return isNight(s);
    case 'fog':
      return fogAmount(s) > 0.5;
    case 'snow':
      return isSnowing(s);
    case 'rain':
      return isWetOut(s) && !isSnowing(s);
    case 'full':
      return residents(s).length >= PEOPLE.max;
    case 'warm':
      return last('ate') === 2;
    default:
      return p.morale >= 80;
  }
}

/** How often the house has heard about this today. Nobody repeats what somebody else has said already. */
function heard(s: GameState, k: Topic): number {
  const v = house(s, `air.${k}`);
  return Math.floor(v / 10) === s.day ? v % 10 : 0;
}

/** What is on somebody's mind and has not been said today, the most pressing first. */
export function onMind(s: GameState, p: Person): Topic[] {
  return (Object.keys(TOPICS) as Topic[]).filter(k => heard(s, k) < TOPICS[k] && applies(s, p, k));
}

/** Says a line out loud. */
export function speak(sim: Sim, p: Person, line: string): void {
  sim.bus.emit(Ev.Talk, p.x, p.y, p.id);
  say(sim, 'people.says', { name: nameKey(p), line: '@' + line });
}

/** The next line about something that is on everybody's mind. */
function topicLine(s: GameState, k: Topic): string {
  const n = heard(s, k);
  chalk(s, `air.${k}`, s.day * 10 + n + 1);
  return `people.say.${k}.${(n + s.day) % TOPICS[k]}`;
}

/** The trade's own lines take turns, starting at another one for everybody. */
function tradeLine(s: GameState, p: Person): string {
  const n = fact(s, p, 'line');
  note(s, p, 'line', n + 1);
  return `people.line.${p.role}.${(n + p.who) % LINES.role}`;
}

/** How often somebody has talked today, this time included. */
function count(s: GameState, p: Person): number {
  const v = fact(s, p, 'talks');
  const n = Math.floor(v / 100) === s.day ? v % 100 : 0;
  note(s, p, 'talks', s.day * 100 + Math.min(99, n + 1));
  return n + 1;
}

/** News of the day and thoughts about the trade take turns, as long as there is news. */
function nextLine(s: GameState, p: Person, n: number): string {
  const news = n % 2 === 1 ? onMind(s, p) : [];
  return news.length > 0 ? topicLine(s, news[0]) : tradeLine(s, p);
}

/** A bite that is being hidden: at first an excuse, the next time the truth. */
function hide(sim: Sim, p: Person): void {
  const { s } = sim;
  if (fact(s, p, 'sign') === 0) {
    note(s, p, 'sign', 1);
    speak(sim, p, `people.sign.${p.who % LINES.sign}`);
    return;
  }
  p.bite = Bite.Known;
  askAboutBite(sim, p, true);
}

/** The player speaks to somebody. */
export function talkTo(sim: Sim, p: Person): void {
  const { s } = sim;
  if (p.state === 'waiting') {
    askToCome(sim, p);
    if (s.dialog) sim.bus.emit(Ev.Talk, p.x, p.y, p.id);
    return;
  }
  if (p.state !== 'base' && p.state !== 'follow') return;
  const n = count(s, p);
  if (n === 1) cheer(s, p, HEART.word);
  if (p.bite === Bite.Hidden) hide(sim, p);
  else if (p.bite === Bite.Known) askAboutBite(sim, p);
  else if (p.bite === Bite.Shut) speak(sim, p, 'people.say.hurt.0');
  else if (p.state === 'base') speak(sim, p, nextLine(s, p, n));
  else speak(sim, p, p.hurt ? 'people.limp.0' : `people.walk.${(n + p.who) % LINES.walk}`);
}

/** Can the player talk to this person at all? */
export const isTalkative = (p: Person): boolean =>
  p.state === 'waiting' || p.state === 'follow' || (p.state === 'base' && p.region !== LEAVING);

/** Now and then somebody at home says what everybody is thinking, without being asked. */
export function remark(sim: Sim): void {
  const { s, world } = sim;
  const { player } = s;
  const part = partOf(s.t);
  const said = house(s, 'said');
  const n = Math.floor(said / 10) === s.day ? said % 10 : 0;
  // One remark in the morning, one in the evening.
  if (n >= HEART.remarks || (n > 0 && part < Part.Dusk) || part === Part.Night || !isCalm(sim)) return;
  const p = s.people.find(
    q =>
      q.state === 'base' &&
      q.region !== LEAVING &&
      q.bite !== Bite.Shut &&
      Math.floor(fact(s, q, 'talks') / 100) !== s.day &&
      (q.x - player.x) ** 2 + (q.y - player.y) ** 2 < PACE.chat ** 2 &&
      sees(world, player.x, player.y, q.x, q.y),
  );
  if (!p) return;
  const [topic] = onMind(s, p);
  if (!topic) return;
  chalk(s, 'said', s.day * 10 + n + 1);
  count(s, p);
  speak(sim, p, topicLine(s, topic));
}
