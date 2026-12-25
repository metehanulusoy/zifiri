import type { App, Input } from '../app/contracts.ts';
import type { ActionId } from '../app/settings.ts';
import type { Caption } from '../audio/captions.ts';
import { getLang, setLang, type TextArgs } from '../i18n/index.ts';
import { RING } from '../input/names.ts';
import type { Box } from '../render/hud/edges.ts';
import type { Rooms } from '../render/hud/places.ts';
import type { Sim } from '../sim/sim.ts';
import { patterns } from './art/patterns.ts';
import { Alarm, Calls } from './auto.ts';
import { h } from './dom.ts';
import { explored } from './explored.ts';
import { records } from './records.ts';
import { FocusKeeper, focusOn, focusStart, onPage, pressFocus, pushFocus, trapTab } from './focus.ts';
import { Messages } from './messages.ts';
import { markMore } from './more.ts';
import { Pad } from './pad.ts';
import { actionsOf } from './keys.ts';
import { takeBack } from './parts/sure.ts';
import { RingBar, turnTab } from './ring.ts';
import { scaleFor, type Scale } from './scale.ts';
import { SCREENS } from './screens/index.ts';
import { applyTheme } from './theme.ts';
import { PAUSING, type Screen, type ScreenId, type Ui } from './types.ts';
import './ui.css';

interface Entry {
  id: ScreenId;
  data: unknown;
  screen: Screen;
  /** Key of the button that had the focus when another screen covered this one. */
  focus: string | null;
  /** Built with an old language or size. */
  stale: boolean;
}

/** Screens that belong to the running game and replace each other instead of piling up. */
const PANELS: Partial<Record<ActionId, ScreenId>> = {
  bag: 'bag',
  build: 'build',
  map: 'map',
  notebook: 'notebook',
  switches: 'switches',
};

const LIVE_EVERY = 0.12;
/**
 * Clicks meant for the game must not land on a page that opened by itself. It sleeps for the `least` time and until
 * the hand has rested for `after`, but never longer than `most`. Milliseconds.
 */
const REST = { least: 600, after: 450, most: 1800 } as const;
const SAME_KEY_MS = 250;

/** Everything made of HTML: menus, panels of the running game, messages and captions. */
export class Interface implements Ui {
  readonly app: App;
  readonly input: Input;
  scale: Scale = { px: 2, fp: 2, tp: 3 };
  private readonly root: HTMLElement;
  private readonly stage = h('div', 'stage');
  private readonly messages: Messages;
  private readonly calls = new Calls();
  private readonly alarm = new Alarm();
  private readonly stack: Entry[] = [];
  private readonly still = matchMedia('(prefers-reduced-motion: reduce)');
  private sim: Sim | null = null;
  private live = 0;
  private look = '';
  private handled = new Map<ActionId, number>();
  private readyAt = 0;
  private restBy = 0;
  private frames = 0;
  private readonly pad = new Pad();
  private readonly keeper = new FocusKeeper();
  private readonly ring = new RingBar();

  constructor(root: HTMLElement, app: App, input: Input) {
    this.app = app;
    this.input = input;
    this.root = root;
    root.classList.add('zui');
    root.append(this.stage);
    this.stage.addEventListener('focusin', () => this.watchFocus());
    this.messages = new Messages(root);
    root.append(this.ring.el);
    applyTheme(root);
    patterns(root);
    addEventListener('resize', () => this.measure());
    addEventListener('keydown', e => this.onKey(e), true);
    addEventListener(
      'pointerdown',
      () => {
        this.tooEarly();
        root.classList.remove('by-keys');
      },
      true,
    );
    this.still.addEventListener('change', () => this.settingsChanged());
    // Screens are measured when they open; by then the typeface should be there.
    document.fonts.load("10px 'Zifiri'").catch(() => {});
    this.settingsChanged();
  }

  get current(): ScreenId | null {
    return this.stack.at(-1)?.id ?? null;
  }

  /** All open screens, the one on top last. */
  get pages(): readonly ScreenId[] {
    return this.stack.map(e => e.id);
  }

