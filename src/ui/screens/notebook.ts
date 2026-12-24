import { t } from '../../i18n/index.ts';
import { panel } from '../art/panel.ts';
import { schoolPaper } from '../art/papers.ts';
import { fill, h, setAttr } from '../dom.ts';
import { goalPage } from '../pages/goal.ts';
import { notesPage } from '../pages/notes.ts';
import type { Page } from '../pages/page.ts';
import { peoplePage } from '../pages/people.ts';
import { statsPage } from '../pages/stats.ts';
import { closeButton, screen } from '../parts/bits.ts';
import type { MakeScreen } from '../types.ts';

const TABS = ['goal', 'notes', 'people', 'stats'] as const;
type Tab = (typeof TABS)[number];

/** The notebook falls open where it was closed. */
let last: Tab = 'goal';

/** A lined school notebook with four coloured dividers. */
export const makeNotebook: MakeScreen = (ui, data) => {
  const { sim } = ui.app;
  const el = screen('notebook', t('ui.book'), 'running');
  if (!sim) return { el };
  if (TABS.includes(data as Tab)) last = data as Tab;
  let tab: Tab = last;
  let shown = '';
  const redraw = (): void => {
    shown = '';
    draw();
  };
  const pages: Record<Tab, Page> = {
    goal: goalPage(ui, sim),
    notes: notesPage(sim, redraw),
    people: peoplePage(ui, sim, redraw),
    stats: statsPage(ui, sim),
  };
  const title = h('h2', 't1 book-title');
  const body = h('div', {
    class: 'book-body scroll',
    at: { role: 'tabpanel', tabindex: 0 },
    data: { scroll: '', pan: '', key: 'body' },
  });
  const tabs = TABS.map(id =>
    h(
      'button',
      {
        class: `book-tab tab-${id}`,
        at: { type: 'button', role: 'tab' },
        data: { key: 'tab-' + id, ...(id === tab ? { first: '' } : {}) },
        click: () => {
          tab = id;
          last = id;
          body.scrollTop = 0;
          redraw();
        },
      },
      t('ui.book.' + id),
    ),
  );

  const draw = (): void => {
    const sign = `${tab} ${pages[tab].sign()}`;
    if (sign === shown) return;
    shown = sign;
    const focus = document.activeElement instanceof HTMLElement ? document.activeElement.dataset.key : undefined;
    const top = body.scrollTop;
    title.textContent = t('ui.book.' + tab);
    tabs.forEach((b, i) => setAttr(b, 'aria-selected', TABS[i] === tab ? 'true' : 'false'));
    fill(body, pages[tab].draw());
    body.scrollTop = top;
    if (focus && !document.activeElement?.closest('.book'))
      el.querySelector<HTMLElement>(`[data-key="${CSS.escape(focus)}"]`)?.focus({ preventScroll: true });
  };

  el.append(
    h(
      'div',
      'book on-paper',
      h('div', { class: 'book-tabs', at: { role: 'tablist', 'aria-label': t('ui.book') } }, ...tabs),
      panel(
        h('div', 'book-page', h('header', 'head-row', title, h('span', 'grow'), closeButton(ui)), body),
        'schoolpaper',
        schoolPaper,
        () => ui.scale.px,
      ),
    ),
  );
  draw();
  return { el, live: draw };
};
