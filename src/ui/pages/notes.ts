import { hasText, t } from '../../i18n/index.ts';
import { regionName, spotsOf } from '../../sim/happenings/place.ts';
import { digitOn, knownDigits } from '../../sim/happenings/safe.ts';
import type { Sim } from '../../sim/sim.ts';
import { h } from '../dom.ts';
import { together } from '../format.ts';
import { sign } from '../parts/bits.ts';
import type { Page } from './page.ts';

/** Notes there are to find in the whole town. */
const ALL = 20;
let open = -1;

/** The safe of the co-op, from the news of it until it is open: where it stands and which digits are known. */
function safePart(sim: Sim): HTMLElement | null {
  const { flags } = sim.s.story;
  const at = spotsOf(sim.world, 'safe')[0];
  const known = knownDigits(sim.s);
  if (!at || flags.safe || (!flags.safeNews && known.every(d => d < 0))) return null;
  const shown = Object.fromEntries(known.map((d, i) => ['d' + i, d < 0 ? '_' : d]));
  return h(
    'section',
    'book-part',
    h('h3', 'cap', t('event.safe')),
    h('p', {}, t('ui.book.safe', { region: regionName(sim, at.x, at.y) }), ' ', t('event.safe.d')),
    h('p', {}, together(t('event.safe.known', shown))),
  );
}

/** Everything the player has picked up and read, in the order in which the story makes sense. */
export function notesPage(sim: Sim, redraw: () => void): Page {
  const { s } = sim;
  const { story } = s;
  const list = (): number[] => [...new Set(story.notes)].filter(n => hasText('note.' + n)).sort((a, b) => a - b);
  const draw = (): HTMLElement => {
    const found = list();
    if (found.length === 0) return h('div', 'leafs', safePart(sim), h('p', 'book-empty', t('ui.book.noNotes')));
    if (!found.includes(open)) open = found[found.length - 1];
    return h(
      'div',
      'leafs',
      safePart(sim),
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
