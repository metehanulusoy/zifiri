/**
 * The game as an app: kept on the device by a service worker, and brought up to date when the player wants it.
 * A new version is downloaded in the background and waits; nothing changes under a running game.
 */
const HOUR = 3_600_000;
/** The new version takes over within a blink. If it does not, a plain reload has to do. */
const PATIENCE = 3000;
/** Safari installs a new version now and then without a word, so the game also looks for itself. */
const GLANCE = 2000;

const shelf = import.meta.env.PROD && 'serviceWorker' in navigator ? navigator.serviceWorker : null;
let link: ServiceWorkerRegistration | null = null;
let ready = false;
let wanted = false;
const listeners = new Set<() => void>();

function found(): void {
  if (ready) return;
  ready = true;
  for (const f of listeners) f();
}

function look(): void {
  // Without a controller this is the very first visit: that one is simply being installed.
  if (link?.waiting && shelf?.controller) found();
}

function hold(to: ServiceWorkerRegistration | undefined): void {
  if (!to || to === link) return;
  link = to;
  // The news can be older than this link, or in Safari come when the new version is already waiting.
  const follow = (): void => {
    to.installing?.addEventListener('statechange', look);
    look();
  };
  to.addEventListener('updatefound', follow);
  follow();
}

/**
 * The first thing a page does. Safari looks for a new version one second after a page has opened, and a page that
 * takes hold of the link in just that moment never hears of it.
 */
export async function recall(): Promise<void> {
  if (!shelf?.controller) return;
  shelf.addEventListener('controllerchange', () => {
    // Another tab has changed over, so this page is an old one now.
    if (!wanted) found();
  });
  hold(await shelf.getRegistration());
}

/**
 * Starts keeping the game on the device. Call it once the menu is there: it downloads every file a second time,
 * past the browser's own cache, and should not compete with the start.
 */
export async function install(): Promise<void> {
  if (!shelf) return;
  shelf.addEventListener('controllerchange', () => {
    if (wanted) location.reload();
  });
  try {
    hold(await shelf.register('./sw.js', { updateViaCache: 'none' }));
  } catch {
    // Private windows and strict settings forbid it. The game plays all the same.
    return;
  }
  const glance = setInterval(() => {
    look();
    if (ready) clearInterval(glance);
  }, GLANCE);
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
