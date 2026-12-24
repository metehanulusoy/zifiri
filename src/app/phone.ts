import { isInstalled } from './pwa.ts';

/**
 * What a phone does and a window on a desk does not: its back button leaves the page, its bars cover a third of the
 * picture, its glass goes dark while only a pad is used. All of this may be missing, and nothing depends on it.
 */

/** Safari on a phone or a tablet. The one on a Mac has no touches. */
export const isTouchSafari = (): boolean => 'GestureEvent' in window && navigator.maxTouchPoints > 1;

/** False on an iPhone, where nothing but the home screen helps, and on an iPad: there a thumb pushed down ends it. */
export const canFill = (): boolean => document.fullscreenEnabled === true && !isInstalled() && !isTouchSafari();

/** Whether the way to the whole glass leads over the home screen. */
export const needsHomeScreen = (): boolean => isTouchSafari() && !isInstalled();

/** Works inside a click or a touch only. A refusal changes nothing. */
export async function fillScreen(on: boolean): Promise<void> {
  if (!canFill() || on === (document.fullscreenElement !== null)) return;
  if (navigator.userActivation?.isActive === false) return;
  try {
    if (!on) {
      await document.exitFullscreen();
      return;
    }
    await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
    // Otherwise Escape would leave the full screen instead of closing a page of the game.
    const { keyboard } = navigator as { keyboard?: { lock?: (keys: string[]) => Promise<void> } };
    await keyboard?.lock?.(['Escape']);
  } catch {
    // The game goes on in the window.
  }
}

let wanted = false;
let asking = false;
let lock: WakeLockSentinel | null = null;

/** Nobody touches the glass while a pad is used, and the phone would go to sleep in the middle of a night. */
export async function stayAwake(on: boolean): Promise<void> {
  wanted = on;
  if (!on) {
    const old = lock;
    lock = null;
    await old?.release().catch(() => undefined);
    return;
  }
  if (asking || (lock && !lock.released) || document.hidden || !('wakeLock' in navigator)) return;
  asking = true;
  try {
    const got = await navigator.wakeLock.request('screen');
    if (wanted) lock = got;
    else await got.release();
  } catch {
    // A battery that is nearly empty says no.
  } finally {
    asking = false;
  }
}

const isUnder = (): boolean => (history.state as { zifiri?: number } | null)?.zifiri === 1;

/** Puts a step of history under the running game: the back button takes that one away, and not the game. */
export function armBack(): void {
  if (!isUnder()) history.pushState({ zifiri: 1 }, '');
}

/** In the main menu the back button leaves the page like anywhere else. */
export function disarmBack(): void {
  if (isUnder()) history.back();
}

/** Calls back when somebody went back out of the running game. */
export function onBack(stop: () => void): void {
  addEventListener('popstate', () => {
    if (!isUnder()) stop();
  });
}
