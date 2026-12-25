import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BackButton, goBack, stepsBack, type Pages } from '../../src/app/back.ts';
import { createState } from '../../src/sim/create.ts';
import { Calls } from '../../src/ui/auto.ts';
import type { ScreenId } from '../../src/ui/types.ts';

const MUST: readonly ScreenId[] = ['skills', 'dialog', 'death', 'result'];

/** The browser around the page: its steps of history, and whoever listens to the back button. */
class Browser {
  left = false;
  private readonly hear = new Map<string, () => void>();
  private entries: unknown[] = [null];
  private at = 0;

  constructor() {
    vi.stubGlobal('addEventListener', (name: string, f: () => void) => this.hear.set(name, f));
    vi.stubGlobal('history', this);
  }

  get state(): unknown {
    return this.entries[this.at];
  }

  pushState(state: unknown): void {
    this.entries = [...this.entries.slice(0, this.at + 1), state];
    this.at++;
  }

  go(by: number): void {
    setTimeout(() => {
      if (this.at + by < 0) this.left = true;
      else {
        this.at += by;
        this.hear.get('popstate')!();
      }
    });
  }

  touch(): void {
    this.hear.get('pointerup')!();
  }
}

/** The stack of pages as the interface keeps it. */
class Stack implements Pages {
  pages: ScreenId[] = [];
  game = 0;
  /** A step inside the page on top, like a thing picked out in the bag. */
  inside = false;
  private readonly browser = new Browser();
  private readonly button = new BackButton(() => goBack(this, this.over));
  over = false;

  onAction(): void {
    const top = this.pages.at(-1);
    if (this.inside) this.inside = false;
    else if (!top && this.game === 2) this.game = 1;
    else if (!top && this.game > 0) this.open('pause');
    else if (top && top !== 'menu' && !MUST.includes(top)) this.pages = this.pages.slice(0, -1);
  }
  open(id: ScreenId): void {
    this.pages = [...this.pages, id];
  }
  toMenu(): void {
    this.pages = ['menu'];
    this.game = 0;
  }

  /** Some frames, with time for the browser in between. */
  async wait(): Promise<void> {
    for (let k = 0; k < 4; k++) {
      this.button.hold(stepsBack(this.pages, this.game));
      await vi.advanceTimersByTimeAsync(20);
    }
  }
  async does(work: () => void): Promise<void> {
    this.browser.touch();
    work();
    await this.wait();
  }
  /** Presses the back button and tells where that leads. */
  async back(): Promise<string> {
    this.browser.go(-1);
    await this.wait();
    return this.browser.left ? 'left' : (this.pages.at(-1) ?? 'game');
  }
}

let ui: Stack;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'performance'] });
  ui = new Stack();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const playing = (): Promise<void> => ui.does(() => Object.assign(ui, { game: 1, pages: [] }));

describe('the back button', () => {
  it('stops the running game first and leaves from the pause', async () => {
    await playing();
    expect(await ui.back()).toBe('pause');
    await ui.does(() => (ui.pages = []));
    expect(await ui.back()).toBe('pause');
    expect(await ui.back()).toBe('left');
  });

  it('closes one page after the other', async () => {
    await playing();
    const push = vi.spyOn(Browser.prototype, 'pushState');
    await ui.does(() => ui.open('notebook'));
    expect(push, 'the first one finds its steps laid').not.toHaveBeenCalled();
    await ui.does(() => ui.open('map'));
    expect(await ui.back()).toBe('notebook');
    expect(await ui.back()).toBe('game');
    expect(await ui.back()).toBe('pause');
    expect(await ui.back()).toBe('left');
  });

  it('comes from the settings back to the pause, however that was opened', async () => {
    await playing();
    expect(await ui.back()).toBe('pause');
    await ui.does(() => ui.open('settings'));
    expect(await ui.back()).toBe('pause');
    await ui.does(() => (ui.pages = []));
    await ui.does(() => ui.open('pause'));
    await ui.does(() => ui.open('settings'));
    expect(await ui.back()).toBe('pause');
    expect(await ui.back()).toBe('left');
  });

  it('leaves from a pause that was opened by its button', async () => {
    await playing();
    await ui.does(() => ui.open('pause'));
    expect(await ui.back()).toBe('left');
  });

  it('goes back inside a page before it closes it, and puts away what is in the hand', async () => {
    await playing();
    await ui.does(() => ui.open('bag'));
    await ui.does(() => (ui.inside = true));
    expect(await ui.back()).toBe('bag');
    expect(await ui.back()).toBe('game');
    await ui.does(() => (ui.game = 2));
    expect(await ui.back()).toBe('game');
    expect(ui.game).toBe(1);
    expect(await ui.back()).toBe('pause');
  });

  it('lays the pause over a question, and ends a game that is over in the main menu', async () => {
    await playing();
    for (const id of ['skills', 'dialog', 'death'] as const) {
      await ui.does(() => (ui.pages = [id]));
      expect(await ui.back()).toBe('pause');
      expect(ui.pages).toEqual([id, 'pause']);
    }
    await ui.does(() => (ui.pages = ['death', 'result']));
    ui.over = true;
    expect(await ui.back()).toBe('menu');
    expect(await ui.back()).toBe('left');
  });

  it('keeps the pause over a death, unless the game is over', () => {
    const s = createState({ seed: 1, mode: 'story', difficulty: 'normal' });
    const calls = new Calls();
    s.dialog = { kind: 'death', id: 1, options: 1, data: {} };
    expect(calls.next(s, null)?.screen).toBe('death');
    expect(calls.next(s, 'pause')).toBeNull();
    s.over = 'dead';
    expect(calls.next(s, 'pause')?.screen).toBe('death');
  });

  it('keep a new skill waiting while the hands hold a plan or are at work', () => {
    const s = createState({ seed: 1, mode: 'story', difficulty: 'normal' });
    const { player: p } = s;
    const calls = new Calls();
    Object.assign(p, { picks: 1, offer: ['steady', 'strong', 'calm'] });
    expect(calls.next(s, null, true)).toBeNull();
    p.action = { kind: 'structure', id: 1, t: 0, total: 2, slot: -1 };
    expect(calls.next(s, null)).toBeNull();
    p.action = null;
    expect(calls.next(s, null)?.screen).toBe('skills');
    // Once it lies open nothing takes it away again.
    expect(calls.next(s, 'skills', true)).toBeNull();
  });

  it('closes the pages of the main menu', async () => {
    await ui.does(() => ui.open('menu'));
    await ui.does(() => ui.open('slots'));
    await ui.does(() => ui.open('newgame'));
    expect(await ui.back()).toBe('slots');
    expect(await ui.back()).toBe('menu');
    expect(await ui.back()).toBe('left');
  });

  it('lays nothing after it was pressed until somebody touches the page again', async () => {
    await playing();
    await ui.does(() => ui.open('bag'));
    const push = vi.spyOn(Browser.prototype, 'pushState');
    ui.inside = true;
    expect(await ui.back()).toBe('bag');
    expect(push).not.toHaveBeenCalled();
    await ui.does(() => undefined);
    expect(push).toHaveBeenCalled();
  });
});
