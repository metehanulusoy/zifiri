/**
 * Clicks for the menus without a line of code in them: this listens at the root of the interface and tells
 * from what happens there what should be heard. One action makes one sound, however much it sets in motion.
 */
import type { SoundId } from './bank.ts';

export const UI = {
  move: 'uiMove',
  ok: 'uiOk',
  back: 'uiBack',
  page: 'uiPage',
  error: 'uiError',
  open: 'uiOpen',
  close: 'uiClose',
} as const satisfies Record<string, SoundId>;
export type UiSound = keyof typeof UI;

/** What says most about an action: the key that opens a screen moves the focus as well. */
const WEIGHT: Record<UiSound, number> = { move: 1, ok: 2, back: 3, error: 4, close: 5, open: 6, page: 7 };
/** These come by themselves and have music of their own. */
const SOLEMN: ReadonlySet<string> = new Set(['death', 'result']);
/** Buttons that lead out instead of on. */
const OUT: ReadonlySet<string> = new Set(['close', 'leave']);
const PRESSED = 'button, a[href], input[type="checkbox"]';
/** A held key or a slider under the finger ticks, it does not rattle. */
const TICK_MS = 70;
/** A click moves the focus too. For so long after one the focus is not worth a sound. */
const HAND_MS = 700;

export const telling = (a: UiSound | null, b: UiSound): UiSound => (a && WEIGHT[a] >= WEIGHT[b] ? a : b);

/** What it sounds like when these screens have come and those are gone. One that is both was only drawn again. */
export function turned(came: readonly string[], went: readonly string[]): UiSound | null {
  const opened = came.filter(id => !went.includes(id));
  const closed = went.some(id => !came.includes(id));
  if (opened.some(id => SOLEMN.has(id))) return null;
  if (opened.length > 0) return closed ? 'page' : 'open';
  return closed ? 'close' : null;
}

const screensIn = (nodes: NodeList): string[] =>
  [...nodes].flatMap(n => (n instanceof HTMLElement && n.dataset.screen ? [n.dataset.screen] : []));

/** Listens to everything in `root` until the function it returns is called. */
export function hearMenus(root: HTMLElement, play: (name: UiSound) => void): () => void {
  const off = new AbortController();
  const o = { signal: off.signal, capture: true, passive: true };
  let next: UiSound | null = null;
  let ticked = 0;
  let pointed = -HAND_MS;
  let page: Element | null = null;
  let key: string | undefined;

  const note = (name: UiSound): void => {
    if (next === null)
      setTimeout(() => {
        if (next && !off.signal.aborted) play(next);
        next = null;
      });
    next = telling(next, name);
  };
  const tick = (): void => {
    const now = performance.now();
    if (now - ticked < TICK_MS) return;
    ticked = now;
    note('move');
  };
  const within = (e: Event, what: string): HTMLElement | null =>
    e.target instanceof Element ? e.target.closest<HTMLElement>(what) : null;

  root.addEventListener(
    'pointerdown',
    e => {
      pointed = performance.now();
      if (within(e, 'button')?.matches(':disabled')) note('error');
    },
    o,
  );
  root.addEventListener(
    'click',
    e => {
      const b = within(e, PRESSED);
      if (b) note(b.getAttribute('role') === 'tab' ? 'page' : OUT.has(b.dataset.key ?? '') ? 'back' : 'ok');
    },
    o,
  );
  root.addEventListener(
    'focusin',
    e => {
      const on = within(e, '[data-screen]');
      const name = e.target instanceof HTMLElement ? e.target.dataset.key : undefined;
      const again = on !== page || (name !== undefined && name === key);
      page = on;
      key = name;
      if (on && !again && performance.now() - pointed > HAND_MS) tick();
    },
    o,
  );
  root.addEventListener('input', e => within(e, 'input[type="range"]') && tick(), o);

  const watch = new MutationObserver(list => {
    const name = turned(
      list.flatMap(m => screensIn(m.addedNodes)),
      list.flatMap(m => screensIn(m.removedNodes)),
    );
    if (name) note(name);
  });
  watch.observe(root.querySelector('.stage') ?? root, { childList: true });
  off.signal.addEventListener('abort', () => watch.disconnect());
  return () => off.abort();
}
