import type { Env } from './env.ts';
import type { Touch } from './touch.ts';

export interface FingerListener {
  readonly playing: boolean;
  /** Somebody touches the page, on the game or on a menu. */
  touched(): void;
}

const PAGE = ['pointerdown'] as const;
const OWN = ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'lostpointercapture'] as const;
const RAW = ['touchstart', 'touchmove', 'touchend'] as const;
const PINCH = ['gesturestart', 'gesturechange'] as const;
const HARD = { passive: false } as const;

/** Carries fingers and pens from the page to the sticks and buttons. */
export class Fingers {
  private readonly env: Env;
  private readonly places: readonly HTMLElement[];
  private readonly touch: Touch;
  private readonly to: FingerListener;
  private left = 0;
  private top = 0;
  /** The touch that is going on began in the game, whatever has opened since. */
  private ours = false;

  /** `places` are the picture and the layer of buttons above it; a touch may begin on either. */
  constructor(env: Env, places: readonly HTMLElement[], touch: Touch, to: FingerListener) {
    this.env = env;
    this.places = places;
    this.touch = touch;
    this.to = to;
    for (const name of PAGE) env.window.addEventListener(name, this.first as EventListener, true);
    for (const name of PINCH) env.document.addEventListener(name, this.stop, HARD);
    for (const el of places) {
      for (const name of OWN) el.addEventListener(name, this.pointer as EventListener);
      for (const name of RAW) el.addEventListener(name, this.stop, HARD);
      el.addEventListener('contextmenu', this.never);
    }
    this.measure();
  }

  dispose(): void {
    const { env } = this;
    for (const name of PAGE) env.window.removeEventListener(name, this.first as EventListener, true);
    for (const name of PINCH) env.document.removeEventListener(name, this.stop);
    for (const el of this.places) {
      for (const name of OWN) el.removeEventListener(name, this.pointer as EventListener);
      for (const name of RAW) el.removeEventListener(name, this.stop);
      el.removeEventListener('contextmenu', this.never);
    }
  }

  /** Both places begin at the same corner of the page. */
  measure(): void {
    const r = this.places[0].getBoundingClientRect();
    this.left = r.left;
    this.top = r.top;
  }

  private readonly first = (e: PointerEvent): void => {
    if (e.pointerType === 'mouse') return;
    if (e.isPrimary || this.to.playing) this.ours = this.to.playing;
    this.to.touched();
  };

  private readonly pointer = (e: PointerEvent): void => {
    if (e.pointerType === 'mouse' || !this.to.playing) return;
    const { touch } = this;
    const x = e.clientX - this.left;
    const y = e.clientY - this.top;
    const id = e.pointerId;
    if (e.type === 'pointermove') touch.shift(id, x, y);
    else if (e.type === 'pointerdown') {
      this.grab(e);
      touch.down(id, x, y, this.env.now());
    } else touch.up(id, this.env.now(), e.type !== 'pointerup');
  };

  /** A thumb that slides off its button or over a panel still belongs to us. */
  private grab(e: PointerEvent): void {
    try {
      (e.currentTarget as HTMLElement | null)?.setPointerCapture?.(e.pointerId);
    } catch {
      // The finger is already up again.
    }
  }

  /**
   * No scrolling, no zoom, no click of a pretended mouse, but only while the game has the screen. A button that
   * opens a menu has lost the screen when the thumb comes up, and the click would land in that menu.
   */
  private readonly stop = (e: Event): void => {
    if ((this.to.playing || this.ours) && e.cancelable) e.preventDefault();
  };

  private readonly never = (e: Event): void => {
    e.preventDefault();
  };
}
