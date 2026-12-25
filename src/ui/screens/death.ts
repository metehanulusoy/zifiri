import { t, upper } from '../../i18n/index.ts';
import { lastWords, type Told } from '../../sim/quest/chain.ts';
import { deathKeys } from '../../sim/quest/death.ts';
import type { GameState } from '../../sim/state.ts';
import { panel, picture } from '../art/panel.ts';
import { ink } from '../art/paint.ts';
import { calendarLeaf } from '../art/papers.ts';
import { button, h, onNewSize } from '../dom.ts';
import { num } from '../format.ts';
import { screen, sign } from '../parts/bits.ts';
import type { MakeScreen, Ui } from '../types.ts';
import { resume } from './start.ts';

/** What the game remembers of the end: with the question on the table, or alone when there is nothing to ask. */
const toldOf = (s: GameState): Told => (s.dialog?.kind === 'death' ? s.dialog.data : lastWords(s));

/** Number of what ended the player, from the question on the table or from the moment itself. */
export function causeOf(s: GameState): number {
  const id = s.dialog?.kind === 'death' ? s.dialog.id : s.player.action?.kind === 'dead' ? s.player.action.id : 0;
  return Number(toldOf(s).cause ?? id);
}

/** How one thing led to the other in the last seconds, as far as anybody saw it. */
function chain(told: Told): HTMLElement | null {
  const links: string[] = [];
  for (let k = 0; told['link' + k]; k++) {
    const n = num(Number(told['n' + k] ?? 0), 1);
    links.push(t(`death.link.${told['link' + k]}`, { what: `@${told['what' + k]}`, n }));
  }
  return links.length > 0 ? h('ol', 'leaf-chain', ...links.map(text => h('li', '', text))) : null;
}

/** What to press. A normal death ends in bed, the last night starts again, one life is one life. */
function doors(ui: Ui, s: GameState): HTMLElement[] {
  if (s.over !== 'dead')
    return [
      button(
        [sign('sleep'), t('ui.death.wake')],
        () => {
          ui.app.send({ type: 'wake' });
          ui.answered();
          ui.close();
        },
        { kind: 'red', key: 'wake', first: true },
      ),
      h('p', 'dim', t('ui.death.wake.d')),
    ];
  const again = !s.oneLife && s.mode !== 'daily';
  const fail = h('p', { class: 'why', at: { role: 'alert' } });
  return [
    again
      ? button(
          [sign('moon'), t('ui.death.again')],
          () =>
            void resume(ui).then(ok => {
              if (ok) ui.closeAll();
              else fail.append(sign('warn'), ' ', t('menu.damaged'));
            }),
          { kind: 'red', key: 'again', first: true },
        )
      : button(
          [sign('star'), t('ui.death.result')],
          () => {
            // The game stays over; without this the leaf would come back on top of the noticeboard.
            ui.answered();
            ui.open('result');
          },
          { kind: 'red', key: 'result', first: true },
        ),
    h('p', 'dim', t(again ? 'ui.death.again.d' : 'ui.death.over.d')),
    fail,
    button(t('ui.toMenu'), () => ui.toMenu(), { kind: 'plain', key: 'menu' }),
  ];
}

/** A leaf from the wall calendar: the day it happened, why, and one thing worth knowing next time. */
export const makeDeath: MakeScreen = ui => {
  const { sim } = ui.app;
  const el = screen('death', t('ui.death'), '');
  el.dataset.must = '';
  if (!sim) return { el };
  const { s } = sim;
  const told = toldOf(s);
  const cause = deathKeys(causeOf(s));
  const day = String(s.day);
  const k = innerHeight / ui.scale.px < 240 ? 5 : innerWidth < innerHeight ? 6 : 8;
  // The number is part of the leaf, printed in the same dots as the paper.
  const big = picture(day.length * 6 * k, 7 * k, p => {
    p.write(day, 0, 0, ink('ink'), k);
    p.speck(0, 0, p.w, p.h, ink('soot'), 0.05, 4);
  });
  const kills = s.player.stats.kills ?? 0;
  const leaf = h(
    'div',
    'leaf on-paper',
    h('p', { class: 'leaf-head cap', at: { 'aria-hidden': 'true' } }, upper(t('ui.death.head'))),
    h('div', 'leaf-day', big, kills > 0 && h('p', 'leaf-side', t('ui.death.kills', { n: num(kills) }))),
    h('h2', 'leaf-cause', h('span', 'sr', t('ui.day', { n: s.day }) + '. '), t(cause.text)),
    chain(told),
    h('p', 'leaf-tip', sign('pencil'), ' ', t(told.tip ? `death.tip.${told.tip}` : cause.tip)),
    h('div', 'leaf-acts', ...doors(ui, s)),
  );
  el.append(panel(leaf, 'leaf', calendarLeaf, () => ui.scale.px));
  // The tall leaf of a real calendar where it fits, a broad one in a low window.
  const fit = onNewSize(() => {
    leaf.classList.remove('broad');
    leaf.classList.toggle('broad', innerWidth > innerHeight && el.scrollHeight > el.clientHeight + 1);
  });
  return { el, live: fit };
};
