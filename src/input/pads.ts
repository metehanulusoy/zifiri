import type { ActionId } from '../app/settings.ts';
import type { Env, PadLike } from './env.ts';
import { deadzone, length, type Vec } from './math.ts';
import { PAD } from './tuning.ts';

const BUTTONS = 20;
/** Places of the standard layout that never change: confirm, back, triggers, sticks, cross. */
const OK = 0;
const BACK = 1;
const TRIGGERS = [6, 7];
const UP = 12;
const DOWN = 13;
const LEFT = 14;
const RIGHT = 15;
/** Two sticks, and room for the triggers and the cross that an unknown pad has among its axes. */
const STICKS = 4;
const AXES = 10;
/** Browsers tell of a pad only after its first button. Now and then somebody has to look anyway. */
const LOOK_EVERY = 60;

export interface PadListener {
  readonly playing: boolean;
  /** Actions of a button, as the player has set them. */
  actionsOf(button: number): readonly ActionId[];
  padPress(action: ActionId, button: number): void;
  padRelease(action: ActionId, button: number): void;
  /** Somebody really uses it, with a button or only with a stick. */
  padUsed(pressed: boolean): void;
  /** `px` and `py` are the right stick, which pulls long pages along. */
  padMenu(dx: number, dy: number, ok: boolean, back: boolean, px: number, py: number): void;
  padGone(): void;
}

/** Reads the pad that was used last. The browser sends no events for sticks and buttons, so it is asked. */
export class Pads {
  /** Sticks after the dead zone, screen directions, length 0..1. */
  readonly move: Vec = { x: 0, y: 0 };
  readonly aim: Vec = { x: 0, y: 0 };
  /** Name of the pad, for the pictures of its buttons. */
  id = '';
  private readonly env: Env;
  private readonly to: PadListener;
  private readonly down = new Uint8Array(BUTTONS);
  /** Held since before a menu opened or closed: silent until it comes up. */
  private readonly mute = new Uint8Array(BUTTONS);
  /** What each button meant when it went down; it means the same when it comes up. */
  private readonly told: (readonly ActionId[])[] = new Array<readonly ActionId[]>(BUTTONS).fill([]);
  /** Axes of an unknown pad that are taken for triggers: so many frames until one counts as a stick again. */
  private readonly rim = new Uint8Array(AXES);
  private readonly sticks = new Float64Array(STICKS);
  private index = -1;
  private count = 0;
  private wait = 0;
  private inMenu = false;

  constructor(env: Env, to: PadListener) {
    this.env = env;
    this.to = to;
    env.window.addEventListener('gamepadconnected', this.come);
    env.window.addEventListener('gamepaddisconnected', this.go as EventListener);
  }

  dispose(): void {
    this.env.window.removeEventListener('gamepadconnected', this.come);
    this.env.window.removeEventListener('gamepaddisconnected', this.go as EventListener);
  }

  /** The pad in use, for its motors. */
  get current(): PadLike | null {
    return this.index < 0 ? null : (this.env.pads()[this.index] ?? null);
  }

  private readonly come = (): void => {
    this.count++;
    this.wait = 0;
  };

  private readonly go = (e: GamepadEvent): void => {
    this.count = Math.max(0, this.count - 1);
    if (e.gamepad.index === this.index) this.lose();
  };

  private lose(): void {
    this.forget();
    this.index = -1;
    this.id = '';
    this.to.padGone();
  }

  /** Lets go of everything. Buttons that are still down stay silent until they come up. */
  forget(): void {
    for (let i = 0; i < BUTTONS; i++) {
      if (this.down[i] === 0) continue;
      this.mute[i] = 1;
      this.tell(i, false);
    }
    this.move.x = this.move.y = this.aim.x = this.aim.y = 0;
  }

  private tell(button: number, on: boolean): void {
    if (on) this.told[button] = this.to.actionsOf(button);
    const list = this.told[button];
    for (let k = 0; k < list.length; k++) {
      if (on) this.to.padPress(list[k], button);
      else this.to.padRelease(list[k], button);
    }
  }

  /** Once per drawn frame. */
  poll(): void {
    if (this.count === 0 && this.index < 0 && --this.wait > 0) return;
    this.wait = LOOK_EVERY;
    const pads = this.env.pads();
    const pad = this.choose(pads);
    if (!pad) {
      if (this.index >= 0) this.lose();
      return;
    }
    this.feel(pad.axes);
    const { sticks } = this;
    deadzone(sticks[0], sticks[1], PAD.deadMove, PAD.full, this.move);
    deadzone(sticks[2], sticks[3], PAD.deadAim, PAD.full, this.aim);
    this.read(pad);
    if (!this.to.playing) this.focus();
    else this.inMenu = false;
  }