  get calm(): boolean {
    return this.app.settings.reduceMotion || this.still.matches;
  }

  /** Opens a screen above whatever is open. A screen that is already open comes back to the top. */
  open(id: ScreenId, data?: unknown): void {
    const make = SCREENS[id];
    if (!make) return;
    const at = this.stack.findIndex(e => e.id === id);
    if (at >= 0) this.cut(at);
    const top = this.stack.at(-1);
    if (top) {
      top.focus = this.focusKey();
      top.screen.el.hidden = true;
    }
    if (PAUSING.has(id) && this.app.sim && !this.app.paused) this.app.setPaused(true);
    this.show({ id, data, screen: make(this, data), focus: null, stale: false });
  }

  close(): void {
    if (this.stack.length > 0) this.cut(this.stack.length - 1);
    const top = this.stack.at(-1);
    if (top) {
      top.screen.el.hidden = false;
      if (top.stale) this.rebuild();
      else this.focusBack(top.focus);
    }
    this.settle();
  }

  closeAll(): void {
    this.cut(0);
    this.settle();
  }

  redraw(): void {
    this.rebuild();
  }

  /** The display tells what it leaves free for words, and gets to know where they stand. */
  keepClear(rooms: Rooms | null): readonly Box[] {
    this.messages.keepClear(rooms);
    return this.messages.boxes;
  }

  say(key: string, args?: TextArgs): void {
    this.meet();
    this.messages.say(key, args);
  }

  /** Sounds in words, as they stand at this moment. */
  hear(lines: readonly Caption[]): void {
    this.messages.hear(lines);
  }

  toMenu(): void {
    this.cut(0);
    this.messages.clear();
    this.app.toMenu();
    if (this.current !== 'menu') this.open('menu');
  }

  /** One press of a menu key, already sorted out by the input layer. */
  onAction(action: ActionId): void {
    const at = this.handled.get(action);
    if (at !== undefined && performance.now() - at < SAME_KEY_MS) return;
    if (this.stack.at(-1)?.screen.busy?.()) return;
    if (action === 'pause') {
      if (this.current) this.back();
      else if (this.app.placing) this.app.startPlacing(null);
      else if (this.app.sim) this.open('pause');
      return;
    }
    const { current } = this;
    const place = (RING as readonly (ScreenId | null)[]).indexOf(current);
    if (action === 'turnLeft' || action === 'turnRight') {
      const by = action === 'turnLeft' ? -1 : 1;
      if (place < 0) {
        if (current) turnTab(this.stack.at(-1)!.screen.el, by);
        return;
      }
      this.closeAll();
      this.open(RING[(place + by + RING.length) % RING.length]);
      return;
    }
    const id = PANELS[action];
    if (!id || !this.app.sim) return;
    if (current === id) {
      this.back();
      return;
    }
    if (current && PAUSING.has(current)) return;
    if (this.app.placing) this.app.startPlacing(null);
    this.closeAll();
    this.open(id);
  }

  /** Call once per drawn frame. */
  frame(dt: number): void {
    this.frames++;
    this.meet();
    const { sim } = this;
    if (sim) {
      const call = this.calls.next(sim.s, this.current, this.app.placing !== null);
      if (call) {
        if (this.app.placing) this.app.startPlacing(null);
        if (call.screen === 'death' || call.screen === 'result') this.cut(0);
        this.open(call.screen);
        if (call.screen !== 'bag' && call.screen !== 'trade') this.hold();
      }
      if (this.alarm.rings(sim.s, this.current)) {
        this.closeAll();
        this.say('say.company');
      }
    }
    explored.frame(sim);
    records.frame(sim);
    this.root.classList.toggle('leafing', this.ring.show(this, this.current));
    const top = this.stack.at(-1);
    this.messages.frame(this, dt, top?.screen.el ?? null);
    if (!top) return;
    this.pad.drag(this.frames, top.screen.el, dt * this.scale.px);
    if (!this.calm) top.screen.frame?.(dt);
    this.live += dt;
    if (this.live >= LIVE_EVERY) {
      this.live = 0;
      top.screen.live?.();
      markMore(top.screen.el);
    }
    this.watchFocus();
  }

