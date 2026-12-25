import type { ActionId } from '../../app/settings.ts';
import { BOARD } from '../../data/happenings.ts';
import { QUESTS, type QuestId } from '../../data/quests.ts';
import { hasText, t } from '../../i18n/index.ts';
import { jobsOf } from '../../sim/happenings/board.ts';
import { currentQuest, goalList, questView, tipKey } from '../../sim/quest/view.ts';
import type { Sim } from '../../sim/sim.ts';
import type { GameState } from '../../sim/state.ts';
import { clockText, isFinal, isRed } from '../../sim/time.ts';
import { button, h } from '../dom.ts';
import { num } from '../format.ts';
import { sign } from '../parts/bits.ts';
import { freshButton } from '../parts/device.ts';
import { saveFirst } from '../screens/pause.ts';
import type { Ui } from '../types.ts';
import type { Page } from './page.ts';

/** Happenings that are told to everybody, from the warning until they are over. */
const TOLD = [1, 2];

/** Nights until the sky turns red again, 0 for tonight. */
function redIn(day: number): number {
  for (let k = 0; k < 4; k++) if (isRed(day + k)) return k;
  return -1;
}

/** The hint of a step in the words for this device, behind the keys, buttons or places on the glass that it is about. */
function hint(ui: Ui, id: QuestId): HTMLElement {
  const { input } = ui;
  const { key } = QUESTS[id];
  const presses = key ? input.labelOf(key as ActionId) : '';
  const own = tipKey(id) + '.touch';
  return h(
    'p',
    {},
    ...presses.split('\n').flatMap(k => (k ? [h('kbd', 'keycap', k), ' '] : [])),
    t(input.device === 'touch' && hasText(own) ? own : tipKey(id)),
  );
}

/**
 * The goal of the moment with its hint. On the screen a hint shows only once and for a few seconds; here it
 * can be read again.
 */
function now(ui: Ui, sim: Sim): HTMLElement {
  const v = questView(sim);
  const placed = !Number.isNaN(v.x);
  return h(
    'section',
    'book-part',
    h('h3', 'cap', t('ui.book.now')),
    h('p', 't1 book-now', t(v.key), v.need > 0 && h('span', 'book-count', ` ${num(v.have)}/${num(v.need)}`)),
    hint(ui, v.id),
    placed &&
      button([sign('map'), t('ui.book.toMap')], () => ui.open('map'), {
        kind: 'plain',
        key: 'goal',
        class: 'book-link',
      }),
  );
}

/** What has been done so far, the latest first and crossed out by hand. */
function behind(s: GameState): HTMLElement | null {
  const done = goalList(s).filter(g => g.state === 2);
  if (done.length === 0) return null;
  return h(
    'section',
    'book-part',
    h('h3', 'cap', t('ui.book.behind')),
    h('ul', 'book-behind', ...done.reverse().map(g => h('li', {}, sign('check'), h('s', {}, t(g.key))))),
  );
}

/** First page: what to do now, what the board says and what the day has brought. */
export function goalPage(ui: Ui, sim: Sim): Page {
  const { s } = sim;
  const draw = (): HTMLElement => {
    const red = redIn(s.day);
    const jobs = jobsOf(s);
    const news = s.story.events.filter(
      e => TOLD.includes(e.state) && hasText(`event.${e.kind}.d`) && e.kind !== 'job',
    );
    return h(
      'div',
      'leafs',
      h(
        'p',
        'book-date',
        t('ui.book.date', { n: s.day, clock: clockText(s) }),
        isFinal(s) ? h('span', 'book-red', sign('warn'), ' ', t('ui.book.final')) : null,
        !isFinal(s) && red >= 0
          ? h(
              'span',
              'book-red',
              sign('redMoon'),
              ' ',
              t(['ui.book.red', 'ui.book.redNext'][red] ?? 'ui.book.redIn', { n: red }),
            )
          : null,
      ),
      freshButton('book-link', () => saveFirst(ui.app)),
      now(ui, sim),
      h(
        'section',
        'book-part',
        h('h3', 'cap', t('event.board')),
        jobs.length === 0
          ? h('p', 'dim', t(s.day < BOARD.from ? 'ui.book.board' : 'event.board.none'))
          : h(
              'ol',
              'book-list',
              ...jobs.map((j, i) =>
                h(
                  'li',
                  { class: j.state === 0 ? 'book-job' : 'book-job done' },
                  h('span', 'map-pin cap', i + 1),
                  h(
                    'span',
                    'grow',
                    t('event.job.line', { region: '@region.' + j.region, n: j.n, item: '@item.' + j.item }),
                    j.state !== 0 && h('span', 'dim', ` ${t(j.state === 1 ? 'ui.map.done' : 'ui.map.late')}`),
                  ),
                ),
              ),
            ),
        jobs.length > 0 &&
          button([sign('map'), t('ui.book.toMap')], () => ui.open('map'), {
            kind: 'plain',
            key: 'map',
            class: 'book-link',
          }),
      ),
      news.length > 0 &&
        h(
          'section',
          'book-part',
          h('h3', 'cap', t('ui.book.today')),
          ...news.map(e => h('p', {}, h('b', {}, t('event.' + e.kind)), ' ', t(`event.${e.kind}.d`))),
        ),
      behind(s),
    );
  };
  return {
    draw,
    sign: () =>
      `${s.day} ${clockText(s)} ${currentQuest(s)} ${questView(sim).have} ${s.story.events.map(e => e.kind + e.state).join()}`,
  };
}
