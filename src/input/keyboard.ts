import type { Env } from './env.ts';
import { learnKey } from './labels.ts';
import { ALTGR_MS } from './tuning.ts';

/** Who hears what the keyboard, the mouse and the pad have to say. */
export interface Listener {
  /** False while a menu is open. */
  readonly playing: boolean;
  isBound(code: string): boolean;
  isHeld(code: string): boolean;
  press(code: string): void;
  release(code: string): void;
  /** The key was already down before the game had the keyboard; feet move on, blows need a new press. */
  resume(code: string): void;
  /** A key while a menu is open that nobody has used. */
  menuKey(code: string): void;
  /** Hands off everything. */
  letGo(): void;
}

/** Without a modifier these scroll the page, move the focus or open the search of the browser. */
const PAGE_KEYS: ReadonlySet<string> = new Set([
  'Tab',
  'Space',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'PageUp',
  'PageDown',
  'Home',
  'End',
  'Backspace',
]);
const SHIFTS = ['ShiftLeft', 'ShiftRight'] as const;

const isMeta = (code: string): boolean => /^(Meta|OS)/.test(code);
const isControl = (code: string): boolean => code.startsWith('Control');
const isAlt = (code: string): boolean => code.startsWith('Alt');

/** Is somebody writing? Names and seeds are typed on the same page. */
function isField(target: EventTarget | null): boolean {
  const e = target as { tagName?: string; type?: string; isContentEditable?: boolean } | null;
  if (!e?.tagName) return false;
  if (e.tagName === 'INPUT') return !/^(range|checkbox|radio|button)$/.test(e.type ?? '');
  return e.tagName === 'TEXTAREA' || e.tagName === 'SELECT' || e.isContentEditable === true;
}

const altGr = (e: KeyboardEvent): boolean => e.key === 'AltGraph' || e.getModifierState?.('AltGraph') === true;

/** Keys by their place, never by their letter. */
export class Keyboard {
  private readonly env: Env;
  private readonly to: Listener;
  /** Keys that are really down, also while a menu has the keyboard. */
  private readonly physical = new Set<string>();
  /** When a left Control went down that may turn out to be half of an AltGr, -1 for none. */
  private control = -1;

  constructor(env: Env, to: Listener) {
    this.env = env;
    this.to = to;
    env.window.addEventListener('keydown', this.down as EventListener);
    env.window.addEventListener('keyup', this.up as EventListener, true);
  }

  dispose(): void {
    this.env.window.removeEventListener('keydown', this.down as EventListener);
    this.env.window.removeEventListener('keyup', this.up as EventListener, true);
  }

  /** The page has lost the keyboard, so nobody will tell when a key comes up. */
  forget(): void {
    this.physical.clear();
    this.control = -1;
  }

  /** A menu has closed: whoever still holds a key to walk goes on walking. */
  takeUp(): void {
    for (const code of this.physical) this.to.resume(code);
  }

  /** A held back Control is a Control after all when nothing has followed it. */
  tick(now: number): void {
    if (this.control >= 0 && now - this.control >= ALTGR_MS) this.commit();
  }

  private commit(): void {
    this.control = -1;
    this.to.press('ControlLeft');
  }

  /** Browsers lose the end of a Shift when both are pressed; every later event knows better. */
  shiftIs(on: boolean): void {
    if (on) return;
    for (const code of SHIFTS) {
      if (!this.physical.delete(code)) continue;
      this.to.release(code);
    }
  }

  private readonly down = (e: KeyboardEvent): void => {
    const { code } = e;
    if (!code || code === 'Unidentified') return;
    // While Command is down macOS keeps the end of every other key to itself.
    if (isMeta(code) || e.metaKey) {
      this.forget();
      this.to.letGo();
      return;
    }
    if (!code.startsWith('Shift')) this.shiftIs(e.shiftKey);
    const graph = altGr(e);
    if (graph) this.control = -1;
    else if (this.control >= 0 && code !== 'ControlLeft') this.commit();
    if (!e.shiftKey && !e.ctrlKey && !e.altKey && !graph && !e.repeat) learnKey(code, e.key);
    this.physical.add(code);
    // A menu has already used it, and may have closed because of it.
    if (e.defaultPrevented || isField(e.target)) return;
    const { to } = this;
    if (graph && !(code === 'AltRight' ? to.isBound(code) : to.isHeld('AltRight'))) return;
    const chord =
      (e.ctrlKey && !isControl(code) && !to.isHeld('ControlLeft') && !to.isHeld('ControlRight')) ||
      (e.altKey && !isAlt(code) && !to.isHeld('AltLeft') && !to.isHeld('AltRight'));
    if (chord) return;
    if (!to.playing) {
      if (!e.repeat) to.menuKey(code);
      return;
    }
    const mine = to.isBound(code);
    if (mine || PAGE_KEYS.has(code) || e.key === '/' || e.key === "'") e.preventDefault();
    if (!mine) return;
    if (e.repeat) to.resume(code);
    else if (code === 'ControlLeft') this.control = this.env.now();
    else to.press(code);
  };

  private readonly up = (e: KeyboardEvent): void => {
    const { code } = e;
    if (isMeta(code)) {
      this.forget();
      this.to.letGo();
      return;
    }
    if (code === 'ControlLeft' && this.control >= 0) this.commit();
    this.physical.delete(code);
    // A button of a menu that has gone would still be pressed by the end of a Space.
    if (this.to.playing && this.to.isBound(code)) e.preventDefault();
    this.to.release(code);
  };
}
