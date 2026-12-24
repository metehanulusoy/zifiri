import type { App, Input } from '../app/contracts.ts';
import type { TextArgs } from '../i18n/index.ts';
import type { Scale } from './scale.ts';

export type ScreenId =
  | 'menu'
  | 'slots'
  | 'newgame'
  | 'bag'
  | 'build'
  | 'switches'
  | 'map'
  | 'notebook'
  | 'radio'
  | 'skills'
  | 'dialog'
  | 'trade'
  | 'settings'
  | 'pause'
  | 'death'
  | 'result'
  | 'achievements'
  | 'credits';

/** One open screen. `el` is its dialog element, everything else is optional. */
export interface Screen {
  el: HTMLElement;
  /** Several times a second while it is on top: compare and update, nothing heavy. */
  live?: () => void;
  /** Every frame, for needles and flicker. Not called with reduced motion. */
  frame?: (dt: number) => void;
  /** Escape or the pad's back button. Return true when it only went one step back inside the screen. */
  back?: () => boolean;
  /** A key the screen wants for itself. Return true when it was used. */
  key?: (e: KeyboardEvent) => boolean;
  /** The screen listens to the pad itself; the focus must not move meanwhile. */
  busy?: () => boolean;
  /** The screen was left for good, not just built again in another language. */
  closed?: () => void;
}

/** What a screen may ask of the interface around it. */
export interface Ui {
  readonly app: App;
  readonly input: Input;
  readonly scale: Scale;
  /** No movement wanted, by the setting or by the device. */
  readonly calm: boolean;
  open(id: ScreenId, data?: unknown): void;
  /** Closes the screen on top. */
  close(): void;
  closeAll(): void;
  /** Builds the screen on top again, with the focus where it was. */
  redraw(): void;
  say(key: string, args?: TextArgs): void;
  /** The game's question has been answered; it is not asked again while the answer travels. `screen` limits it. */
  answered(screen?: ScreenId): void;
  /** Leaves the running game for the main menu. */
  toMenu(): void;
}

export type MakeScreen = (ui: Ui, data: unknown) => Screen;

/** Screens that stop the world. The others leave it running: looking into the bag is a risk. */
export const PAUSING: ReadonlySet<ScreenId> = new Set<ScreenId>([
  'menu',
  'slots',
  'newgame',
  'skills',
  'dialog',
  'settings',
  'pause',
  'death',
  'result',
  'achievements',
  'credits',
]);
