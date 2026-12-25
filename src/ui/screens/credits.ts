import { GAME } from '../../data/game.ts';
import { t } from '../../i18n/index.ts';
import { panel } from '../art/panel.ts';
import { priceBoard } from '../art/papers.ts';
import { h } from '../dom.ts';
import { caps, closeButton, screen } from '../parts/bits.ts';
import type { MakeScreen } from '../types.ts';

const LINES = ['design', 'code', 'art', 'sound', 'font'] as const;

/** The address without its beginning. Where it needs two lines it breaks behind a slash. */
const address = (url: string): (string | HTMLElement)[] =>
  url
    .replace('https://', '')
    .split('/')
    .flatMap((part, i) => (i > 0 ? ['/', h('wbr'), part] : [part]));

/** The board above the counter of a tea house, with names where the prices were. */
export const makeCredits: MakeScreen = ui => {
  const line = (name: string, value: string): HTMLElement =>
    h('div', 'tariff', h('dt', {}, name), h('dd', {}, value));
  const el = screen(
    'credits',
    t('menu.credits'),
    '',
    panel(
      h(
        'div',
        'priceboard on-dark',
        h(
          'header',
          'head-row',
          h('h2', 't1', caps('ui.credits.title')),
          h('span', 'grow'),
          closeButton(ui, { first: true }),
        ),
        h(
          'div',
          { class: 'scroll price-body', data: { scroll: '' } },
          h(
            'dl',
            {},
            line(t('ui.credits.maker'), GAME.author),
            ...LINES.map(k => line(t('ui.credits.' + k), t(`ui.credits.${k}.d`))),
            line(t('ui.credits.version'), GAME.version),
          ),
          h('p', {}, t('ui.credits.town', { town: GAME.town })),
          h('p', {}, t('ui.credits.data')),
          h('p', {}, t('ui.credits.age')),
          h(
            'p',
            {},
            t('ui.credits.license') + ' ',
            h(
              'a',
              {
                class: 'link',
                at: { href: GAME.repo, target: '_blank', rel: 'noopener noreferrer' },
                data: { key: 'repo' },
              },
              ...address(GAME.repo),
            ),
          ),
          h('p', 'price-tea', t('ui.credits.tea')),
        ),
      ),
      'priceboard',
      priceBoard,
      () => ui.scale.px,
    ),
  );
  return { el };
};
