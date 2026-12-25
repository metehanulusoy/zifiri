import type { AimContext, Input } from '../app/contracts.ts';
import { ACTIONS, defaultSettings, type ActionId, type Settings } from '../app/settings.ts';
import type { InputFrame } from '../sim/input.ts';
import type { Sim } from '../sim/sim.ts';
import { Actions, outlastsMenu } from './actions.ts';
import { Body } from './body.ts';
import { shapeOf, type Env } from './env.ts';
import { Fingers, type FingerListener } from './fingers.ts';
import { Keyboard } from './keyboard.ts';
import { touchLayout, type ButtonId, type TouchLayout } from './layout.ts';
import { Mouse, type MouseListener } from './mouse.ts';
import { buttonName, nameFor, plateName } from './names.ts';
import { Pads, type PadListener } from './pads.ts';
import { Rumble } from './rumble.ts';
import { healingSlot, readScene } from './scene.ts';
import { Thin, type Control } from './thin.ts';
import { Thumbs, type ThumbHost } from './thumbs.ts';
import type { Touch } from './touch.ts';
import { MOUSE_MOVE, PAD_KEEPS, SWITCH_MS } from './tuning.ts';
import type { TouchView, ViewSource } from './view.ts';

export type Device = Input['device'];
/** Why the game has lost the hands of the player. */
export type AwayReason = 'blur' | 'hidden' | 'fullscreen' | 'pad';

/** What the application wants to hear, see index.ts. */
export interface Hooks {
  menu: ((dx: number, dy: number, ok: boolean, back: boolean, px: number, py: number) => void) | null;
  tap: ((x: number, y: number) => boolean | void) | null;
  away: ((why: AwayReason) => void) | null;
}

/** Actions that still mean something while a panel is open. */
const FOR_MENUS: ReadonlySet<ActionId> = new Set<ActionId>([
  'pause',
  'bag',
  'build',
  'map',
  'notebook',
  'switches',
  'turnLeft',
  'turnRight',
]);
const NOTHING: readonly ActionId[] = [];
/** With a structure in the hand the two main buttons of a pad say yes and no, as in every menu. */
const YES: readonly ActionId[] = ['fire'];
const NO: readonly ActionId[] = ['pause'];

/** Nobody can keep a stick pressed in and steer with it, so one press runs until the stick rests. */
const isStickClick = (button: number): boolean => button === 10 || button === 11;

/** All devices together. Each of them only says what it hears; what it means is decided here. */
export class Controls implements Input, MouseListener, PadListener, FingerListener, ThumbHost, ViewSource {
  device: Device;
  readonly actions: Actions;
  readonly thumbs: Thumbs;
  private readonly env: Env;
  private readonly surface: HTMLElement;
  private readonly overlay: HTMLElement;
  private readonly hooks: Hooks;
  private readonly keyboard: Keyboard;
  private readonly mouse: Mouse;
  private readonly pads: Pads;
  private readonly fingers: Fingers;
  private readonly motors: Rumble;
  private readonly body: Body;
  private readonly view: TouchView | null;
  settings: Settings;
  private byCode = new Map<string, ActionId[]>();
  private byButton: ActionId[][] = [];
  private readonly held = new Set<string>();
  private menu = false;
  private polled = false;
  private usedAt = -1e9;
  private way = 0;
  private wayAt = 0;
  private watched = false;
  private readonly thin = new Thin();
  private ctx: AimContext | null = null;
  private dot = 0;

  constructor(
    surface: HTMLElement,
    overlay: HTMLElement,
    settings: Settings,
    env: Env,
    hooks: Hooks,
    makeView: ((source: ViewSource) => TouchView) | null = null,
  ) {
    this.env = env;
    this.surface = surface;
    this.overlay = overlay;
    this.settings = settings;
    this.hooks = hooks;
    this.device = env.fingers ? 'touch' : 'keyboard';
    this.actions = new Actions(settings);
    this.motors = new Rumble(env);
    this.thumbs = new Thumbs(this.measured(), this);
    this.keyboard = new Keyboard(env, this);
    this.mouse = new Mouse(env, surface, this);
    this.pads = new Pads(env, this);
    this.fingers = new Fingers(env, [surface, overlay], this.touch, this);
    this.body = new Body(this.actions, this.thumbs, this.pads, this.mouse);
    this.actions.heal = () => healingSlot(this.body.sim);
    env.window.addEventListener('blur', this.onBlur);
    env.window.addEventListener('resize', this.onResize);
    env.document.addEventListener('visibilitychange', this.onHidden);
    env.document.addEventListener('fullscreenchange', this.onFullscreen);
    surface.tabIndex = -1;
    surface.style.outline = 'none';
    this.view = makeView?.(this) ?? null;
    this.settingsChanged(settings);
  }

