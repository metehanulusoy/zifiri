import { isHunted } from '../sim/near.ts';
import type { GameState } from '../sim/state.ts';
import { TILE } from '../world/grid.ts';
import type { ScreenId } from './types.ts';

/** Something the game itself wants on the screen, and a mark to tell one occasion from the next. */
export interface Call {
  screen: ScreenId;
  mark: string;
}

/**
 * Which screen the state of the game asks for right now. The end comes first, then a conversation,
 * then a skill to choose, then whatever chest is open.
 */
export function wanted(s: GameState): Call | null {
  const { player: p } = s;
  if (s.over === 'won') return { screen: 'result', mark: 'won' };
  if (s.over === 'dead') return { screen: 'death', mark: 'over' };
  // Two seconds pass between the last blow and the page; the game asks for it by itself.
  if (s.dialog) {
    const d = s.dialog;
    const screen = d.kind === 'radio' || d.kind === 'death' ? d.kind : 'dialog';
    return { screen, mark: `${d.kind} ${d.id} ${JSON.stringify(d.data)}` };
  }
  if (p.mode === 'dead') return null;
  if (p.offer.length > 0) return { screen: 'skills', mark: `${p.picks} ${p.offer.join()}` };
  if (p.box) return { screen: p.box.kind === 'trade' ? 'trade' : 'bag', mark: `${p.box.kind} ${p.box.id}` };
  return null;
}

/**
 * Decides when to open and when to leave alone. An answer needs a tick or two to reach the game, so an
 * occasion that was answered stays closed until the game has moved on.
 */
export class Calls {
  private open = '';
  private answered = '';

  /** The screen to open now, or null. `current` is the screen on top, `placing` a plan in the hand. */
  next(s: GameState, current: ScreenId | null, placing = false): Call | null {
    const call = wanted(s);
    const mark = call ? `${call.screen} ${call.mark}` : '';
    if (mark !== this.answered) this.answered = '';
    if (!call) {
      this.open = '';
      return null;
    }
    if (mark === this.open && current === call.screen) return null;
    if (mark === this.answered) return null;
    // A menu the player opened on purpose may finish first, except when the story ends.
    if (s.over === '' && (current === 'pause' || current === 'settings')) return null;
    // Between two waves one builds: a skill can wait until the hands are empty.
    if (call.screen === 'skills' && mark !== this.open && (placing || s.player.action)) return null;
    this.open = mark;
    return call;
  }

  /** The person has decided; do not ask again for the same thing. With `screen`, only if that is what was asked. */
  done(s: GameState, screen?: ScreenId): void {
    const call = wanted(s);
    if (screen && call?.screen !== screen) return;
    this.answered = call ? `${call.screen} ${call.mark}` : '';
    this.open = '';
  }

  reset(): void {
    this.open = '';
    this.answered = '';
  }
}

/** Paper that hides the whole picture, although the town goes on behind it. */
const PAPER: ReadonlySet<ScreenId> = new Set(['map', 'notebook']);
const COMING = 6 * TILE;

/** Whoever reads does not see who comes for him. The first one to come near closes the paper. */
export class Alarm {
  private page: ScreenId | null = null;
  /** Whoever opens it with one of them beside him has seen that one. */
  private known = false;

  rings(s: GameState, page: ScreenId | null): boolean {
    const near = page !== null && PAPER.has(page) && isHunted(s, COMING);
    if (page !== this.page || !near) this.known = near;
    this.page = page;
    if (!near || this.known) return false;
    this.page = null;
    return true;
  }
}
