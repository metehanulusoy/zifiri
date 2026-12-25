import { hash2f } from '../../core/rng.ts';
import { SAFE } from '../../data/happenings.ts';
import { SEARCH } from '../../data/loot.ts';
import { makeStack } from '../bag.ts';
import { Ev } from '../bus.ts';
import { withinReach } from '../interact.ts';
import { From, makeNoise } from '../noise.ts';
import { say } from '../say.ts';
import type { Deed, Sim } from '../sim.ts';
import type { GameState, Slots } from '../state.ts';
import type { Kind } from './kinds.ts';
import { Stage } from './plan.ts';
import { spotsOf, touchPoint } from './place.ts';

/** One digit of the number, 1 to 9: a wheel that nobody has turned is never right by accident. */
export const digitOf = (s: GameState, k: number): number => 1 + Math.floor(hash2f(k, 977, s.seed) * 9);

/** The digit written on a note, or -1 when it is one of the others. */
export function digitOn(s: GameState, note: number): number {
  const k = (SAFE.notes as readonly number[]).indexOf(note);
  return k < 0 ? -1 : digitOf(s, k);
}

/** What the player has read so far; -1 for the digits he does not know. */
export const knownDigits = (s: GameState): number[] =>
  SAFE.notes.map((n, k) => (s.story.notes.includes(n) ? digitOf(s, k) : -1));

export function safeCode(s: GameState): number {
  let code = 0;
  for (let k = 0; k < SAFE.digits; k++) code = code * 10 + digitOf(s, k);
  return code;
}

/** The news of the safe. The safe itself stands there from the first day on. */
export const safe: Kind = {
  place(sim, e) {
    const at = spotsOf(sim.world, 'safe')[0];
    if (!at || sim.s.story.flags.safe) return false;
    e.x = at.x;
    e.y = at.y;
    return true;
  },
  warn(sim) {
    if (sim.s.story.flags.safe) return false;
    say(sim, 'event.safe.warn');
    // The notebook keeps it from now on.
    sim.s.story.flags.safeNews = 1;
    return true;
  },
  begin(_sim, e) {
    e.state = Stage.Over;
  },
};

export const safeDeed: Deed = {
  kind: 'safe',
  find(sim, x, y) {
    const { s, world } = sim;
    const at = spotsOf(world, 'safe')[0];
    if (!at || s.story.flags.safe || Math.abs(at.x - x) > 64 || Math.abs(at.y - y) > 64) return null;
    const q = world.props[at.n] ? touchPoint(world, at.n, x, y) : at;
    if (!withinReach(sim, q.x, q.y, SEARCH.reach + 11)) return null;
    return { kind: 'safe', id: 0, x: q.x, y: q.y, label: 'event.do.safe', arg: '', hold: SAFE.hold, rank: 2 };
  },
  done(sim) {
    const { s } = sim;
    if (s.dialog || s.story.flags.safe) return;
    const [d0, d1, d2] = knownDigits(s);
    s.dialog = { kind: 'safe', id: 0, options: 2, data: { d0, d1, d2 } };
  },
};

/** Rows of an opened cupboard, as many as any other has. */
const ROWS = 8;

/** The answer is the number on the wheels; anything below zero means leaving it alone. */
export function answerSafe(sim: Sim, choice: number): void {
  const { s, world } = sim;
  s.dialog = null;
  if (choice < 0) return;
  const at = spotsOf(world, 'safe')[0];
  const { x, y } = at ?? s.player;
  if (choice !== safeCode(s)) {
    say(sim, 'event.safe.no');
    makeNoise(sim, x, y, SAFE.noise, From.Work);
    return;
  }
  s.story.flags.safe = 1;
  const items: Slots = SAFE.goods.map(([id, n]) => makeStack(id, n));
  while (items.length < ROWS) items.push(null);
  say(sim, 'event.safe.yes');
  sim.bus.emit(Ev.SearchDone, x, y, SAFE.goods.length);
  if (!at || !world.props[at.n]) return;
  s.boxes.set(at.n, { items, day: s.day });
  s.player.box = { kind: 'prop', id: at.n };
}
