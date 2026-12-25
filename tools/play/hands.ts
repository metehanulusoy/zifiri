import type { ActionId } from '../../src/app/settings.ts';
import type { Game } from '../../src/app/app.ts';
import type { Controls } from '../../src/input/controls.ts';
import type { ButtonId } from '../../src/input/layout.ts';
import { TILT } from '../../src/input/math.ts';

export type Device = 'keys' | 'pad' | 'touch';
/** What a hand can hold down for longer than a moment. */
export type Held = 'fire' | 'run' | 'interact';

/** What somebody wants at this moment. Directions lie on the ground, the aim is relative to the player. */
export interface Wish {
  mx: number;
  my: number;
  ax: number;
  ay: number;
  hold: Set<Held>;
}

declare global {
  interface Window {
    /** A real click or a real touch on the page, made by Playwright. */
    realTap(x: number, y: number): Promise<void>;
    pad: { axes: number[]; buttons: { pressed: boolean; value: number }[] };
  }
}

/** A hand that has nothing but its one device. It never touches the game itself. */
export abstract class Hands {
  readonly wish: Wish = { mx: 0, my: 0, ax: 40, ay: 0, hold: new Set() };
  /** Steps for which the trigger has to be held, so that this device notices it. */
  readonly least: number;
  protected readonly game: Game;

  constructor(game: Game, least: number) {
    this.game = game;
    this.least = least;
  }

  protected get controls(): Controls {
    return this.game.input as unknown as Controls;
  }

  /** From the ground to the screen, in pixels of the picture. */
  protected onScreen(x: number, y: number): [number, number] {
    const a = this.game.screen.stage!.cam.angle;
    return [x * Math.cos(a) - y * Math.sin(a), (x * Math.sin(a) + y * Math.cos(a)) * TILT];
  }

  /** The way of the feet on the screen, length 1 or nothing. */
  protected feet(): [number, number] {
    const { mx, my } = this.wish;
    const [x, y] = this.onScreen(mx, my);
    const l = Math.sqrt(x * x + y * y);
    return l < 1e-3 ? [0, 0] : [x / l, y / l];
  }

  rest(): void {
    const { wish } = this;
    wish.mx = wish.my = 0;
    wish.hold.clear();
  }

  /** Brings the device up to date with the wish, once per step of the game. */
  abstract move(): void;
  /** Presses something once. False when this device has to wait before it can. */
  abstract press(a: ActionId): boolean;
  /** Works a button on a page, once per picture until it has been pressed. */
  abstract work(el: HTMLElement): boolean;
  /** Takes the thing in a quick slot into the hand. */
  abstract slot(i: number): void;
  /** Puts up what is planned, or lays the plan aside. */
  abstract build(yes: boolean): void;
  /** Leaves a page. */
  abstract leave(close: HTMLElement | null): void;
  /** Once per picture. */
  frame(): void {}

  /** Opens a panel. A pad has a button for the bag only and leafs through the others from there. */
  open(a: ActionId): void {
    this.press(a);
  }

  /** A page is open: nothing is held any more. */
  letGo(): void {
    this.rest();
    this.move();
  }
}

const middle = (el: HTMLElement): [number, number] => {
  const r = el.getBoundingClientRect();
  return [r.left + r.width / 2, r.top + r.height / 2];
};

/** Clicks and touches land on whatever lies on top, like those of a person. */
class Finger {
  private busy = false;
  private el: HTMLElement | null = null;

  tap(el: HTMLElement): boolean {
    if (this.busy) return false;
    if (this.el === el) {
      this.el = null;
      return true;
    }
    el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    const [x, y] = middle(el);
    const top = document.elementFromPoint(x, y);
    if (!top || !(el.contains(top) || top.contains(el))) return false;
    this.busy = true;
    void window.realTap(x, y).then(() => {
      this.busy = false;
      this.el = el;
    });
    return false;
  }
}

const KEYS: Record<Held, string> = { fire: '', run: 'ShiftLeft', interact: 'KeyE' };

/** Keyboard and mouse, with the keys as they come. */
export class Keys extends Hands {
  private readonly down = new Set<string>();
  private readonly finger = new Finger();
  private button = false;
  private at: [number, number] = [0, 0];

  private key(code: string, on: boolean): void {
    if (on === this.down.has(code)) return;
    if (on) this.down.add(code);
    else this.down.delete(code);
    this.send(code, on);
  }

  private send(code: string, on: boolean): void {
    const target = document.activeElement ?? document.body;
    target.dispatchEvent(
      new KeyboardEvent(on ? 'keydown' : 'keyup', {
        code,
        key: code.replace(/^(Key|Digit)/, '').toLowerCase(),
        shiftKey: this.down.has('ShiftLeft'),
        bubbles: true,
        cancelable: true,
      }),
    );
  }

