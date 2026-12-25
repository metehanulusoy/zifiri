import type { AimContext } from '../../src/app/contracts.ts';
import { defaultSettings, type ActionId, type Settings } from '../../src/app/settings.ts';
import type { Env, PadLike } from '../../src/input/env.ts';
import { createInput } from '../../src/input/index.ts';
import type { Shape } from '../../src/input/layout.ts';
import { idleInput, type InputFrame } from '../../src/sim/input.ts';

type Props = Record<string, unknown>;

/** Just enough of an EventTarget. Its events are plain objects, so they can claim any target. */
export class Place {
  private readonly map = new Map<string, Set<(e: Event) => void>>();
  addEventListener(name: string, fn: (e: Event) => void): void {
    this.map.set(name, (this.map.get(name) ?? new Set()).add(fn));
  }
  removeEventListener(name: string, fn: (e: Event) => void): void {
    this.map.get(name)?.delete(fn);
  }
  dispatchEvent(e: Event): boolean {
    for (const fn of [...(this.map.get(e.type) ?? [])]) fn(e);
    return !e.defaultPrevented;
  }
  get listeners(): number {
    return [...this.map.values()].reduce((n, s) => n + s.size, 0);
  }
}

const element = (): Place & HTMLElement =>
  Object.assign(new Place(), {
    style: {},
    tabIndex: 0,
    getBoundingClientRect: () => ({ left: 0, top: 0 }),
    setPointerCapture: () => undefined,
    focus: () => undefined,
  }) as unknown as Place & HTMLElement;

/** An event that passes these places in turn, the way it travels down through a page. */
export function send(on: Place[], type: string, props: Props = {}): Event {
  const e = {
    type,
    target: on.at(-1),
    currentTarget: on.at(-1),
    cancelable: true,
    defaultPrevented: false,
    preventDefault(): void {
      this.defaultPrevented = true;
    },
    ...props,
  };
  for (const p of on) p.dispatchEvent(e as unknown as Event);
  return e as unknown as Event;
}

const NONE = { top: 0, right: 0, bottom: 0, left: 0 };
export const PHONE: Shape = { w: 390, h: 844, dpr: 3, dot: 5 / 3, inset: NONE };

/** A page with nothing on it but the game, and hands to play it. */
export class Desk {
  readonly page = new Place();
  readonly doc = Object.assign(new Place(), { hidden: false, fullscreenElement: null as unknown });
  readonly surface = element();
  readonly overlay = element();
  readonly pads: (PadLike | null)[] = [];
  readonly shakes: number[] = [];
  readonly settings: Settings;
  readonly input: ReturnType<typeof createInput>;
  readonly ctx: AimContext = { angle: 0, px: 195, py: 200, scale: 2, inVehicle: false };
  readonly f: InputFrame = idleInput();
  t = 1000;
  /** CSS pixels per pixel of the display. */
  dot: number;
  private readonly touching = new Set<number>();
  private buttons = 0;
  private shift = false;

  constructor(change: Partial<Settings> = {}, more: { shape?: Shape; fingers?: boolean } = {}) {
    this.settings = { ...defaultSettings('tr'), ...change };
    this.dot = (more.shape ?? PHONE).dot;
    const env: Env = {
      window: this.page as unknown as EventTarget,
      document: this.doc as unknown as Env['document'],
      now: () => this.t,
      pads: () => this.pads,
      vibrate: ms => void this.shakes.push(ms),
      fingers: more.fingers ?? false,
      shape: () => more.shape ?? PHONE,
      dot: () => this.dot,
      drawing: false,
    };
    this.input = createInput(this.surface, this.overlay, this.settings, env);
  }

  down(code: string, props: Props = {}): Event {
    if (code.startsWith('Shift')) this.shift = true;
    return send([this.page], 'keydown', { code, key: '', shiftKey: this.shift, ...props });
  }

  up(code: string, props: Props = {}): Event {
    if (code.startsWith('Shift')) this.shift = false;
    return send([this.page], 'keyup', { code, key: '', shiftKey: this.shift, ...props });
  }

  press(code: string): void {
    this.down(code);
    this.up(code);
  }

  /** Moves the mouse; `buttons` as in PointerEvent. */
  mouse(x: number, y: number, buttons = this.buttons): void {
    const type = buttons === this.buttons ? 'pointermove' : buttons > this.buttons ? 'pointerdown' : 'pointerup';
    this.buttons = buttons;
    const props = { pointerType: 'mouse', clientX: x, clientY: y, buttons, shiftKey: this.shift };
    send([this.page, this.surface], type, props);
  }

  wheel(deltaY: number, props: Props = {}): Event {
    return send([this.surface], 'wheel', { deltaY, deltaX: 0, deltaMode: 0, ...props });
  }

  finger(type: 'down' | 'move' | 'up' | 'cancel', id: number, x: number, y: number): void {
    const isPrimary = this.touching.size === 0;
    if (type === 'down') this.touching.add(id);
    else if (type !== 'move') this.touching.delete(id);
    const props = { pointerType: 'touch', pointerId: id, clientX: x, clientY: y, isPrimary };
    send([this.page, this.surface], 'pointer' + type, props);
  }

  /** A pad with this state of its sticks and buttons; the browser tells of it once. */
  pad(
    axes: number[],
    pressed: Record<number, number> = {},
    id = 'Xbox Wireless Controller',
    mapping = 'standard',
  ): void {
    const buttons = Array.from({ length: 17 }, (_, i) => ({
      value: pressed[i] ?? 0,
      pressed: (pressed[i] ?? 0) > 0.5,
    }));
    const fresh = !this.pads[0];
    this.pads[0] = { index: 0, id, connected: true, mapping, axes, buttons };
    if (fresh) send([this.page], 'gamepadconnected', { gamepad: this.pads[0] });
  }

  /** Lets steps run, sixty a second, and returns the buttons of each. */
  steps(n: number): number[] {
    const all: number[] = [];
    for (let i = 0; i < n; i++) {
      this.t += 1000 / 60;
      this.input.sample(this.ctx, this.f);
      all.push(this.f.buttons);
    }
    return all;
  }

  /** Drawn frames with one step before each. Returns what the interface gets to hear. */
  frames(n = 1, steps = 1): ActionId[] {
    const all: ActionId[] = [];
    for (let i = 0; i < n; i++) {
      this.steps(steps);
      all.push(...this.input.takeUiActions());
    }
    return all;
  }

  /** Length of the way in the last frame, and the direction of the aim. */
  get speed(): number {
    return Math.sqrt(this.f.mx ** 2 + this.f.my ** 2);
  }
  get facing(): number {
    return Math.atan2(this.f.ay, this.f.ax);
  }
}

/** How often a button goes down in a row of steps. */
export function edges(list: number[], bit: number): number {
  return list.filter((b, i) => (b & bit) !== 0 && ((list[i - 1] ?? 0) & bit) === 0).length;
}
