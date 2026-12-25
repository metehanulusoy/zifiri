import { vi } from 'vitest';
import type { App, Input as Hands, SaveInfo, SaveStore } from '../../src/app/contracts.ts';
import { defaultSettings, type Settings } from '../../src/app/settings.ts';
import type { PadLike } from '../../src/input/env.ts';
import type { Command } from '../../src/sim/input.ts';
import type { Sim } from '../../src/sim/sim.ts';
import { Interface } from '../../src/ui/interface.ts';

/**
 * As much of a web page as the interface touches, so that whole screens can be opened and pressed in a test without
 * a browser. There is no layout: whatever is on the page lies in a row of its own below the one before it.
 */

type Props = Record<string, unknown>;
type Listener = (e: Event) => void;

const ROW = 50;

class Style {
  [name: string]: unknown;
  setProperty(name: string, value: string): void {
    this[name] = value;
  }
  removeProperty(name: string): void {
    delete this[name];
  }
}

export class El {
  readonly tagName: string;
  readonly dataset: Record<string, string> = {};
  readonly style = new Style();
  parentElement: El | null = null;
  childNodes: (El | string)[] = [];
  value = '';
  files: unknown[] = [];
  tabIndex = 0;
  [other: string]: unknown;
  private readonly attrs = new Map<string, string>();
  private readonly on = new Map<string, Set<Listener>>();

  constructor(tag: string) {
    this.tagName = tag.toUpperCase();
  }

  // --- the tree ----------------------------------------------------------------------------------
  get children(): El[] {
    return this.childNodes.filter(c => c instanceof El);
  }
  get isConnected(): boolean {
    return this === page?.html || (this.parentElement?.isConnected ?? false);
  }
  get textContent(): string {
    return this.childNodes.map(c => (c instanceof El ? c.textContent : c)).join('');
  }
  set textContent(text: string) {
    this.replaceChildren(text);
  }
  append(...kids: (El | string)[]): void {
    for (const k of kids) this.childNodes.push(this.adopt(k));
  }
  prepend(...kids: (El | string)[]): void {
    this.childNodes.unshift(...kids.map(k => this.adopt(k)));
  }
  replaceChildren(...kids: (El | string)[]): void {
    for (const c of this.children) c.parentElement = null;
    this.childNodes = [];
    this.append(...kids);
  }
  remove(): void {
    const up = this.parentElement;
    if (up) up.childNodes = up.childNodes.filter(c => c !== this);
    this.parentElement = null;
  }
  replaceWith(e: El): void {
    const up = this.parentElement!;
    const at = up.childNodes.indexOf(this);
    this.remove();
    up.childNodes.splice(at, 0, up.adopt(e));
  }
  contains(e: El | null): boolean {
    return e === this || (e?.parentElement ? this.contains(e.parentElement) : false);
  }
  cloneNode(): El {
    return new El(this.tagName);
  }
  private adopt(k: El | string): El | string {
    if (!(k instanceof El)) return k;
    k.remove();
    k.parentElement = this;
    return k;
  }

  // --- attributes --------------------------------------------------------------------------------
  getAttribute(name: string): string | null {
    return name.startsWith('data-') ? (this.dataset[name.slice(5)] ?? null) : (this.attrs.get(name) ?? null);
  }
  setAttribute(name: string, value: string): void {
    if (name.startsWith('data-')) this.dataset[name.slice(5)] = value;
    else this.attrs.set(name, value);
  }
  hasAttribute(name: string): boolean {
    return this.getAttribute(name) !== null;
  }
  removeAttribute(name: string): void {
    if (name.startsWith('data-')) delete this.dataset[name.slice(5)];
    else this.attrs.delete(name);
  }
  private flag(name: string, on: boolean): void {
    if (on) this.setAttribute(name, '');
    else this.removeAttribute(name);
  }
  get hidden(): boolean {
    return this.hasAttribute('hidden');
  }
  set hidden(on: boolean) {
    this.flag('hidden', on);
  }
  get disabled(): boolean {
    return this.hasAttribute('disabled');
  }
  set disabled(on: boolean) {
    this.flag('disabled', on);
  }
  get type(): string {
    return this.getAttribute('type') ?? '';
  }
  get className(): string {
    return this.getAttribute('class') ?? '';
  }
  set className(text: string) {
    this.setAttribute('class', text);
  }
  readonly classList = {
    list: (): string[] => this.className.split(' ').filter(c => c !== ''),
    contains: (c: string): boolean => this.classList.list().includes(c),
    add: (...c: string[]): void => c.forEach(x => this.classList.toggle(x, true)),
    remove: (...c: string[]): void => c.forEach(x => this.classList.toggle(x, false)),
    toggle: (c: string, on = !this.classList.contains(c)): boolean => {
      const rest = this.classList.list().filter(x => x !== c);
      this.className = (on ? [...rest, c] : rest).join(' ');
      return on;
    },
  };

