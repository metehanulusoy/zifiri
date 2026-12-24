import { hasText, t } from '../../i18n/index.ts';
import { digitOn } from '../../sim/happenings/safe.ts';
import type { Sim } from '../../sim/sim.ts';
import { h } from '../dom.ts';
import { sign } from '../parts/bits.ts';
import type { Page } from './page.ts';

/** Notes there are to find in the whole town. */
const ALL = 20;
let open = -1;

/** Everything the player has picked up and read, in the order in which the story makes sense. */
export function notesPage(sim: Sim, redraw: () => void): Page {
  const { s } = sim;
  const { story } = s;
  const list = (): number[] => [...new Set(story.notes)].filter(n => hasText('note.' + n)).sort((a, b) => a - b);
  const draw = (): HTMLElement => {
    const found = list();
    if (found.length === 0) return h('div', 'leafs', h('p', 'book-empty', t('ui.book.noNotes')));
    if (!found.includes(open)) open = found[found.length - 1];
    return h(
      'div',
      'leafs',
      h('p', 'dim', t('ui.book.found', { n: found.length, max: ALL })),
      ...found.map(n => {
        const on = n === open;
        return h(
          'section',
          'note-row',
          h(
            'button',
            {
              class: 'note-head',
              at: { type: 'button', 'aria-expanded': on ? 'true' : 'false' },
              data: { key: 'note-' + n },
              click: () => {
                open = on ? 0 : n;
                redraw();
              },
            },
            sign(on ? 'down' : 'right'),
            h('span', 'grow', t('note.' + n)),
          ),
          on && h('p', 'note-body', t(`note.${n}.d`, { digit: digitOn(s, n) })),
        );
      }),
    );
  };
  return { draw, sign: () => `${list().join()} ${open}` };
}
