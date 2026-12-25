/**
 * The game as an app: kept on the device by a service worker, and brought up to date when the player wants it.
 * A new version is downloaded in the background and waits; nothing changes under a running game.
 */
const HOUR = 3_600_000;
/** The new version takes over within a blink. If it does not, a plain reload has to do. */
const PATIENCE = 3000;

let link: ServiceWorkerRegistration | null = null;
let ready = false;
let wanted = false;
const listeners = new Set<() => void>();

function look(): void {
  // Without a controller this is the very first visit: that one is simply being installed.
  if (ready || !link?.waiting || !navigator.serviceWorker.controller) return;
  ready = true;
  for (const f of listeners) f();
}

/**
 * Starts keeping the game on the device. Call it once the menu is there: it downloads every file a second time,
 * past the browser's own cache, and should not compete with the start.
 */
export async function install(): Promise<void> {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  const { serviceWorker } = navigator;
  serviceWorker.addEventListener('controllerchange', () => {
    if (wanted) location.reload();
  });
  try {
    link = await serviceWorker.register('./sw.js', { updateViaCache: 'none' });
  } catch {
    // Private windows and strict settings forbid it. The game plays all the same.
    return;
  }
  // The news of a new version can come late: from before anybody listened, or in Safari when it is already waiting.
  const follow = (): void => {
    link?.installing?.addEventListener('statechange', look);
    look();
  };
  link.addEventListener('updatefound', follow);
  follow();
  // An app on the home screen stays open for days and would never ask by itself.
  let last = Date.now();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible' || Date.now() - last < HOUR) return;
    last = Date.now();
    link?.update().catch(() => undefined);
  });
}

/** Calls back once a newer version waits, at once if it already does. Returns the way to stop listening. */
export function onUpdate(tell: () => void): () => void {
  look();
  listeners.add(tell);
  if (ready) tell();
  return () => listeners.delete(tell);
}

/** For the "Yenile" button in the menu: the page comes back in the new version. Other tabs go on with the old one. */
export function update(): void {
  wanted = true;
  if (!link?.waiting) {
    location.reload();
    return;
  }
  link.waiting.postMessage('zifiri:now');
  setTimeout(() => location.reload(), PATIENCE);
}

/** Started from the home screen or as an installed app. */
export function isInstalled(): boolean {
  const { standalone } = navigator as { standalone?: boolean };
  const shown = (mode: string): boolean => matchMedia(`(display-mode: ${mode})`).matches;
  // A page in a tab counts as "fullscreen" too, once it has filled the screen by itself.
  return standalone === true || shown('standalone') || (shown('fullscreen') && !document.fullscreenElement);
}

/**
 * Safari deletes everything a site has stored when the player stays away from it for seven days. Only an app on
 * the home screen is spared, so whoever plays in a tab should hear about it once.
 */
export function forgetsSaves(): boolean {
  return 'GestureEvent' in window && !isInstalled();
}
