import { t } from '../../i18n/index.ts';
import { inBase } from '../../sim/bag.ts';
import { clockText } from '../../sim/time.ts';
import { panel } from '../art/panel.ts';
import { doorSign } from '../art/papers.ts';
import { button, fill, h } from '../dom.ts';
import { caps, screen, sign } from '../parts/bits.ts';
import type { MakeScreen } from '../types.ts';

/** The sign a shopkeeper hangs on the door. */
export const makePause: MakeScreen = ui => {
  const { app } = ui;
  const { sim } = app;
  const note = h('p', { class: 'door-note', at: { role: 'status' } });
  const home = sim !== null && inBase(sim.s, sim.s.player.x, sim.s.player.y);
  const can = app.saves.available && home;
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
    { kind: 'plain', class: 'door-line', key: 'save', disabled: !can },
  );
  if (!can) fill(note, t(app.saves.available ? 'ui.pause.saveHome' : 'menu.noStorage'));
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
