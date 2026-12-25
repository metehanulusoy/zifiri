import type { Shape } from './layout.ts';

/** The parts of a gamepad that are read here; a test can hand over a plain object. */
export interface PadLike {
  readonly index: number;
  readonly id: string;
  readonly connected: boolean;
  /** 'standard' when the browser knows which button is which. */
  readonly mapping: string;
  readonly axes: readonly number[];
  readonly buttons: readonly { readonly pressed: boolean; readonly value: number }[];
  readonly vibrationActuator?: {
    playEffect?(type: string, params: Record<string, number>): Promise<unknown>;
  } | null;
}

/** Everything the controls need from the browser. */
export interface Env {
  readonly window: EventTarget;
  readonly document: EventTarget & { readonly hidden: boolean; readonly fullscreenElement?: unknown };
  /** Milliseconds, never running backwards. */
  now(): number;
  pads(): ArrayLike<PadLike | null>;
  vibrate(ms: number): void;
  /** Fingers are the first guess on this device. */
  readonly fingers: boolean;
  /** Size of the page and its safe areas. */
  shape(overlay: HTMLElement): Omit<Shape, 'dot'>;
  /** CSS pixels per pixel of the display on this canvas, 0 while nobody can say. */
  dot(surface: HTMLElement): number;
  /** False without a page to draw on. */
  readonly drawing: boolean;
}

/** Notches and rounded corners are known to CSS only; an empty box carries them over. */
function insets(overlay: HTMLElement): Shape['inset'] {
  const probe = document.createElement('div');
  probe.style.cssText =
    'position:absolute;visibility:hidden;width:0;height:0;padding:env(safe-area-inset-top) ' +
    'env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';
  overlay.append(probe);
  const css = getComputedStyle(probe);
  const px = (v: string): number => parseFloat(v) || 0;
  const inset = {
    top: px(css.paddingTop),
    right: px(css.paddingRight),
    bottom: px(css.paddingBottom),
    left: px(css.paddingLeft),
  };
  probe.remove();
  return inset;
}

/** The width of a canvas on which nobody has drawn yet. */
const BLANK = 300;

function dotOf(surface: HTMLElement): number {
  if (!(surface instanceof HTMLCanvasElement) || surface.width === BLANK) return 0;
  return parseFloat(surface.style.width) / surface.width || 0;
}

/** The page with everything on it that the thumbs have to know. */
export function shapeOf(env: Env, surface: HTMLElement, overlay: HTMLElement): Shape {
  const shape = env.shape(overlay);
  // Until the canvas has been drawn on for the first time, its usual scale has to do.
  return { ...shape, dot: env.dot(surface) || Math.ceil(1.4 * shape.dpr) / shape.dpr };
}

const NONE: readonly null[] = [];

export function browserEnv(): Env {
  return {
    window,
    document,
    now: () => performance.now(),
    pads: () => {
      try {
        return navigator.getGamepads?.() ?? NONE;
      } catch {
        // A page inside another page may be denied them.
        return NONE;
      }
    },
    vibrate: ms => void navigator.vibrate?.(ms),
    fingers: matchMedia('(pointer: coarse)').matches,
    shape: overlay => ({
      w: overlay.clientWidth || innerWidth,
      h: overlay.clientHeight || innerHeight,
      dpr: devicePixelRatio || 1,
      inset: insets(overlay),
    }),
    dot: dotOf,
    drawing: true,
  };
}