  dispose(): void {
    const { env } = this;
    env.window.removeEventListener('blur', this.onBlur);
    env.window.removeEventListener('resize', this.onResize);
    env.document.removeEventListener('visibilitychange', this.onHidden);
    env.document.removeEventListener('fullscreenchange', this.onFullscreen);
    for (const part of [this.keyboard, this.mouse, this.pads, this.fingers]) part.dispose();
    this.view?.dispose();
  }

  // --- what the application asks for -------------------------------------------------------------

  get playing(): boolean {
    return !this.menu;
  }

  sample(ctx: AimContext, out: InputFrame): void {
    const now = this.env.now();
    this.ctx = ctx;
    this.poll();
    this.keyboard.tick(now);
    out.cmds.length = 0;
    if (this.menu) {
      out.mx = out.my = 0;
      out.buttons = this.actions.asleep();
      return;
    }
    this.body.byMouse = this.device === 'keyboard';
    this.body.step(ctx, out, now);
    this.actions.give(out.cmds);
  }

  takeUiActions(): ActionId[] {
    this.poll();
    this.polled = false;
    this.keyboard.tick(this.env.now());
    const { sim, placing } = this.body;
    if (sim) readScene(sim, placing, this.scene);
    else if (this.watched) this.scene.mode = 'none';
    this.thumbs.watch();
    this.fit();
    if (sim && this.ctx && this.active) this.thin.look(sim, this.ctx, this.touch.layout, this.env.now());
    this.view?.update();
    return this.actions.takeUi();
  }

  setMenuMode(on: boolean): void {
    if (on === this.menu) return;
    this.menu = on;
    this.letGo();
    if (on) return;
    this.mouse.measure();
    this.fingers.measure();
    // The button that closed the menu has the focus, and the next Space would press it again.
    this.surface.focus?.({ preventScroll: true });
    this.keyboard.takeUp();
  }

  settingsChanged(settings: Settings): void {
    this.settings = settings;
    this.letGo();
    this.actions.apply(settings);
    const usual = defaultSettings().pad;
    for (const a of PAD_KEEPS) if (!settings.pad[a]?.length) settings.pad[a] = usual[a];
    this.byCode = new Map();
    this.byButton = [];
    for (const a of ACTIONS) {
      for (const code of settings.keys[a]) this.byCode.set(code, [...(this.byCode.get(code) ?? []), a]);
      for (const i of settings.pad[a] ?? []) (this.byButton[i] ??= []).push(a);
    }
    this.touch.leftHanded = settings.leftHanded;
    this.body.help = settings.aimAssist;
    this.onResize();
  }

  labelOf(action: ActionId): string {
    return nameFor(this.device, action, this.settings, this.body.placing, this.pads.id);
  }

  /** Once per frame: the running game, and whether a structure hangs on the hand. */
  watch(sim: Sim | null, placing: boolean): void {
    this.watched = true;
    // Another game or none: nobody is still sneaking from the last one.
    if (sim !== this.body.sim) this.actions.reset();
    this.body.sim = sim;
    this.body.placing = placing && sim !== null;
  }

  rumble(strong: number, weak: number, ms: number): void {
    if (!this.settings.vibration || this.device === 'keyboard') return;
    const pad = this.device === 'pad' ? this.pads.current : null;
    if (pad || this.device === 'touch') this.motors.play(pad, strong, weak, ms);
  }

  // --- what the picture of the touch controls asks for -------------------------------------------

  get touch(): Touch {
    return this.thumbs.touch;
  }
  get scene(): Thumbs['scene'] {
    return this.thumbs.scene;
  }
  get active(): boolean {
    return this.device === 'touch' && this.playing && this.scene.mode !== 'none';
  }
  get present(): boolean {
    return this.device === 'touch' && (this.watched ? this.body.sim !== null : this.playing);
  }
  get crouches(): boolean {
    return this.actions.crouches;
  }
  isShown(id: ButtonId): boolean {
    return this.thumbs.isShown(id);
  }
  isThin(id: Control): boolean {
    return this.thin.is(id, this.env.now());
  }
  nameOf(id: ButtonId): string {
    return buttonName(id, this.thumbs.meaning(id), this.scene);
  }
  wordFor(id: ButtonId): string {
    return plateName(id, this.thumbs.meaning(id), this.scene);
  }

  // --- keys and mouse buttons --------------------------------------------------------------------

  isBound(code: string): boolean {
    return this.byCode.has(code);
  }

  isHeld(code: string): boolean {
    return this.held.has(code);
  }

  press(code: string): void {
    if (this.held.has(code)) return;
    this.held.add(code);
    this.use('keyboard', true);
    for (const a of this.byCode.get(code) ?? NOTHING) this.actions.press(a, code, this.env.now());
  }

  release(code: string): void {
    if (!this.held.delete(code)) return;
    for (const a of this.byCode.get(code) ?? NOTHING) this.actions.let(a, code);
  }

