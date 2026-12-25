import { HAPPENING } from '../../data/happenings.ts';
import { HELPERS } from '../../data/quests.ts';
import { DAY } from '../../data/game.ts';
import { WHO } from '../../data/who.ts';
import { Ev } from '../bus.ts';
import { household } from '../economy/places.ts';
import { say } from '../say.ts';
import type { Sim } from '../sim.ts';
import type { GameState, Person } from '../state.ts';

/** The place in this list is the number in Ev.Ending. */
export const ENDING_IDS = ['evacuation', 'cure', 'stay', 'lonely'] as const;
export type EndingId = (typeof ENDING_IDS)[number];

const lives = (p: Person): boolean => p.state === 'base' || p.state === 'away';

/** Still somewhere in the town, or on the way home with the player. */
export const isOutThere = (p: Person): boolean =>
  p.state === 'waiting' || p.state === 'follow' || p.state === 'carried';

/** Does the only one who can call the coast live in the base? */
export const hasOperator = (s: GameState): boolean => s.people.some(p => p.role === 'radio' && lives(p));

/** Is there anybody left who could? */
export const canCall = (s: GameState): boolean =>
  s.people.some(p => p.role === 'radio' && (lives(p) || isOutThere(p)));

/** Everybody who lives in the base or could still be brought there. */
const alive = (s: GameState): number => s.people.filter(p => lives(p) || isOutThere(p)).length;

/** The last day of the story on which somebody new may come along the road. */
const LAST_GUEST = Math.max(HAPPENING.stranger.days[1], HAPPENING.call.days[1]);

/** Can the house still become full enough to throw the switch of the town? */
export const canStay = (s: GameState): boolean =>
  s.mode === 'endless' || alive(s) >= HELPERS.people || s.day <= LAST_GUEST;

export interface ClosedWay {
  id: EndingId;
  /** Text key of the reason. */
  why: string;
}

/**
 * Endings that have moved out of reach, or nearly so. The cure is never among them: a lost sample stands in its place
 * again the next morning.
 */
export function closedWays(s: GameState): ClosedWay[] {
  const out: ClosedWay[] = [];
  if (s.mode === 'endless') return out;
  if (!canCall(s)) out.push({ id: 'evacuation', why: 'ending.evacuation.gone' });
  if (alive(s) < HELPERS.people) out.push({ id: 'stay', why: canStay(s) ? 'ending.stay.few' : 'ending.stay.gone' });
  return out;
}

/** Somebody died or left: a way out that closes with him is told at once, not on the tenth morning. */
export function tellLoss(sim: Sim, person: number): void {
  const { s } = sim;
  if (s.mode === 'endless') return;
  if (s.people.some(p => p.id === person && p.role === 'radio')) say(sim, 'ending.evacuation.gone');
  if (alive(s) === HELPERS.people - 1) say(sim, canStay(s) ? 'ending.stay.few' : 'ending.stay.gone');
}

/** Ways out that are open right now. Somebody who has none of them still has the road. */
export function possibleEndings(s: GameState): EndingId[] {
  const out: EndingId[] = [];
  if (s.story.flags.tower && hasOperator(s)) out.push('evacuation');
  if (s.story.flags.antidote) out.push('cure');
  if (s.base.level >= HELPERS.base && household(s) >= HELPERS.people) out.push('stay');
  return out.length > 0 ? out : ['lonely'];
}

/** One line of the epilogue, ready for t(). */
export interface EpilogueLine {
  key: string;
  args: Record<string, string>;
  /** Index into WHO for the portrait, -1 for the dog. */
  who: number;
  dead: boolean;
}

/** Text key of a name as a value; names never carry an ending of their own in the texts. */
export const nameOf = (p: Person): string => `@who.${p.who}.name`;

/** What became of everybody who ever lived in the base, the dead last, and then the dog. */
export function epilogue(s: GameState): EpilogueLine[] {
  const id = s.ending || possibleEndings(s)[0];
  const out: EpilogueLine[] = [];
  for (const p of s.people)
    if (lives(p)) out.push({ key: `ending.${id}.${p.role}`, args: { name: nameOf(p) }, who: p.who, dead: false });
  for (const w of s.base.wall)
    if (WHO[w.who])
      out.push({ key: `ending.${id}.dead`, args: { name: `@who.${w.who}.name` }, who: w.who, dead: true });
  if (s.story.flags.dog) out.push({ key: `ending.${id}.dog`, args: {}, who: -1, dead: false });
  return out;
}

export function finish(sim: Sim, id: EndingId): void {
  const { s } = sim;
  if (s.over !== '') return;
  s.dialog = null;
  s.ending = id;
  s.over = 'won';
  sim.bus.emit(Ev.Ending, s.player.x, s.player.y, ENDING_IDS.indexOf(id));
}

/** The tenth dawn: with one way out it is taken, with several the player decides. */
export function lastDawn(sim: Sim, night: number): void {
  const { s } = sim;
  if (night !== DAY.storyDays || s.mode === 'endless' || s.player.mode === 'dead') return;
  const list = possibleEndings(s);
  if (list.length === 1) {
    finish(sim, list[0]);
    return;
  }
  const data: Record<string, string> = {};
  list.forEach((id, i) => (data['o' + i] = id));
  s.dialog = { kind: 'ending', id: 0, options: list.length, data };
}

/** Every town but that of the day, which ends on the same morning for everybody. */
export const canGoOn = (s: GameState): boolean => s.over === 'won' && s.mode !== 'daily';

/** Turns a story that has been told into an endless game, on the morning on which it ended. */
export function goOn(s: GameState): void {
  if (!canGoOn(s)) return;
  s.mode = 'endless';
  s.over = '';
}

export function chooseEnding(sim: Sim, choice: number): void {
  const id = sim.s.dialog?.data['o' + choice];
  const known = ENDING_IDS.find(k => k === id);
  if (known) finish(sim, known);
}