  private mouse(type: string, button = -1): void {
    const [clientX, clientY] = this.at;
    this.game.screen.surface.dispatchEvent(
      new PointerEvent(type, {
        pointerType: 'mouse',
        pointerId: 1,
        isPrimary: true,
        clientX,
        clientY,
        button,
        buttons: this.button ? 1 : 0,
        shiftKey: this.down.has('ShiftLeft'),
        bubbles: true,
        cancelable: true,
      }),
    );
  }

  move(): void {
    const { wish, game } = this;
    const [x, y] = this.feet();
    // Eight directions are all that four keys know.
    this.key('KeyD', x > 0.38);
    this.key('KeyA', x < -0.38);
    this.key('KeyS', y > 0.38);
    this.key('KeyW', y < -0.38);
    this.key(KEYS.run, wish.hold.has('run'));
    this.key(KEYS.interact, wish.hold.has('interact'));
    const eye = { angle: 0, px: 0, py: 0, scale: 1, inVehicle: false };
    game.screen.aim(eye);
    const box = game.screen.surface.getBoundingClientRect();
    const [u, v] = this.onScreen(wish.ax, wish.ay);
    this.at = [box.left + eye.px + u * eye.scale, box.top + eye.py + v * eye.scale];
    const fire = wish.hold.has('fire');
    if (fire !== this.button) {
      this.button = fire;
      this.mouse(fire ? 'pointerdown' : 'pointerup', 0);
    } else this.mouse('pointermove');
  }

  press(a: ActionId): boolean {
    const [code] = this.game.settings.keys[a];
    if (code.startsWith('Mouse')) return false;
    this.send(code, true);
    this.send(code, false);
    return true;
  }

  work(el: HTMLElement): boolean {
    return this.finger.tap(el);
  }

  slot(i: number): void {
    this.press(`slot${i + 1}` as ActionId);
  }

  build(yes: boolean): void {
    if (yes) this.wish.hold.add('fire');
    else this.press('pause');
  }

  leave(): void {
    this.press('pause');
  }
}

/** Frames for which a button of the pad stays down, and stays up afterwards. */
const PULSE = 2;

export class Pad extends Hands {
  private readonly queue: number[] = [];
  private pulse = 0;
  private last: Element | null = null;
  private stuck = 0;
  private wait = 0;

  private set(button: number, on: boolean): void {
    const b = window.pad.buttons[button];
    b.pressed = on;
    b.value = on ? 1 : 0;
  }

  /** The pad is read once per picture, so a press takes a few of them. */
  override frame(): void {
    const [now] = this.queue;
    if (now === undefined) return;
    this.pulse++;
    this.set(now, this.pulse <= PULSE);
    if (this.pulse < PULSE * 2) return;
    this.queue.shift();
    this.pulse = 0;
  }

  move(): void {
    const { wish } = this;
    const { axes } = window.pad;
    [axes[0], axes[1]] = this.feet();
    const [u, v] = this.onScreen(wish.ax, wish.ay);
    const l = Math.sqrt(u * u + v * v) || 1;
    [axes[2], axes[3]] = [u / l, v / l];
    const { pad } = this.game.settings;
    if (!this.queue.includes(pad.fire![0])) this.set(pad.fire![0], wish.hold.has('fire'));
    if (!this.queue.includes(pad.interact![0])) this.set(pad.interact![0], wish.hold.has('interact'));
  }

  press(a: ActionId): boolean {
    const [button] = this.game.settings.pad[a] ?? [];
    if (button === undefined || this.queue.length > 0) return false;
    this.queue.push(button);
    return true;
  }

  override letGo(): void {
    this.rest();
    window.pad.axes.fill(0);
    const { pad } = this.game.settings;
    for (const b of [pad.fire![0], pad.interact![0]]) if (!this.queue.includes(b)) this.set(b, false);
  }

  /** Pushes the focus over the page as somebody does who sees both things, and presses A. */
  work(el: HTMLElement): boolean {
    if (this.queue.length > 0 || --this.wait > 0) return false;
    this.wait = 3;
    const now = document.activeElement;
    if (now === el) {
      this.queue.push(0);
      return true;
    }
    this.stuck = now === this.last ? this.stuck + 1 : 0;
    this.last = now;
    const [x, y] = middle(el);
    const [fx, fy] = now instanceof HTMLElement ? middle(now) : [x, y - 1];
    const across = Math.abs(x - fx) > Math.abs(y - fy) !== this.stuck % 3 > 0;
    this.queue.push(across ? (x > fx ? 15 : 14) : y > fy ? 13 : 12);
    return false;
  }