  resume(code: string): void {
    if (this.held.has(code)) return;
    const list = this.byCode.get(code)?.filter(outlastsMenu);
    if (!list?.length) return;
    // With a switch for running, holding Shift through a menu must not flip it.
    if (this.settings.toggleRun && list.includes('run')) return;
    this.held.add(code);
    for (const a of list) this.actions.press(a, code, this.env.now());
  }

  menuKey(code: string): void {
    this.use('keyboard', true);
    for (const a of this.byCode.get(code) ?? NOTHING) if (FOR_MENUS.has(a)) this.actions.forUi(a);
  }

  shift(on: boolean): void {
    this.keyboard.shiftIs(on);
  }

  moved(way: number, pressed: boolean): void {
    const now = this.env.now();
    if (now - this.wayAt > SWITCH_MS) this.way = 0;
    this.wayAt = now;
    this.way += way;
    if (pressed || this.way > MOUSE_MOVE) this.use('keyboard', pressed);
  }

  // --- pad ---------------------------------------------------------------------------------------

  actionsOf(button: number): readonly ActionId[] {
    if (this.body.placing && !this.menu && button < 2) return button === 0 ? YES : NO;
    return this.byButton[button] ?? NOTHING;
  }

  padPress(action: ActionId, button: number): void {
    const { actions, body } = this;
    if (this.menu) {
      if (FOR_MENUS.has(action)) actions.forUi(action);
      return;
    }
    if (action === 'run' && isStickClick(button) && !this.settings.toggleRun) {
      body.stickRuns = !body.stickRuns;
      actions.crouching = false;
      return;
    }
    if (action === 'crouch') body.stickRuns = false;
    // There are more actions than buttons, and nobody reloads at the wheel.
    actions.press(action === 'reload' && actions.driving ? 'horn' : action, `pad${button}`, this.env.now());
  }

  padRelease(action: ActionId, button: number): void {
    this.actions.let(action, `pad${button}`);
    if (action === 'reload') this.actions.let('horn', `pad${button}`);
  }

  padUsed(pressed: boolean): void {
    this.use('pad', pressed);
  }

  padMenu(dx: number, dy: number, ok: boolean, back: boolean, px: number, py: number): void {
    this.hooks.menu?.(dx, dy, ok, back, px, py);
  }

  padGone(): void {
    if (this.device !== 'pad') return;
    this.device = this.env.fingers ? 'touch' : 'keyboard';
    this.hooks.away?.('pad');
  }

  private poll(): void {
    if (this.polled) return;
    this.polled = true;
    this.pads.poll();
  }

  // --- touch -------------------------------------------------------------------------------------

  now(): number {
    return this.env.now();
  }

  touched(): void {
    this.use('touch', true);
  }

  tapped(x: number, y: number): boolean {
    return this.hooks.tap?.(x, y) === true;
  }

  // --- coming and going --------------------------------------------------------------------------

  /** A press takes over at once. A mere movement waits until the other device has been quiet for a while. */
  private use(device: Device, pressed: boolean): void {
    const now = this.env.now();
    if (device !== this.device) {
      if (!pressed && now - this.usedAt < SWITCH_MS) return;
      this.device = device;
      this.way = 0;
      if (device !== 'touch') this.thumbs.clear();
    }
    this.usedAt = now;
  }

  /** Nothing is held any more. What is switched on, like sneaking, stays. */
  letGo(): void {
    this.held.clear();
    this.body.stickRuns = false;
    this.thumbs.clear();
    this.mouse.forget();
    this.pads.forget();
    this.actions.release();
  }

  private measured(): TouchLayout {
    const { touchSize, leftHanded } = this.settings;
    return touchLayout(shapeOf(this.env, this.surface, this.overlay), touchSize, leftHanded);
  }

  /** The display follows the window and the text size a moment later, and its canvas in two steps. */
  private fit(): void {
    const dot = this.env.dot(this.surface);
    if (dot > 0 && dot === this.dot && Math.abs(dot - this.touch.layout.shape.dot) > 0.01) this.onResize();
    this.dot = dot;
  }

  private readonly onResize = (): void => {
    this.thumbs.clear();
    this.touch.layout = this.measured();
    this.mouse.measure();
    this.fingers.measure();
    this.view?.arrange(this.touch.layout);
  };

  private away(why: AwayReason): void {
    this.keyboard.forget();
    this.letGo();
    this.hooks.away?.(why);
  }

  private readonly onBlur = (): void => this.away('blur');

  private readonly onHidden = (): void => {
    if (this.env.document.hidden) this.away('hidden');
  };

  /** Escape leaves the full screen and never reaches the page, so the change itself has to do. */
  private readonly onFullscreen = (): void => {
    this.onResize();
    if (!this.env.document.fullscreenElement) this.away('fullscreen');
  };
}
