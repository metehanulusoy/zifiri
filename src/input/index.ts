import type { Input } from '../app/contracts.ts';
import type { Settings } from '../app/settings.ts';
import type { Sim } from '../sim/sim.ts';
import { Controls, type AwayReason, type Hooks } from './controls.ts';
import { browserEnv, type Env } from './env.ts';
import { readLayout } from './labels.ts';
import { Glass, type ViewSource } from './view.ts';

export { assist } from './assist.ts';
export { codeLabel, padLabel, readLayout } from './labels.ts';
export { deadzone, screenToWorld } from './math.ts';
export type { AwayReason } from './controls.ts';
export { slotOrders } from './scene.ts';
export { thumbRoom } from './view.ts';

const hooks: Hooks = { menu: null, tap: null, away: null };
let last: Controls | null = null;

/**
 * Keyboard, mouse, gamepad and touch in one. `surface` is the picture of the game and receives the mouse,
 * `overlay` lies above it and holds the touch controls.
 */
export function createInput(
  surface: HTMLElement,
  overlay: HTMLElement,
  settings: Settings,
  env: Env = browserEnv(),
): Input {
  const glass = env.drawing ? (source: ViewSource) => new Glass(overlay, source) : null;
  last = new Controls(surface, overlay, settings, env, hooks, glass);
  void readLayout();
  return last;
}

/** The pad in a menu: a direction, confirm, back and the right stick, every frame for as long as one is held. */
export function onMenu(cb: NonNullable<Hooks['menu']>): void {
  hooks.menu = cb;
}

/** A short touch on the picture, page pixels. Return true when something was there, or it becomes a blow. */
export function onTap(cb: NonNullable<Hooks['tap']>): void {
  hooks.tap = cb;
}

/** The player is gone: another window, a hidden page, the end of the full screen, a pad without power. */
export function onAway(cb: (why: AwayReason) => void): void {
  hooks.away = cb;
}

/**
 * Call once per drawn frame, before takeUiActions(). With the running game the touch buttons know what they
 * are for, the aim gets help and a switched-on hand knows when its work is done.
 */
export function watchGame(sim: Sim | null, placing: boolean): void {
  last?.watch(sim, placing);
}

/** Shakes the pad or the phone, if the player likes that. Both strengths run from 0 to 1. */
export function rumble(strong: number, weak: number, ms: number): void {
  last?.rumble(strong, weak, ms);
}
