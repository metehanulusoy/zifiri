import type { ScreenId } from '../ui/types.ts';

/** From these pages the back button leaves the site. */
const DOORS: ReadonlySet<ScreenId> = new Set<ScreenId>(['menu', 'pause']);
/** These wait for an answer. */
const QUESTIONS: ReadonlySet<ScreenId> = new Set<ScreenId>(['skills', 'dialog', 'death']);
/** Milliseconds for a way back that the game itself has asked for. */
const PATIENCE = 3000;
/** Laid in advance: room for one more page, so that opening the bag in a fight does not touch the history. */
const AHEAD = 2;

/** The part of the interface that the button works on. */
export interface Pages {
  /** The open pages, the one on top last. */
  readonly pages: readonly ScreenId[];
  onAction(action: 'pause'): void;
  open(id: ScreenId): void;
  toMenu(): void;
}

/**
 * How often the button may have something to do before it leaves. A page counts twice, because some have a step
 * inside them, like the bag with a thing picked out. `game` is what can be stopped without any page: 0 in the menu,
 * 1 in a running game, 2 with a structure in the hand.
 */
export function stepsBack(pages: readonly ScreenId[], game: number): number {
  const door = pages.findLastIndex(p => DOORS.has(p));
  return door < 0 ? 2 * pages.length + game : 2 * (pages.length - 1 - door);
}

/**
 * What one press does: the same as Escape, and more where Escape does nothing. A question that waits for an answer
 * gets the pause laid over it. From the last page of a game that is over there is only the main menu to go to.
 */
export function goBack(ui: Pages, over: boolean): void {
  const { pages } = ui;
  const top = pages.at(-1);
  if (top && DOORS.has(top)) return;
  ui.onAction('pause');
  if (!top || ui.pages.join() !== pages.join()) return;
  if (over) ui.toMenu();
  else if (QUESTIONS.has(top)) ui.open('pause');
}

const laid = (): number => (history.state as { zifiri?: number } | null)?.zifiri ?? 0;

/**
 * The back button of a phone leaves the page and the game with it, unless there are steps of history to take away
 * first. They are laid while the player opens something. After the button was pressed it is too late: browsers pass
 * over every step of a page that lays new ones without a touch or a key, so that nobody is held against his will.
 */
export class BackButton {
  private steps = laid();
  private asked = -Infinity;
  private late = false;

  constructor(press: () => void) {
    addEventListener('popstate', () => {
      const before = this.steps;
      this.steps = laid();
      const own = this.isWaiting();
      this.asked = -Infinity;
      if (own || this.steps >= before) return;
      this.late = true;
      press();
    });
    for (const name of ['pointerup', 'keydown']) addEventListener(name, () => (this.late = false), true);
  }

  /** Call once per frame. Steps that are left over do no harm, only where the button should leave they have to go. */
  hold(steps: number): void {
    if (this.isWaiting()) return;
    if (steps === 0 && this.steps > 0) {
      this.asked = performance.now();
      history.go(-this.steps);
    }
    if (this.late || this.steps >= steps) return;
    try {
      while (this.steps < steps + AHEAD) {
        history.pushState({ zifiri: this.steps + 1 }, '');
        this.steps++;
      }
    } catch {
      // Safari allows a hundred within half a minute. The next touch or key tries again.
      this.late = true;
    }
  }

  private isWaiting(): boolean {
    return performance.now() - this.asked < PATIENCE;
  }
}
