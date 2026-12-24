import { readAddress } from './app/address.ts';
import { Game } from './app/app.ts';
import { install } from './app/pwa.ts';
import { createSaveStore } from './app/saves.ts';
import { t } from './i18n/index.ts';

/** The boot screen is plain HTML and stands there before the first line of this script runs. */
const boot = document.getElementById('boot');

async function start(): Promise<void> {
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
  if (!boot) return;
  boot.classList.add('failed');
  boot.setAttribute('role', 'alert');
  boot.textContent = t('boot.failed');
});
