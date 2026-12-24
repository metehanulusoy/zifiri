import type { Env } from './env.ts';
import type { Listener } from './keyboard.ts';
import { WHEEL } from './tuning.ts';

/** Bit in PointerEvent.buttons for the numbers used in PointerEvent.button. */
const BUTTON_BITS = [1, 4, 2, 8, 16];

export interface MouseListener extends Listener {
  /** The mouse was moved or pressed. */
  moved(way: number, pressed: boolean): void;
  /** Every event of the mouse knows whether Shift is down. */
  shift(on: boolean): void;
}

/** Aim, buttons and wheel. Everything is heard on the window, so a button let go outside is not lost. */
export class Mouse {
  /** Position on the game surface, CSS pixels. */
  x = 0;
  y = 0;
  /** Has it moved at all? Until then nobody knows where it is. */
  seen = false;
  private readonly env: Env;
  private readonly to: MouseListener;
  private readonly surface: HTMLElement;
  private left = 0;
  private top = 0;
  /** Buttons that are down, and those of them that were pressed on the game. */
  private known = 0;
  private mine = 0;
  private turned = 0;
  private turnedAt = -1e9;
  private slotAt = -1e9;

  constructor(env: Env, surface: HTMLElement, to: MouseListener) {
    this.env = env;
    this.surface = surface;
    this.to = to;
    for (const name of ['pointermove', 'pointerdown', 'pointerup', 'pointercancel'])
      env.window.addEventListener(name, this.pointer as EventListener, true);
    for (const name of ['mousedown', 'mouseup', 'auxclick', 'dragstart'])
      surface.addEventListener(name, this.quiet as EventListener);
    surface.addEventListener('contextmenu', this.stop);
    surface.addEventListener('wheel', this.wheel as EventListener, { passive: false });
    this.measure();
  }

  dispose(): void {
    for (const name of ['pointermove', 'pointerdown', 'pointerup', 'pointercancel'])
      this.env.window.removeEventListener(name, this.pointer as EventListener, true);
    for (const name of ['mousedown', 'mouseup', 'auxclick', 'dragstart'])
      this.surface.removeEventListener(name, this.quiet as EventListener);
    this.surface.removeEventListener('contextmenu', this.stop);
    this.surface.removeEventListener('wheel', this.wheel as EventListener);
  }

  measure(): void {
    const r = this.surface.getBoundingClientRect();
    this.left = r.left;
    this.top = r.top;
  }

  /** Buttons that are held now mean nothing until they are pressed again. */
  forget(): void {
    this.mine = 0;
  }

  private readonly pointer = (e: PointerEvent): void => {
    if (e.pointerType !== 'mouse') return;
    const { to } = this;
    to.shift(e.shiftKey);
    const x = e.clientX - this.left;
    const y = e.clientY - this.top;
    const way = this.seen ? Math.abs(x - this.x) + Math.abs(y - this.y) : 0;
    this.x = x;
    this.y = y;
    this.seen = true;
    const now = e.type === 'pointercancel' ? 0 : e.buttons;
    const down = now & ~this.known;
    const up = this.known & ~now;
    this.known = now;
    to.moved(way, down !== 0);
    for (let i = 0; i < BUTTON_BITS.length; i++) {
      const bit = BUTTON_BITS[i];
      if ((up & this.mine & bit) !== 0) {
        this.mine &= ~bit;
        to.release('Mouse' + i);
      }
      if ((down & bit) === 0 || !to.playing || e.target !== this.surface) continue;
      this.mine |= bit;
      this.grab(e);
      to.press('Mouse' + i);
    }
  };

  /** The end of the press comes to us, wherever the mouse is by then. */
  private grab(e: PointerEvent): void {
    try {
      this.surface.setPointerCapture(e.pointerId);
    } catch {
      // The button is already up again.
    }
  }

  /** No marking of text, no scrolling with the middle button, no going back a page in the middle of a fight. */
  private readonly quiet = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private readonly stop = (e: Event): void => {
    e.preventDefault();
  };

  private readonly wheel = (e: WheelEvent): void => {
    if (!this.to.playing) return;
    e.preventDefault();
    // With Shift held, and Shift means running, browsers turn the wheel sideways.
    const raw = e.deltaY !== 0 ? e.deltaY : e.deltaX;
    if (raw === 0) return;
    const by = raw * (e.deltaMode === 0 ? 1 : e.deltaMode === 1 ? WHEEL.notch / 3 : WHEEL.notch);
    const now = this.env.now();
    const fresh = now - this.turnedAt > WHEEL.idle || Math.sign(by) !== Math.sign(this.turned || by);
    this.turnedAt = now;
    this.turned = fresh ? by : this.turned + by;
    if (now - this.slotAt < WHEEL.every || (!fresh && Math.abs(this.turned) < WHEEL.notch)) return;
    this.slotAt = now;
    // A trace is left, so that a change of direction is noticed.
    this.turned = Math.sign(by) * 0.01;
    this.to.moved(0, true);
    const code = by > 0 ? 'WheelDown' : 'WheelUp';
    this.to.press(code);
    this.to.release(code);
  };
}
