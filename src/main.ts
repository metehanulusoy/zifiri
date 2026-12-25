import { readAddress } from './app/address.ts';
import { Game } from './app/app.ts';
import { install, recall } from './app/pwa.ts';
import { createSaveStore } from './app/saves.ts';

/** The boot screen is plain HTML and stands there before the first line of this script runs. */
const boot = document.getElementById('boot');

/**
 * Safari runs this script before the styles are there. If they never come the game does not begin, and the page
 * itself says what to do. A style that got lost has no sheet, or in Chrome one without rules.
 */
function dressed(): Promise<unknown> | null {
  const link = document.querySelector<HTMLLinkElement>('link[rel=stylesheet]');
  return link && !link.sheet?.cssRules.length ? new Promise(done => link.addEventListener('load', done)) : null;
}

async function start(): Promise<void> {
  void recall();
  await dressed();
  const root = document.getElementById('stage');
  if (!root) throw new Error('no stage');
  const game = new Game(root, await createSaveStore());
  await game.boot(share => boot?.style.setProperty('--share', String(share)));
  game.begin(readAddress(location.search));
  boot?.remove();
  // Everything that can wait: the copy for playing without a network. The game does not depend on it.
  install().catch((e: unknown) => console.warn(e));
}

start().catch((e: unknown) => {
  console.error(e);
  // The words for it stand in the page, like the ones for a file that is missing.
  document.documentElement.className = 'failed';
});