  /** Another game, or none any more: what was said in the last one is no news. */
  private meet(): void {
    const { sim } = this.app;
    if (sim === this.sim) return;
    this.sim = sim;
    this.calls.reset();
    this.messages.clear(sim?.s);
  }

  private watchFocus(): void {
    const top = this.stack.at(-1);
    if (top) this.keeper.look(top.screen.el);
  }

  /**
   * Gamepad: a direction, the confirm button, the back button. May be called every frame with what is
   * held, or once per press; held directions repeat by themselves.
   */
  padFocus(dx: number, dy: number, ok: boolean, back: boolean, px = 0, py = 0): void {
    const top = this.stack.at(-1);
    this.pad.hold(this.frames, px, py);
    if (!top || top.screen.busy?.()) {
      this.pad.fresh(this.frames);
      return;
    }
    const { el } = top.screen;
    const now = performance.now();
    const step = this.pad.step(this.frames, now, dx, dy, ok, back);
    const pushed = step.dx !== 0 || step.dy !== 0;
    if (pushed || step.ok) this.root.classList.add('by-keys');
    if (pushed) pushFocus(el, step.dx, step.dy);
    if (step.ok && now >= this.readyAt) pressFocus(el);
    else if (step.ok) this.tooEarly();
    if (step.back) this.back();
  }

  /** Applies language, sizes and layout. Open screens are built again only when one of these changed. */
  settingsChanged(): void {
    const { settings: st } = this.app;
    if (getLang() !== st.lang || document.documentElement.lang !== st.lang) setLang(st.lang);
    const list = this.root.classList;
    list.toggle('plain', st.plainFont);
    list.toggle('calm', this.calm);
    list.toggle('left', st.leftHanded);
    this.root.dataset.size = String(st.textSize);
    this.root.style.setProperty('--touch', String(st.touchSize));
    this.measure();
    const look = [st.lang, st.textSize, st.plainFont, st.leftHanded, this.calm].join();
    if (look === this.look) return;
    this.look = look;
    for (const e of this.stack) e.stale = true;
    if (this.stack.length > 0) this.rebuild();
  }

  answered(screen?: ScreenId): void {
    if (this.app.sim) this.calls.done(this.app.sim.s, screen);
  }

  private measure(): void {
    this.scale = scaleFor(innerWidth, innerHeight, devicePixelRatio || 1, this.app.settings.textSize);
    for (const [k, v] of Object.entries(this.scale)) this.root.style.setProperty(`--${k}`, `${v}px`);
  }

  private show(e: Entry): void {
    this.stack.push(e);
    const { el } = e.screen;
    el.dataset.screen = e.id;
    this.stage.append(el);
    this.live = 0;
    this.input.setMenuMode(true);
    this.root.classList.add('open');
    this.pad.fresh(this.frames);
    this.focusFirst(e);
  }

  /** Removes every screen from position `at` upwards. */
  private cut(at: number): void {
    while (this.stack.length > at) {
      const e = this.stack.pop()!;
      e.screen.closed?.();
      e.screen.el.remove();
    }
  }

  /** After closing: give the game back when nothing that stops it is open any more. */
  private settle(): void {
    if (this.stack.length === 0) {
      this.input.setMenuMode(false);
      this.root.classList.remove('open');
    }
    const stops = this.stack.some(e => PAUSING.has(e.id));
    if (!stops && this.app.sim && this.app.paused) this.app.setPaused(false);
  }

  private rebuild(): void {
    const e = this.stack.at(-1);
    const make = e && SCREENS[e.id];
    if (!e || !make) return;
    const focus = this.focusKey() ?? e.focus;
    const scroll = [...e.screen.el.querySelectorAll<HTMLElement>('[data-scroll]')].map(x => x.scrollTop);
    const old = e.screen.el;
    e.screen = make(this, e.data);
    e.stale = false;
    e.screen.el.dataset.screen = e.id;
    old.replaceWith(e.screen.el);
    e.screen.el.querySelectorAll<HTMLElement>('[data-scroll]').forEach((x, i) => {
      x.scrollTop = scroll[i] ?? 0;
    });
    this.focusBack(focus);
  }

