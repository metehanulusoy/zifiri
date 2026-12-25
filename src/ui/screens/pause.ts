import type { App } from '../../app/contracts.ts';
import { t } from '../../i18n/index.ts';
import { inBase } from '../../sim/bag.ts';
import { clockText, isFinal, isNight } from '../../sim/time.ts';
import { panel } from '../art/panel.ts';
import { doorSign } from '../art/papers.ts';
import { button, fill, h } from '../dom.ts';
import { caps, screen, sign } from '../parts/bits.ts';
import { freshButton } from '../parts/device.ts';
import type { MakeScreen } from '../types.ts';

/** Why nothing can be saved by hand just now, or nothing. */
export function refusal({ saves, sim }: Pick<App, 'saves' | 'sim'>): string {
  if (!saves.available) return 'menu.noStorage';
  if (!sim) return 'ui.pause.saveHome';
  const { s } = sim;
  // Whoever falls in the last night goes back to its beginning, so that save must stay the newest.
  if (isFinal(s) && isNight(s)) return 'ui.pause.saveLast';
  return s.player.mode !== 'dead' && inBase(s, s.player.x, s.player.y) ? '' : 'ui.pause.saveHome';
}

/** For whatever ends this page. Where nothing can be saved by hand, the game is put aside when the page goes. */
export const saveFirst = (app: App): Promise<unknown> => (refusal(app) ? Promise.resolve() : app.saveNow());

/** The sign a shopkeeper hangs on the door. */
export const makePause: MakeScreen = ui => {
  const { app } = ui;
  const { sim } = app;
  const note = h('p', { class: 'door-note', at: { role: 'status' } });
  const why = refusal(app);
  const save = button(
    [sign('save'), t('ui.pause.save')],
    () => {
      save.disabled = true;
      void app.saveNow().then(ok => {
        save.disabled = false;
        fill(note, sign(ok ? 'check' : 'warn'), ' ', t(ok ? 'ui.pause.saved' : 'ui.pause.failed'));
        save.focus({ preventScroll: true });
      });
    },
    { kind: 'plain', class: 'door-line', key: 'save', disabled: why !== '' },
  );
  if (why) fill(note, t(why));
  const day = sim ? h('p', 'door-day', `${t('ui.day', { n: sim.s.day })}, ${clockText(sim.s)}`) : null;
  const el = screen(
    'pause',
    t('ui.pause'),
    '',
    panel(
      h(
        'div',
        'door on-dark',
        h('h2', 'door-title', caps('ui.pause.title')),
        day,
        h(
          'div',
          'door-list',
          button([sign('right'), t('ui.pause.go')], () => ui.close(), {
            kind: 'wood',
            class: 'door-go',
            key: 'go',
            first: true,
          }),
          save,
          button([sign('gear'), t('menu.settings')], () => ui.open('settings'), {
            kind: 'plain',
            class: 'door-line',
            key: 'settings',
          }),
          button([sign('home'), t('ui.toMenu')], () => ui.toMenu(), {
            kind: 'plain',
            class: 'door-line',
            key: 'menu',
          }),
          freshButton('door-line', () => saveFirst(app)),
        ),
        note,
        h('p', 'door-foot', t('ui.pause.keep')),
      ),
      'door',
      doorSign,
      () => ui.scale.px,
    ),
  );
  return { el };
};
