import { forgetsSaves, onUpdate, update } from '../../app/pwa.ts';
import { GAME } from '../../data/game.ts';
import { t } from '../../i18n/index.ts';
import { button, h } from '../dom.ts';
import { sign } from './bits.ts';

/** What the browser and the installed copy have to say in the menu. */

let waits = false;
let show: (() => void) | null = null;

/** A newer version has been fetched in the background and waits until somebody wants it. */
export function updateWaits(): void {
  waits = true;
  show?.();
}
onUpdate(updateWaits);

/** Which version this is, or the button that brings the next one. */
export function versionLine(): HTMLElement {
  const el = h('div', 'menu-foot', `${GAME.title} ${GAME.version}`);
  show = () => {
    const b = button(
      [sign('star'), t('menu.update')],
      () => {
        b.setAttribute('aria-busy', 'true');
        update();
      },
      { kind: 'dark', key: 'update', at: { 'aria-label': `${t('menu.updateReady')} ${t('menu.update')}` } },
    );
    el.replaceChildren(h('span', 'menu-fresh', t('menu.updateReady')), b);
  };
  if (waits) show();
  return el;
}

/** The same button for somebody who does not come by the menu for days. Null as long as nothing waits. */
export function freshButton(kind: string, save: () => Promise<unknown>): HTMLButtonElement | null {
  if (!waits) return null;
  const b = button(
    [sign('star'), `${t('menu.updateReady')} ${t('menu.update')}`],
    () => {
      b.setAttribute('aria-busy', 'true');
      void save().then(() => update());
    },
    { kind: 'plain', class: kind, key: 'update' },
  );
  return b;
}

const TOLD = 'zifiri.told';

/** Safari throws saves away after a week without a visit. Saying so once is enough; the saves page repeats it. */
export function warnOfForgetting(): boolean {
  if (!forgetsSaves()) return false;
  try {
    if (localStorage.getItem(TOLD) === '1') return false;
    localStorage.setItem(TOLD, '1');
  } catch {
    // Then it is said every time.
  }
  return true;
}
