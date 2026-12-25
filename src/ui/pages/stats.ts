import { hasText, t } from '../../i18n/index.ts';
import type { Sim } from '../../sim/sim.ts';
import { levelShare } from '../../sim/skills.ts';
import { button, h } from '../dom.ts';
import { num, percent } from '../format.ts';
import type { IconId } from '../icons/index.ts';
import { icon, sign } from '../parts/bits.ts';
import { records } from '../records.ts';
import type { Ui } from '../types.ts';
import type { Page } from './page.ts';

/** What is counted, in the order in which it is worth telling. Rows that are still zero stay away. */
const ROWS = [
  'held',
  'kills',
  'searched',
  'built',
  'crafted',
  'joined',
  'jobs',
  'trades',
  'chopped',
  'fish',
  'game',
  'foraged',
  'books',
  'damage',
  'deaths',
] as const;

export function statRows(stats: Record<string, number>): [string, string][] {
  return ROWS.filter(k => (stats[k] ?? 0) > 0).map(k => [t('ui.stat.' + k), num(stats[k])]);
}

/** Last page: numbers, what has been learned, and the way to the achievements. */
export function statsPage(ui: Ui, sim: Sim): Page {
  const { s } = sim;
  const { player: p } = s;
  return {
    sign: () =>
      `${p.level} ${Math.round(levelShare(s) * 50)} ${p.skills.length} ${records.nights} ${JSON.stringify(p.stats)}`,
    draw: () =>
      h(
        'div',
        'leafs',
        h(
          'p',
          'stat-level',
          h('span', 'cap', t('ui.book.level', { n: p.level })),
          h('span', { class: 'mood', css: { '--v': String(levelShare(s)) }, at: { 'aria-hidden': 'true' } }),
          percent(levelShare(s)),
        ),
        s.mode === 'endless' &&
          records.nights > 0 &&
          h('p', 'stat-record', sign('star'), ' ', t('ui.record', { n: records.nights })),
        h(
          'dl',
          'stat-rows',
          ...statRows({ ...p.stats }).map(([name, n]) => h('div', 'stat-row', h('dt', {}, name), h('dd', {}, n))),
        ),
        p.skills.length > 0 &&
          h(
            'section',
            'book-part',
            h('h3', 'cap', t('ui.book.skills')),
            ...p.skills.map(id =>
              h(
                'p',
                'stat-skill',
                icon(id as IconId),
                h(
                  'span',
                  'grow',
                  t('skill.' + id),
                  hasText(`skill.${id}.d`) && h('span', 'dim', ` ${t(`skill.${id}.d`)}`),
                ),
              ),
            ),
          ),
        button(
          [sign('star'), t('ui.book.achievements', { n: s.achievements.length })],
          () => ui.open('achievements'),
          {
            kind: 'plain',
            key: 'achievements',
            class: 'book-link',
          },
        ),
      ),
  };
}