  private hold(): void {
    const el = this.stack.at(-1)?.screen.el;
    if (!el) return;
    const now = performance.now();
    this.readyAt = now + REST.least;
    this.restBy = now + REST.most;
    el.classList.add('wait');
    const look = (): void => {
      const left = this.readyAt - performance.now();
      if (left > 0) setTimeout(look, left);
      else el.classList.remove('wait');
    };
    look();
  }

  /** A press on a page that still sleeps was meant for the game and puts it off a little longer. */
  private tooEarly(): void {
    const now = performance.now();
    if (now < this.readyAt) this.readyAt = Math.min(this.restBy, Math.max(this.readyAt, now + REST.after));
  }

  private back(): void {
    if (takeBack()) return;
    const top = this.stack.at(-1);
    if (!top || top.screen.back?.()) return;
    // The main menu is the ground floor, and some questions want an answer.
    if (top.id === 'menu' || top.screen.el.dataset.must !== undefined) return;
    this.close();
  }

  private focusKey(): string | null {
    const e = document.activeElement;
    const key = e instanceof HTMLElement ? e.closest<HTMLElement>('[data-key]') : null;
    return key && this.stage.contains(key) ? key.dataset.key! : null;
  }

  private focusBack(key: string | null): void {
    const top = this.stack.at(-1);
    if (!top) return;
    const { el } = top.screen;
    if (key) focusOn(el.querySelector<HTMLElement>(`[data-key="${CSS.escape(key)}"]`));
    if (!key || !el.contains(document.activeElement)) this.focusFirst(top);
  }

  private focusFirst(e: Entry): void {
    focusStart(e.screen.el);
  }

  private onKey(e: KeyboardEvent): void {
    const top = this.stack.at(-1);
    if (!top) return;
    if (!e.repeat) this.tooEarly();
    this.root.classList.add('by-keys');
    if (top.screen.key?.(e)) {
      this.used(e);
      return;
    }
    const field = e.target instanceof HTMLInputElement && e.target.type !== 'range' && e.target.type !== 'checkbox';
    if (performance.now() < this.readyAt && (e.code === 'Enter' || e.code === 'Space')) {
      this.used(e);
      return;
    }
    // A key that is held down presses nothing a second time.
    if (e.code === 'Enter' && (e.repeat || onPage())) {
      if (!e.repeat) pressFocus(top.screen.el);
      this.used(e);
      return;
    }
    const { keys } = this.app.settings;
    // The bag closes with the key that opened it, and that may be the one that walks through all other pages.
    if (e.code === 'Tab' && !(top.id === 'bag' && actionsOf(keys, 'Tab').includes('bag'))) {
      trapTab(top.screen.el, e.shiftKey);
      this.used(e);
      return;
    }
    if (e.code === 'Escape') {
      if (!e.repeat) this.back();
      this.used(e);
      return;
    }
    if (field || e.ctrlKey || e.metaKey || e.altKey) return;
    const move = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.code];
    if (move) {
      pushFocus(top.screen.el, move[0], move[1]);
      this.used(e);
      return;
    }
    if (e.repeat) return;
    // The key that opened a panel closes it again; another panel's key changes over to that one.
    for (const a of actionsOf(keys, e.code)) {
      const id = PANELS[a];
      if (!id && a !== 'pause' && a !== 'turnLeft' && a !== 'turnRight') continue;
      this.onAction(a);
      this.used(e);
      return;
    }
  }

  /** The input layer hears the same key; whatever it makes of it has been dealt with here. */
  private used(e: KeyboardEvent): void {
    e.preventDefault();
    const now = performance.now();
    for (const a of actionsOf(this.app.settings.keys, e.code)) this.handled.set(a, now);
  }
}