  slot(i: number): void {
    const { slots, hot } = this.game.sim!.s.player;
    if (hot === i) return;
    // The buttons pass over empty places.
    const full = slots.slice(0, 6).flatMap((q, k) => (q || k === hot || k === i ? [k] : []));
    const ahead = (full.indexOf(i) - full.indexOf(hot) + full.length) % full.length;
    this.press(ahead <= full.length / 2 ? 'next' : 'prev');
  }

  override open(a: ActionId): void {
    this.press(this.game.ui.current === null ? 'bag' : a === 'bag' ? 'turnLeft' : 'turnRight');
  }

  build(yes: boolean): void {
    if (this.queue.length === 0) this.queue.push(yes ? 0 : 1);
  }

  leave(): void {
    if (this.queue.length === 0) this.queue.push(1);
  }
}

/** A press of the button on the glass lasts so many steps. */
const TOUCH = 5;

export class Glass extends Hands {
  private readonly finger = new Finger();
  private readonly down = new Map<number, [number, number]>();
  private readonly taps: { id: ButtonId; t: number }[] = [];

  private send(type: string, id: number, x: number, y: number): void {
    const place = document.getElementById('touch')!;
    const box = place.getBoundingClientRect();
    place.dispatchEvent(
      new PointerEvent(type, {
        pointerType: 'touch',
        pointerId: id,
        isPrimary: id === 11,
        clientX: box.left + x,
        clientY: box.top + y,
        buttons: type === 'pointerup' ? 0 : 1,
        bubbles: true,
        cancelable: true,
      }),
    );
  }

  /** One finger: it lands, moves and comes up, whatever is asked of it. */
  private hold(id: number, at: [number, number] | null, land?: [number, number]): void {
    const was = this.down.get(id);
    if (!at) {
      if (was) this.send('pointerup', id, ...was);
      this.down.delete(id);
      return;
    }
    if (!was) this.send('pointerdown', id, ...(land ?? at));
    if (!was || was[0] !== at[0] || was[1] !== at[1]) this.send('pointermove', id, ...at);
    this.down.set(id, at);
  }

  private spot(id: ButtonId): [number, number] {
    const r = this.controls.touch.layout.spots[id];
    return [r.x + r.w / 2, r.y + r.h / 2];
  }

  move(): void {
    const { wish } = this;
    const { layout } = this.controls.touch;
    const [x, y] = this.feet();
    const push = layout.radius * (wish.hold.has('run') ? 1 : 0.55);
    const m = layout.move;
    this.hold(11, x || y ? [m.x + x * push, m.y + y * push] : null, [m.x, m.y]);
    const [u, v] = this.onScreen(wish.ax, wish.ay);
    const l = Math.sqrt(u * u + v * v) || 1;
    const far = layout.radius * (wish.hold.has('fire') ? 1 : 0.5);
    const a = layout.aim;
    // The right thumb is either on the stick or on a button.
    const works = wish.hold.has('interact') || this.taps.length > 0;
    this.hold(12, works ? null : [a.x + (u / l) * far, a.y + (v / l) * far], [a.x, a.y]);
    const [tap] = this.taps;
    if (tap) {
      this.hold(13, tap.t++ < TOUCH ? this.spot(tap.id) : null);
      if (tap.t > TOUCH * 2) this.taps.shift();
      return;
    }
    this.hold(13, wish.hold.has('interact') && this.controls.isShown('context') ? this.spot('context') : null);
  }

  press(a: ActionId): boolean {
    const by: Partial<Record<ActionId, ButtonId>> = {
      master: 'switches',
      reload: 'weapon',
      alt: 'weapon',
      fire: 'context',
      interact: 'context',
    };
    const id = by[a] ?? (a as ButtonId);
    const { touch } = this.controls;
    if (this.taps.length > 0 || !(id in touch.layout.spots) || !this.controls.isShown(id)) return false;
    this.taps.push({ id, t: 0 });
    return true;
  }

  override letGo(): void {
    this.rest();
    for (const id of [11, 12, 13]) this.hold(id, null);
    this.taps.length = 0;
  }

  work(el: HTMLElement): boolean {
    return this.finger.tap(el);
  }

  slot(i: number): void {
    const { slots } = this.controls.touch.layout;
    const y = slots.y + slots.h * 0.6;
    for (let x = slots.x; x < slots.x + slots.w; x += 4) {
      if (this.game.screen.slotAt(x, y) !== i) continue;
      this.send('pointerdown', 14, x + 6, y);
      this.send('pointerup', 14, x + 6, y);
      return;
    }
  }

  build(yes: boolean): void {
    this.press(yes ? 'fire' : 'roll');
  }

  leave(close: HTMLElement | null): void {
    if (close) this.finger.tap(close);
  }
}

export const makeHands = (game: Game, device: Device): Hands =>
  device === 'keys' ? new Keys(game, 1) : device === 'pad' ? new Pad(game, 6) : new Glass(game, 20);