  // --- looking things up -------------------------------------------------------------------------
  matches(selector: string): boolean {
    return selector.split(/,(?![^[]*\])/).some(s => this.fits(s.match(/(?:\[[^\]]*\]|[^\s[])+/g)!));
  }
  private fits(steps: string[]): boolean {
    if (!simple(this, steps.at(-1)!)) return false;
    if (steps.length === 1) return true;
    for (let e = this.parentElement; e; e = e.parentElement) if (e.fits(steps.slice(0, -1))) return true;
    return false;
  }
  closest(selector: string): El | null {
    return this.matches(selector) ? this : (this.parentElement?.closest(selector) ?? null);
  }
  querySelectorAll(selector: string): El[] {
    return this.children.flatMap(c => [...(c.matches(selector) ? [c] : []), ...c.querySelectorAll(selector)]);
  }
  querySelector(selector: string): El | null {
    return this.querySelectorAll(selector)[0] ?? null;
  }

  // --- what a layout would say -------------------------------------------------------------------
  get seen(): boolean {
    return this.isConnected && !this.closest('[hidden]');
  }
  getClientRects(): unknown[] {
    return this.seen ? [this.getBoundingClientRect()] : [];
  }
  getBoundingClientRect(): {
    left: number;
    top: number;
    width: number;
    height: number;
    right: number;
    bottom: number;
  } {
    const row = this.seen ? page!.html.querySelectorAll('button, input').indexOf(this) : -1;
    const [top, height] = row < 0 ? [0, 0] : [row * ROW, ROW - 6];
    const width = row < 0 ? 0 : 100;
    return { left: 0, top, width, height, right: width, bottom: top + height };
  }
  scrollIntoView(): void {}
  scrollBy(): void {}
  setPointerCapture(): void {}
  getContext(): unknown {
    return new Proxy(
      { createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) },
      { get: (o: Props, k: string) => o[k] ?? ((): void => {}) },
    );
  }
  toDataURL(): string {
    return 'data:,';
  }

  // --- events ------------------------------------------------------------------------------------
  addEventListener(name: string, fn: Listener): void {
    this.on.set(name, (this.on.get(name) ?? new Set()).add(fn));
  }
  removeEventListener(name: string, fn: Listener): void {
    this.on.get(name)?.delete(fn);
  }
  /** Only the kinds that travel upwards do so here as well. */
  dispatchEvent(e: { type: string; bubbles?: boolean } & Props): void {
    const event = {
      ...e,
      type: e.type,
      target: e.target ?? this,
      preventDefault: () => (e.defaultPrevented = true),
      stopPropagation: () => (e.stopped = true),
    };
    for (const fn of [...(this.on.get(e.type) ?? [])]) fn(event as unknown as Event);
    if (e.bubbles && !e.stopped) this.parentElement?.dispatchEvent({ ...e, target: event.target });
  }
  /** The window listens before the button does; all its listeners here ask for that. */
  click(): void {
    if (this.disabled) return;
    const e = { type: 'click', bubbles: true, target: this, stopped: false };
    page?.win.dispatchEvent(e);
    if (!e.stopped) this.dispatchEvent(e);
  }
  focus(): void {
    if (!page || !this.seen || this.disabled || this.closest('[inert]')) return;
    page.focused?.dispatchEvent({ type: 'blur' });
    page.focused = this;
    this.dispatchEvent({ type: 'focus' });
    this.dispatchEvent({ type: 'focusin', bubbles: true });
  }
}