  /** The pad in hand stays; another one takes over when it is used and this one rests. */
  private choose(pads: ArrayLike<PadLike | null>): PadLike | null {
    let first: PadLike | null = null;
    let busy: PadLike | null = null;
    for (let i = 0; i < pads.length; i++) {
      const p = pads[i];
      if (!p || !p.connected) continue;
      if (isKnown(p)) first ??= p;
      // Its first button must not be missed, so from now on somebody looks in every frame.
      else this.wait = 0;
      if (!busy && isBusy(p)) busy = p;
    }
    const last = this.index < 0 ? null : pads[this.index];
    const own = last?.connected ? last : null;
    const pad = own && (isBusy(own) || !busy) ? own : (busy ?? first);
    if (pad && pad.index !== this.index) {
      this.forget();
      this.down.fill(0);
      this.mute.fill(0);
      this.index = pad.index;
      this.id = pad.id;
      for (let i = 0; i < AXES; i++)
        this.rim[i] = !isKnown(pad) && Math.abs(pad.axes[i] ?? 0) > PAD.rim ? PAD.still : 0;
    }
    return pad;
  }

  /** The sticks are the first four axes, leaving out what is a trigger. */
  private feel(axes: readonly number[]): void {
    const { rim, sticks } = this;
    let n = 0;
    for (let i = 0; i < axes.length && n < STICKS; i++) {
      if (rim[i] > 0) rim[i] = Math.abs(axes[i]) < PAD.middle ? rim[i] - 1 : PAD.still;
      else sticks[n++] = axes[i];
    }
    sticks.fill(0, n);
  }

  private read(pad: PadLike): void {
    let pressed = false;
    const n = Math.min(BUTTONS, pad.buttons.length);
    for (let i = 0; i < n; i++) {
      const b = pad.buttons[i];
      const was = this.down[i] === 1;
      const on = TRIGGERS.includes(i) ? isPulled(b, was) : b.pressed;
      if (on === was) continue;
      this.down[i] = on ? 1 : 0;
      if (!on) {
        if (this.mute[i] === 0) this.tell(i, false);
        this.mute[i] = 0;
        continue;
      }
      pressed = true;
      // In a menu these six move the focus, whatever the player has put on them.
      if (this.to.playing || !(i === OK || i === BACK || (i >= UP && i <= RIGHT))) this.tell(i, true);
    }
    const moved = length(this.move.x, this.move.y) > PAD.wake || length(this.aim.x, this.aim.y) > PAD.wake;
    if (pressed || (moved && isKnown(pad))) this.to.padUsed(pressed);
  }

  private isDown(i: number): boolean {
    return this.down[i] === 1 && this.mute[i] === 0;
  }

  /** What is held for the menus. They repeat a held direction themselves. */
  private focus(): void {
    let dx = (this.isDown(RIGHT) ? 1 : 0) - (this.isDown(LEFT) ? 1 : 0);
    let dy = (this.isDown(DOWN) ? 1 : 0) - (this.isDown(UP) ? 1 : 0);
    const { x, y } = this.move;
    if (dx === 0 && dy === 0 && length(x, y) > PAD.menu) {
      if (Math.abs(x) > Math.abs(y)) dx = Math.sign(x);
      else dy = Math.sign(y);
    }
    const ok = this.isDown(OK);
    const back = this.isDown(BACK);
    const { aim } = this;
    const any = dx !== 0 || dy !== 0 || ok || back || aim.x !== 0 || aim.y !== 0;
    // The first empty frame is told as well, so the menu knows that the button has come up.
    if (any || this.inMenu) this.to.padMenu(dx, dy, ok, back, aim.x, aim.y);
    this.inMenu = any;
  }
}

function isPulled(b: { pressed: boolean; value: number }, was: boolean): boolean {
  // Some pads know their triggers only as on and off.
  if (b.value === 0 || b.value === 1) return b.pressed || b.value === 1;
  return b.value >= (was ? PAD.release : PAD.trigger);
}

/** Does the browser know the layout? Otherwise an axis can be anything, and only a button shows that it is used. */
function isKnown(p: PadLike): boolean {
  return p.mapping === 'standard';
}

function isBusy(p: PadLike): boolean {
  for (let i = 0; i < p.buttons.length; i++) if (p.buttons[i].pressed) return true;
  if (!isKnown(p)) return false;
  for (let i = 0; i < p.axes.length && i < 4; i++) if (Math.abs(p.axes[i]) > PAD.wake) return true;
  return false;
}
