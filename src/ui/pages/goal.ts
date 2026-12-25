import type { ActionId } from '../../app/settings.ts';
import { BOARD } from '../../data/happenings.ts';
import { LESSONS } from '../../data/lessons.ts';
import { QUEST_IDS, QUESTS, type QuestId } from '../../data/quests.ts';
import { hasText, hintKey, t } from '../../i18n/index.ts';
import { jobsOf } from '../../sim/happenings/board.ts';
import { regionName } from '../../sim/happenings/place.ts';
import { closedWays } from '../../sim/quest/endings.ts';
import { isReady } from '../../sim/quest/evening.ts';
import {
  choreKey,
  currentQuest,
  eveningOf,
  goalList,
  lessonKey,
  otherGoals,
  placeOf,
  questView,
  tipKey,
} from '../../sim/quest/view.ts';
import type { Sim } from '../../sim/sim.ts';
import type { GameState } from '../../sim/state.ts';
import { clockText, isFinal, isRed } from '../../sim/time.ts';
import { button, h, setText, type Child } from '../dom.ts';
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

/** These are only worth it for one of the endings, and an endless game has none. */
const FOR_THE_END: readonly QuestId[] = ['tower', 'operator', 'home'];

/** What a goal of the story is good for, empty when there is nothing to say. */
function why(s: GameState, id: QuestId): string {
  const key = `quest.${id}.why`;
  return hasText(key) && !(s.mode === 'endless' && FOR_THE_END.includes(id)) ? t(key) : '';
}

/** A hint in the words for this device, behind the keys, buttons or places on the glass that it is about. */
function hint({ app, input }: Ui, tip: string, key: string): Child[] {
  const presses = key ? input.labelOf(key as ActionId) : '';
  return [
    ...presses.split('\n').flatMap(k => (k ? [h('kbd', 'keycap', k), ' '] : [])),
    t(hintKey(tip, input.device === 'touch', app.settings.holdWork)),
  ];
}

/** The first evening: what is worth doing until dark, ticked off as it gets done, and what will be good to know. */
function evening(ui: Ui, sim: Sim): HTMLElement[] {
  const list = eveningOf(sim);
  if (!list) return [];
  const row = (c: (typeof list)[number]): HTMLElement =>
    h(
      'li',
      isReady(c) ? 'book-job done' : 'book-job',
      sign(isReady(c) ? 'check' : 'pencil'),
      h('span', 'grow', ...hint(ui, choreKey(c), c.key), c.need > 1 && ` ${num(c.have)}/${num(c.need)}`),
    );
  return [
    h('ul', 'book-list', ...list.map(row)),
    h('p', {}, t('quest.night.how')),
    h('p', {}, ...hint(ui, lessonKey('panel'), LESSONS.panel.key)),
    h('p', {}, t(lessonKey('bench'))),
  ];
}

/**
 * The goal of the moment with its hint. On the screen a hint shows only once and for a few seconds; here it
 * can be read again.
 */
function now(ui: Ui, sim: Sim): HTMLElement {
  const v = questView(sim);
  const placed = !Number.isNaN(v.x);
  const list = evening(ui, sim);
  return h(
    'section',
    'book-part',
    h('h3', 'cap', t('ui.book.now')),
    h('p', 't1 book-now', t(v.key), v.need > 0 && h('span', 'book-count', ` ${num(v.have)}/${num(v.need)}`)),
    ...(list.length > 0 ? list : [h('p', {}, ...hint(ui, tipKey(v.id), QUESTS[v.id].key))]),
    why(sim.s, v.id) && h('p', {}, why(sim.s, v.id)),
    placed &&
      button([sign('map'), t('ui.book.toMap')], () => ui.open('map'), {
        kind: 'plain',
        key: 'goal',
        class: 'book-link',
      }),
  );
}

const isHere = ({ base }: GameState, at: { x: number; y: number }): boolean => at.x === base.x && at.y === base.y;

/** Everything else that can be done now: where, what it takes and what it is good for. Pressed, it comes to the front. */
function also(ui: Ui, sim: Sim): HTMLElement | null {
  const { s } = sim;
  const list = otherGoals(sim);
  if (list.length === 0) return null;
  const row = (id: QuestId): HTMLElement => {
    const place = placeOf(sim, id);
    // Nobody has to be told how far it is to his own house.
    const at = place && isHere(s, place) ? null : place;
    const n = at ? num(Math.round(Math.hypot(at.x - s.player.x, at.y - s.player.y) / 16)) : 0;
    // This list is only shown by day, when the first night is still something to get ready for.
    const early = id === 'night';
    return h(
      'li',
      {},
      button(
        [
          sign('star'),
          h(
            'span',
            'grow',
            h('b', {}, t(`quest.${id}${early ? '.day' : ''}`)),
            at && h('span', 'dim', ' ', t('quest.at', { region: regionName(sim, at.x, at.y), n })),
            h('span', 'book-why', early ? t('quest.night.how') : `${t(tipKey(id))} ${why(s, id)}`),
          ),
        ],
        () => ui.app.send({ type: 'goal', quest: QUEST_IDS.indexOf(id) }),
        { kind: 'plain', key: 'goal-' + id, class: 'book-other' },
      ),
    );
  };
  return h(
    'section',
    'book-part',
    h('h3', 'cap', t('quest.also')),
    h('p', 'dim', t('quest.also.how')),
    h('ul', 'book-list', ...list.map(row)),
  );
}

/** Endings that somebody took with him, and why. */
function ways(s: GameState): HTMLElement | null {
  const list = closedWays(s);
  if (list.length === 0) return null;
  return h(
    'section',
    'book-part',
    h('h3', 'cap', t('ending.ways')),
    ...list.map(w => h('p', {}, h('b', {}, t('ending.' + w.id)), ' ', t(w.why))),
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
  const date = h('span');
  const live = (): void => setText(date, t('ui.book.date', { n: s.day, clock: clockText(s) }));
  const draw = (): HTMLElement => {
    live();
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
        date,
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
      also(ui, sim),
      ways(s),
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
    live,
    sign: () =>
      [
        ui.input.device,
        s.day,
        currentQuest(s),
        questView(sim).have,
        eveningOf(sim)
          ?.map(c => c.have)
          .join(),
        otherGoals(sim).join(),
        closedWays(s)
          .map(w => w.why)
          .join(),
        s.story.events.map(e => e.kind + e.state).join(),
      ].join(' '),
  };
}