/** One step of a selector: `button.x[data-key="a"]:not([disabled])`. */
function simple(e: El, step: string): boolean {
  const parts = step.match(/:not\([^)]*\)|\[[^\]]*\]|[.#]?[\w-]+/g) ?? [];
  return parts.every(p => {
    if (p.startsWith(':not(')) return !simple(e, p.slice(5, -1));
    if (p.startsWith('.')) return e.classList.contains(p.slice(1));
    if (p.startsWith('#')) return e.getAttribute('id') === p.slice(1);
    if (!p.startsWith('[')) return e.tagName === p.toUpperCase();
    const [, name, value] = /^\[([\w-]+)(?:="?((?:[^"\\]|\\.)*)"?)?\]$/.exec(p)!;
    return value === undefined ? e.hasAttribute(name) : e.getAttribute(name) === value.replace(/\\(.)/g, '$1');
  });
}

class Input extends El {}

let page: Page | null = null;

/** The window with an empty page in it. `vi.unstubAllGlobals()` takes it away again. */
export class Page {
  readonly html = new El('html');
  readonly body = new El('body');
  readonly pads: PadLike[] = [];
  readonly kept = new Map<string, string>();
  focused: El | null = null;
  readonly win = new El('window');

  constructor(width = 1280, height = 720) {
    page = this as Page;
    this.html.append(this.body);
    const { win, kept } = this;
    const stubs: Props = {
      window: globalThis,
      document: this,
      HTMLElement: El,
      Element: El,
      HTMLInputElement: Input,
      innerWidth: width,
      innerHeight: height,
      devicePixelRatio: 1,
      navigator: { language: 'tr', getGamepads: () => this.pads },
      location: { search: '', href: 'http://localhost/' },
      localStorage: {
        getItem: (k: string) => kept.get(k) ?? null,
        setItem: (k: string, v: string) => void kept.set(k, v),
        removeItem: (k: string) => void kept.delete(k),
      },
      matchMedia: () => ({ matches: false, addEventListener: () => {} }),
      getComputedStyle: () => ({ visibility: 'visible', gridTemplateColumns: 'none' }),
      ResizeObserver: class {
        observe(): void {}
      },
      CSS: { escape: (s: string) => s.replace(/["\\]/g, '\\$&') },
      requestAnimationFrame: (fn: (t: number) => void) => setTimeout(() => fn(performance.now()), 16),
      cancelAnimationFrame: (id: number) => clearTimeout(id),
      addEventListener: (name: string, fn: Listener) => win.addEventListener(name, fn),
      removeEventListener: (name: string, fn: Listener) => win.removeEventListener(name, fn),
    };
    for (const [k, v] of Object.entries(stubs)) vi.stubGlobal(k, v);
  }

  // --- what `document` is asked for --------------------------------------------------------------
  readonly fonts = { load: () => Promise.resolve([]) };
  get documentElement(): El {
    return this.html;
  }
  get activeElement(): El {
    const f = this.focused;
    return f && f.seen && !f.disabled && !f.closest('[inert]') ? f : this.body;
  }
  createElement(tag: string): El {
    return tag === 'input' ? new Input(tag) : new El(tag);
  }
  querySelector(selector: string): El | null {
    return this.html.querySelector(selector);
  }
  hidden = false;
  private readonly own = new El('document');
  addEventListener(name: string, fn: Listener): void {
    this.own.addEventListener(name, fn);
  }
  removeEventListener(name: string, fn: Listener): void {
    this.own.removeEventListener(name, fn);
  }
  /** The player looks at another tab and comes back. */
  leave(): void {
    for (const hidden of [true, false]) {
      this.hidden = hidden;
      this.own.dispatchEvent({ type: 'visibilitychange' });
    }
  }

  // --- hands -------------------------------------------------------------------------------------
  /** The button with this key, when somebody could press it. */
  find(key: string): El | null {
    const e = this.html.querySelectorAll(`[data-key="${key}"]`).find(x => x.seen) ?? null;
    return e && !e.disabled && !e.closest('[inert]') ? e : null;
  }
  press(key: string): void {
    const e = this.find(key);
    if (!e) throw new Error(`nobody can press ${key}`);
    e.focus();
    e.click();
  }
  /** Key of the element that has the focus, empty when it has fallen off the page. */
  get at(): string {
    return this.activeElement.dataset.key ?? '';
  }
  /** Something for the whole window: a key, a finger on the glass. */
  send(type: string, props: Props = {}): void {
    this.win.dispatchEvent({ type, target: this.activeElement, ...props });
  }
  /** When nobody takes it, Enter does what it does in every browser: it presses the button under the focus. */
  key(code: string, props: Props = {}): void {
    const e = { type: 'keydown', code, key: code, target: this.activeElement, defaultPrevented: false, ...props };
    this.win.dispatchEvent(e);
    if (code === 'Enter' && !e.defaultPrevented && this.activeElement.tagName === 'BUTTON')
      this.activeElement.click();
  }
}

/** For functions of the interface that want a real element. */
export const real = (e: El): HTMLElement => e as unknown as HTMLElement;

/** Three slots in memory. */
export class Shelf {
  readonly available = true;
  readonly games: (SaveInfo | null)[] = [null, null, null];
  put(slot: number, day: number): void {
    const at = 1_700_000_000_000 + day;
    const rest = { mode: 'story', difficulty: 'normal', oneLife: false, place: '', playSeconds: 60, seed: 1 };
    this.games[slot] = { slot, day, at, picture: '', ...rest };
  }
  list = (): Promise<(SaveInfo | null)[]> => Promise.resolve([...this.games]);
  remove = (slot: number): Promise<void> => {
    this.games[slot] = null;
    return Promise.resolve();
  };
}

/** The interface over a game that does nothing by itself: what it wants done is only written down. */
export class Booth {
  readonly page: Page;
  readonly shelf = new Shelf();
  readonly sent: Command[] = [];
  readonly calls: string[] = [];
  readonly settings: Settings;
  readonly sim: Sim | null;
  readonly ui: Interface;
  device: Hands['device'] = 'keyboard';

  constructor(sim: Sim | null = null, settings: Partial<Settings> = {}, size: [number, number] = [1280, 720]) {
    this.page = new Page(...size);
    this.sim = sim;
    this.settings = { ...defaultSettings('tr'), ...settings };
    const note =
      (name: string) =>
      (...args: unknown[]): void =>
        void this.calls.push([name, ...args].join(' '));
    const app = {
      settings: this.settings,
      saves: this.shelf as unknown as SaveStore,
      sim,
      paused: false,
      placing: null,
      send: (c: Command) => void this.sent.push(c),
      saveNow: () => (note('saveNow')(), Promise.resolve(true)),
      setPaused: (on: boolean) => void (app.paused = on),
      startPlacing: note('startPlacing'),
      toMenu: note('toMenu'),
      goOn: note('goOn'),
      settingsChanged: () => (note('settingsChanged')(), this.ui.settingsChanged()),
    };
    const desk = this as Booth;
    const input = {
      get device() {
        return desk.device;
      },
      setMenuMode: note('setMenuMode'),
      labelOf: (a: string) => this.settings.keys[a as 'bag'][0] ?? '',
    };
    const root = new El('div');
    this.page.body.append(root);
    this.ui = new Interface(real(root), app as unknown as App, input as unknown as Hands);
  }
}

/** Everything that was only waiting for its turn. */
export const settle = async (): Promise<void> => {
  for (let i = 0; i < 10; i++) await Promise.resolve();
};
